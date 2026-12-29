import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  normalizeAccelerator,
  normalizeKeyToken,
  type Macro,
  type MacroStep,
  type MacroTextMode,
} from "../../core/src/macros/Macro";
import type { GlobalShortcutLike } from "./MacroManager";

/**
 * Windows virtual-key codes + hardware-scancode SendInput executor +
 * WH_KEYBOARD_LL low-level in-game hotkey listener.
 *
 * Uses a single warm, hidden STA PowerShell process hosting an inline C#
 * Win32 helper so:
 * - Keys are sent with KEYEVENTF_SCANCODE (hardware scan codes), which Source 2
 *   (CS2) and DirectInput/SDL2 games recognize reliably.
 * - Global triggers use WH_KEYBOARD_LL (only hooked while bindings are active,
 *   unhooked immediately in VALORANT safe mode or when main window is focused),
 *   so triggers fire reliably in-game even while holding Shift/Ctrl to move,
 *   never conflict with RegisterHotKey, and ignore injected SendInput events.
 */

const VK_MAP: Record<string, number> = {
  // Modifiers
  CommandOrControl: 0x11, // VK_CONTROL
  Alt: 0x12, // VK_MENU
  Shift: 0x10, // VK_SHIFT
  Super: 0x5b, // VK_LWIN

  // Navigation & editing
  Backspace: 0x08,
  Tab: 0x09,
  Enter: 0x0d,
  Pause: 0x13,
  CapsLock: 0x14,
  Escape: 0x1b,
  Space: 0x20,
  PageUp: 0x21,
  PageDown: 0x22,
  End: 0x23,
  Home: 0x24,
  Left: 0x25,
  Up: 0x26,
  Right: 0x27,
  Down: 0x28,
  PrintScreen: 0x2c,
  Insert: 0x2d,
  Delete: 0x2e,

  // Numpad
  num0: 0x60,
  num1: 0x61,
  num2: 0x62,
  num3: 0x63,
  num4: 0x64,
  num5: 0x65,
  num6: 0x66,
  num7: 0x67,
  num8: 0x68,
  num9: 0x69,
  nummult: 0x6a,
  numadd: 0x6b,
  numsub: 0x6d,
  numdec: 0x6e,
  numdiv: 0x6f,

  // OEM punctuation (US layout)
  ";": 0xba,
  "=": 0xbb,
  ",": 0xbc,
  "-": 0xbd,
  ".": 0xbe,
  "/": 0xbf,
  "`": 0xc0,
  "[": 0xdb,
  "\\": 0xdc,
  "]": 0xdd,
  "'": 0xde,
  Plus: 0xbb,
};

// Letters A-Z
for (let i = 0; i < 26; i++) {
  VK_MAP[String.fromCharCode(65 + i)] = 0x41 + i;
}
// Top-row digits 0-9
for (let i = 0; i < 10; i++) {
  VK_MAP[String(i)] = 0x30 + i;
}
// Function keys F1-F24
for (let i = 1; i <= 24; i++) {
  VK_MAP[`F${i}`] = 0x70 + (i - 1);
}

const EXTENDED_VKS = new Set<number>([
  0x21, // PageUp
  0x22, // PageDown
  0x23, // End
  0x24, // Home
  0x25, // Left
  0x26, // Up
  0x27, // Right
  0x28, // Down
  0x2d, // Insert
  0x2e, // Delete
  0x5b, // LWin
  0x6f, // NumpadDivide
]);

export interface ParsedKeyChord {
  modifiers: number[];
  vk: number;
  extended: boolean;
}

/** Map a single normalized key name to its Windows VK code. */
export function keyNameToVk(raw: string): number | null {
  const token = normalizeKeyToken(raw);
  if (!token) return null;
  return VK_MAP[token] ?? null;
}

/** Parse a key or chord (e.g. "Y", "Shift+Enter", "Ctrl+V") into Windows VK codes. */
export function parseKeyChord(raw: string): ParsedKeyChord | null {
  const norm = normalizeAccelerator(raw);
  if (!norm) return null;
  const parts = norm.split("+");
  const mainToken = parts[parts.length - 1];
  const vk = keyNameToVk(mainToken);
  if (vk === null) return null;

  const modifiers: number[] = [];
  for (let i = 0; i < parts.length - 1; i++) {
    const modVk = keyNameToVk(parts[i]);
    if (modVk !== null) modifiers.push(modVk);
  }
  return { modifiers, vk, extended: EXTENDED_VKS.has(vk) };
}

/** Extract all VK codes involved in a trigger accelerator (to wait for release). */
export function triggerToWaitVks(trigger: string): number[] {
  const chord = parseKeyChord(trigger);
  if (!chord) return [];
  return [...chord.modifiers, chord.vk];
}

export interface CompiledWorkerStep {
  type: "key" | "text" | "delay";
  modifiers?: number[];
  vk?: number;
  extended?: boolean;
  holdMs?: number;
  text?: string;
  mode?: MacroTextMode;
  ms?: number;
}

export interface CompiledMacroPayload {
  id: string;
  waitReleaseVks: number[];
  stepDelayMs: number;
  steps: CompiledWorkerStep[];
}

export interface CompiledHookBinding {
  acc: string;
  vk: number;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  win: boolean;
}

/** Compile a trigger accelerator into a WH_KEYBOARD_LL binding descriptor. */
export function compileHookBinding(acc: string): CompiledHookBinding | null {
  const norm = normalizeAccelerator(acc);
  const chord = parseKeyChord(norm);
  if (!norm || !chord) return null;
  return {
    acc: norm,
    vk: chord.vk,
    ctrl: chord.modifiers.includes(0x11),
    alt: chord.modifiers.includes(0x12),
    shift: chord.modifiers.includes(0x10),
    win: chord.modifiers.includes(0x5b),
  };
}

/** Compile a high-level Macro into low-level Win32 VK/Unicode instructions. */
export function compileMacroPayload(
  jobId: string,
  macro: Pick<Macro, "steps" | "stepDelayMs" | "defaultTextMode" | "trigger">,
  opts?: { waitForTriggerRelease?: boolean },
): CompiledMacroPayload {
  const stepDelayMs = Math.max(0, Math.min(2000, Math.round(macro.stepDelayMs ?? 15)));
  const defaultMode: MacroTextMode = macro.defaultTextMode ?? "unicode";
  const steps: CompiledWorkerStep[] = [];

  for (const s of macro.steps as MacroStep[]) {
    if (s.type === "delay") {
      const ms = Math.max(1, Math.min(10000, Math.round(s.ms)));
      steps.push({ type: "delay", ms });
    } else if (s.type === "text") {
      if (s.text.length > 0) {
        steps.push({
          type: "text",
          text: s.text,
          mode: s.mode ?? defaultMode,
        });
      }
    } else if (s.type === "key") {
      const chord = parseKeyChord(s.key);
      if (chord) {
        const holdMs = Math.max(15, Math.min(500, Math.round(s.holdMs ?? 30)));
        steps.push({
          type: "key",
          modifiers: chord.modifiers,
          vk: chord.vk,
          extended: chord.extended,
          holdMs,
        });
      }
    }
  }

  return {
    id: jobId,
    waitReleaseVks: opts?.waitForTriggerRelease ? triggerToWaitVks(macro.trigger) : [],
    stepDelayMs,
    steps,
  };
}

/**
 * Persistent STA PowerShell script hosting a C# Win32 SendInput + WH_KEYBOARD_LL engine.
 * Commands arrive on stdin as:
 *   RUN <base64-utf8-json>
 *   BIND <base64-utf8-json-array>
 */
const PS_WORKER_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms

$code = @"
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

public class GmbHookBinding
{
    public string Acc;
    public int Vk;
    public bool Ctrl;
    public bool Alt;
    public bool Shift;
    public bool Win;
}

public static class GmbMacroInput
{
    private const uint INPUT_KEYBOARD = 1;
    private const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const uint KEYEVENTF_UNICODE = 0x0004;
    private const uint KEYEVENTF_SCANCODE = 0x0008;
    private const uint MAPVK_VK_TO_VSC = 0;

    private const int WH_KEYBOARD_LL = 13;
    private const int WM_KEYDOWN = 0x0100;
    private const int WM_KEYUP = 0x0101;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const int WM_SYSKEYUP = 0x0105;
    private const uint LLKHF_INJECTED = 0x10;
    private const uint WM_QUIT = 0x0012;

    [StructLayout(LayoutKind.Sequential)]
    private struct INPUT
    {
        public uint type;
        public InputUnion U;
    }

    [StructLayout(LayoutKind.Explicit)]
    private struct InputUnion
    {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
        [FieldOffset(0)] public HARDWAREINPUT hi;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MOUSEINPUT
    {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct KEYBDINPUT
    {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct HARDWAREINPUT
    {
        public uint uMsg;
        public ushort wParamL;
        public ushort wParamH;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct KBDLLHOOKSTRUCT
    {
        public uint vkCode;
        public uint scanCode;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    private delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    private static extern uint MapVirtualKey(uint uCode, uint uMapType);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int vKey);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelKeyboardProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern IntPtr GetModuleHandle(string lpModuleName);

    [DllImport("user32.dll")]
    private static extern bool PostThreadMessage(uint idThread, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

    [DllImport("kernel32.dll")]
    private static extern bool CloseHandle(IntPtr hObject);

    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern bool OpenProcessToken(IntPtr ProcessHandle, uint DesiredAccess, out IntPtr TokenHandle);

    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern bool GetTokenInformation(IntPtr TokenHandle, int TokenInformationClass, out int TokenInformation, int TokenInformationLength, out int ReturnLength);

    public static bool IsProcessElevated(uint pid)
    {
        IntPtr proc = OpenProcess(0x1000, false, pid); // PROCESS_QUERY_LIMITED_INFORMATION
        if (proc == IntPtr.Zero) return false;
        try
        {
            IntPtr tok;
            if (!OpenProcessToken(proc, 0x0008, out tok)) return false; // TOKEN_QUERY
            try
            {
                int elev = 0, ret = 0;
                if (!GetTokenInformation(tok, 20, out elev, 4, out ret)) return false; // TokenElevation
                return elev != 0;
            }
            finally { CloseHandle(tok); }
        }
        finally { CloseHandle(proc); }
    }

    public static bool IsSelfElevated()
    {
        return IsProcessElevated((uint)Process.GetCurrentProcess().Id);
    }

    public static bool IsForegroundBlockedByUipi()
    {
        if (IsSelfElevated()) return false;
        IntPtr hwnd = GetForegroundWindow();
        if (hwnd == IntPtr.Zero) return false;
        uint pid = 0;
        GetWindowThreadProcessId(hwnd, out pid);
        if (pid == 0) return false;
        return IsProcessElevated(pid);
    }

    private static readonly object OutLock = new object();
    private static readonly object HookLock = new object();
    private static volatile GmbHookBinding[] ActiveBindings = new GmbHookBinding[0];
    private static readonly HashSet<int> SwallowedVks = new HashSet<int>();
    private static readonly ConcurrentQueue<string> TriggerQueue = new ConcurrentQueue<string>();
    private static readonly AutoResetEvent TriggerSignal = new AutoResetEvent(false);

    private static Thread HookThread = null;
    private static uint HookThreadId = 0;
    private static IntPtr HookHandle = IntPtr.Zero;
    private static LowLevelKeyboardProc HookProcRef = null;
    private static Thread EmitterThread = null;

    public static void WriteLineSafe(string line)
    {
        lock (OutLock)
        {
            Console.Out.WriteLine(line);
            Console.Out.Flush();
        }
    }

    private static void EnsureEmitter()
    {
        if (EmitterThread != null) return;
        EmitterThread = new Thread(() =>
        {
            while (true)
            {
                TriggerSignal.WaitOne();
                string acc;
                while (TriggerQueue.TryDequeue(out acc))
                {
                    WriteLineSafe("TRIG " + acc);
                }
            }
        });
        EmitterThread.IsBackground = true;
        EmitterThread.Start();
    }

    public static void SetBindings(GmbHookBinding[] bindings)
    {
        GmbHookBinding[] next = bindings ?? new GmbHookBinding[0];
        ActiveBindings = next;
        lock (HookLock)
        {
            if (next.Length == 0)
            {
                StopHookLocked();
            }
            else
            {
                EnsureEmitter();
                StartHookLocked();
            }
        }
    }

    private static void StartHookLocked()
    {
        if (HookThread != null && HookThread.IsAlive) return;
        ManualResetEvent started = new ManualResetEvent(false);
        HookThread = new Thread(() =>
        {
            HookThreadId = GetCurrentThreadId();
            HookProcRef = HookCallback;
            using (Process curProcess = Process.GetCurrentProcess())
            using (ProcessModule curModule = curProcess.MainModule)
            {
                IntPtr hMod = curModule != null ? GetModuleHandle(curModule.ModuleName) : IntPtr.Zero;
                HookHandle = SetWindowsHookEx(WH_KEYBOARD_LL, HookProcRef, hMod, 0);
            }
            started.Set();
            if (HookHandle != IntPtr.Zero)
            {
                Application.Run();
                UnhookWindowsHookEx(HookHandle);
                HookHandle = IntPtr.Zero;
            }
            HookThreadId = 0;
        });
        HookThread.IsBackground = true;
        HookThread.Start();
        started.WaitOne(1500);
    }

    private static void StopHookLocked()
    {
        if (HookThreadId != 0)
        {
            PostThreadMessage(HookThreadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
        }
        if (HookThread != null && HookThread.IsAlive)
        {
            HookThread.Join(500);
        }
        HookThread = null;
        SwallowedVks.Clear();
    }

    private static bool IsDown(int vk)
    {
        return (GetAsyncKeyState(vk) & 0x8000) != 0;
    }

    private static IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            int msg = wParam.ToInt32();
            KBDLLHOOKSTRUCT info = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));
            // Never react to our own synthetic SendInput events.
            if ((info.flags & LLKHF_INJECTED) == 0)
            {
                int vk = (int)info.vkCode;
                if (msg == WM_KEYUP || msg == WM_SYSKEYUP)
                {
                    if (SwallowedVks.Remove(vk))
                    {
                        return (IntPtr)1;
                    }
                }
                else if (msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN)
                {
                    if (SwallowedVks.Contains(vk))
                    {
                        // Ignore key auto-repeat while held.
                        return (IntPtr)1;
                    }

                    GmbHookBinding[] list = ActiveBindings;
                    if (list != null && list.Length > 0)
                    {
                        bool ctrl = IsDown(0x11) || IsDown(0xA2) || IsDown(0xA3);
                        bool alt = IsDown(0x12) || IsDown(0xA4) || IsDown(0xA5);
                        bool shift = IsDown(0x10) || IsDown(0xA0) || IsDown(0xA1);
                        bool win = IsDown(0x5B) || IsDown(0x5C);

                        for (int i = 0; i < list.Length; i++)
                        {
                            GmbHookBinding b = list[i];
                            if (b.Vk != vk) continue;
                            bool hasMods = b.Ctrl || b.Alt || b.Shift || b.Win;
                            bool match = hasMods
                                ? (b.Ctrl == ctrl && b.Alt == alt && b.Shift == shift && b.Win == win)
                                : (!ctrl && !alt && !win); // Allow Shift-walk in games for bare single-key triggers.
                            if (match)
                            {
                                SwallowedVks.Add(vk);
                                TriggerQueue.Enqueue(b.Acc);
                                TriggerSignal.Set();
                                return (IntPtr)1;
                            }
                        }
                    }
                }
            }
        }
        return CallNextHookEx(HookHandle, nCode, wParam, lParam);
    }

    private static ushort ToPhysicalVk(ushort vk)
    {
        if (vk == 0x11) return 0xA2; // VK_LCONTROL
        if (vk == 0x10) return 0xA0; // VK_LSHIFT
        if (vk == 0x12) return 0xA4; // VK_LMENU
        return vk;
    }

    private static INPUT MakeKey(ushort vk, bool keyUp, bool extended)
    {
        ushort physVk = ToPhysicalVk(vk);
        ushort scan = (ushort)MapVirtualKey(physVk, MAPVK_VK_TO_VSC);
        INPUT inp = new INPUT();
        inp.type = INPUT_KEYBOARD;
        if (scan != 0)
        {
            // Hardware scan code mode: recognized by Source 2 (CS2), DirectInput, SDL2, and Win32 UI.
            inp.U.ki.wVk = 0;
            inp.U.ki.wScan = scan;
            inp.U.ki.dwFlags = KEYEVENTF_SCANCODE
                | (keyUp ? KEYEVENTF_KEYUP : 0u)
                | (extended ? KEYEVENTF_EXTENDEDKEY : 0u);
        }
        else
        {
            inp.U.ki.wVk = physVk;
            inp.U.ki.wScan = 0;
            inp.U.ki.dwFlags = (keyUp ? KEYEVENTF_KEYUP : 0u)
                | (extended ? KEYEVENTF_EXTENDEDKEY : 0u);
        }
        inp.U.ki.time = 0;
        inp.U.ki.dwExtraInfo = IntPtr.Zero;
        return inp;
    }

    private static void SendOne(INPUT inp)
    {
        INPUT[] arr = new INPUT[] { inp };
        SendInput(1, arr, Marshal.SizeOf(typeof(INPUT)));
    }

    public static void WaitRelease(int[] vks, int maxMs)
    {
        if (vks == null || vks.Length == 0) return;
        int waited = 0;
        while (waited < maxMs)
        {
            bool anyDown = false;
            for (int i = 0; i < vks.Length; i++)
            {
                if ((GetAsyncKeyState(vks[i]) & 0x8000) != 0)
                {
                    anyDown = true;
                    break;
                }
            }
            if (!anyDown) return;
            Thread.Sleep(6);
            waited += 6;
        }
    }

    public static void PressChord(int[] modifiers, int vk, bool extended, int holdMs)
    {
        if (modifiers != null)
        {
            for (int i = 0; i < modifiers.Length; i++)
            {
                SendOne(MakeKey((ushort)modifiers[i], false, modifiers[i] == 0x5B));
            }
            if (modifiers.Length > 0) Thread.Sleep(15);
        }

        SendOne(MakeKey((ushort)vk, false, extended));
        Thread.Sleep(Math.Max(15, holdMs));
        SendOne(MakeKey((ushort)vk, true, extended));

        if (modifiers != null && modifiers.Length > 0)
        {
            Thread.Sleep(15);
            for (int i = modifiers.Length - 1; i >= 0; i--)
            {
                SendOne(MakeKey((ushort)modifiers[i], true, modifiers[i] == 0x5B));
            }
        }
    }

    public static void TypeUnicode(string text)
    {
        if (string.IsNullOrEmpty(text)) return;
        int size = Marshal.SizeOf(typeof(INPUT));
        for (int i = 0; i < text.Length; i++)
        {
            char ch = text[i];
            if (ch == '\r') continue;
            if (ch == '\n')
            {
                PressChord(null, 0x0D, false, 25);
                continue;
            }
            INPUT down = new INPUT();
            down.type = INPUT_KEYBOARD;
            down.U.ki.wVk = 0;
            down.U.ki.wScan = (ushort)ch;
            down.U.ki.dwFlags = KEYEVENTF_UNICODE;

            INPUT up = new INPUT();
            up.type = INPUT_KEYBOARD;
            up.U.ki.wVk = 0;
            up.U.ki.wScan = (ushort)ch;
            up.U.ki.dwFlags = KEYEVENTF_UNICODE | KEYEVENTF_KEYUP;

            SendInput(2, new INPUT[] { down, up }, size);
            Thread.Sleep(3);
        }
    }

    public static void PasteClipboard(string text)
    {
        if (string.IsNullOrEmpty(text)) return;
        bool hadText = false;
        string prev = null;
        try
        {
            if (Clipboard.ContainsText())
            {
                hadText = true;
                prev = Clipboard.GetText();
            }
        }
        catch { }

        try
        {
            Clipboard.SetDataObject(text, true, 5, 15);
            Thread.Sleep(25);
            PressChord(new int[] { 0x11 }, 0x56, false, 30);
            Thread.Sleep(70);
        }
        finally
        {
            if (hadText && prev != null)
            {
                try { Clipboard.SetDataObject(prev, true, 3, 10); } catch { }
            }
        }
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Windows.Forms
$elevFlag = if ([GmbMacroInput]::IsSelfElevated()) { "1" } else { "0" }
[GmbMacroInput]::WriteLineSafe("READY ELEVATED=$elevFlag")

while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line) { break }
    $line = $line.Trim()
    if ($line.Length -eq 0) { continue }

    if ($line.StartsWith("BIND ")) {
        try {
            $b64 = $line.Substring(5).Trim()
            $json = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($b64))
            $raw = $json | ConvertFrom-Json
            $arr = New-Object System.Collections.Generic.List[GmbHookBinding]
            foreach ($item in @($raw)) {
                if ($null -eq $item) { continue }
                $b = New-Object GmbHookBinding
                $b.Acc = [string]$item.acc
                $b.Vk = [int]$item.vk
                $b.Ctrl = [bool]$item.ctrl
                $b.Alt = [bool]$item.alt
                $b.Shift = [bool]$item.shift
                $b.Win = [bool]$item.win
                $arr.Add($b)
            }
            [GmbMacroInput]::SetBindings($arr.ToArray())
        } catch {
            $msg = $_.Exception.Message -replace "[\r\n]+", " "
            [GmbMacroInput]::WriteLineSafe("BINDERR $msg")
        }
        continue
    }

    $payloadB64 = $line
    if ($line.StartsWith("RUN ")) {
        $payloadB64 = $line.Substring(4).Trim()
    }

    $jobId = "unknown"
    try {
        $json = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($payloadB64))
        $payload = $json | ConvertFrom-Json
        $jobId = [string]$payload.id

        if ([GmbMacroInput]::IsForegroundBlockedByUipi()) {
            [GmbMacroInput]::WriteLineSafe("ERR $jobId ELEVATED_TARGET")
            continue
        }

        if ($payload.waitReleaseVks -and $payload.waitReleaseVks.Count -gt 0) {
            [int[]]$vks = @($payload.waitReleaseVks | ForEach-Object { [int]$_ })
            [GmbMacroInput]::WaitRelease($vks, 180)
        }

        $steps = @($payload.steps)
        $stepDelay = [int]$payload.stepDelayMs
        $lastKind = ""
        $accumDelay = 0

        for ($i = 0; $i -lt $steps.Count; $i++) {
            $st = $steps[$i]
            if ($st.type -eq "delay") {
                $d = [Math]::Max(1, [int]$st.ms)
                [System.Threading.Thread]::Sleep($d)
                $accumDelay += $d
            } elseif ($st.type -eq "key") {
                # Ensure pasted/typed text has landed before Enter submits it.
                if ($lastKind -eq "text" -and [int]$st.vk -eq 0x0D -and $accumDelay -lt 35) {
                    [System.Threading.Thread]::Sleep(35 - $accumDelay)
                }
                [int[]]$mods = @()
                if ($st.modifiers -and $st.modifiers.Count -gt 0) {
                    $mods = @($st.modifiers | ForEach-Object { [int]$_ })
                }
                [GmbMacroInput]::PressChord($mods, [int]$st.vk, [bool]$st.extended, [int]$st.holdMs)
                $lastKind = "key"
                $accumDelay = 0
            } elseif ($st.type -eq "text") {
                # Give game chat UI (e.g. CS2 Panorama after Y/U) enough time to open & focus.
                if ($lastKind -eq "key" -and $accumDelay -lt 80) {
                    [System.Threading.Thread]::Sleep(80 - $accumDelay)
                }
                if ($st.mode -eq "clipboard") {
                    [GmbMacroInput]::PasteClipboard([string]$st.text)
                } else {
                    [GmbMacroInput]::TypeUnicode([string]$st.text)
                }
                $lastKind = "text"
                $accumDelay = 0
            }

            if ($stepDelay -gt 0 -and $i -lt ($steps.Count - 1)) {
                $next = $steps[$i + 1]
                if ($st.type -ne "delay" -and $next.type -ne "delay") {
                    [System.Threading.Thread]::Sleep($stepDelay)
                    $accumDelay += $stepDelay
                }
            }
        }
        [GmbMacroInput]::WriteLineSafe("OK $jobId")
    } catch {
        $msg = $_.Exception.Message -replace "[\r\n]+", " "
        [GmbMacroInput]::WriteLineSafe("ERR $jobId $msg")
    }
}
`;

export interface MacroSenderLike {
  warmUp?: () => void;
  isElevated?: () => boolean;
  execute: (
    macro: Pick<Macro, "steps" | "stepDelayMs" | "defaultTextMode" | "trigger">,
    opts?: { waitForTriggerRelease?: boolean },
  ) => Promise<void>;
  dispose: () => void;
}

interface PendingJob {
  resolve: () => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class WinKeySender implements MacroSenderLike, GlobalShortcutLike {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private readyPromise: Promise<void> | null = null;
  private readyResolve: (() => void) | null = null;
  private readyReject: ((err: Error) => void) | null = null;
  private stdoutBuf = "";
  private pending = new Map<string, PendingJob>();
  private hookCallbacks = new Map<string, () => void>();
  private bindFlushScheduled = false;
  private scriptFile: string | null = null;
  private elevated = false;
  private seq = 0;
  private disposed = false;

  constructor(private logger: (msg: string) => void = () => {}) {}

  isElevated(): boolean {
    return this.elevated;
  }

  /** GlobalShortcutLike: register a physical hotkey via WH_KEYBOARD_LL. */
  register(accelerator: string, callback: () => void): boolean {
    const binding = compileHookBinding(accelerator);
    if (!binding) return false;
    this.hookCallbacks.set(binding.acc, callback);
    this.scheduleBindSync();
    return true;
  }

  /** GlobalShortcutLike: unregister a hotkey from WH_KEYBOARD_LL. */
  unregister(accelerator: string): void {
    const norm = normalizeAccelerator(accelerator);
    if (!norm) return;
    if (this.hookCallbacks.delete(norm)) {
      this.scheduleBindSync();
    }
  }

  private scheduleBindSync(): void {
    if (this.bindFlushScheduled || this.disposed) return;
    this.bindFlushScheduled = true;
    queueMicrotask(() => {
      this.bindFlushScheduled = false;
      void this.flushBindings();
    });
  }

  private async flushBindings(): Promise<void> {
    if (this.disposed || process.platform !== "win32") return;
    const bindings: CompiledHookBinding[] = [];
    for (const acc of this.hookCallbacks.keys()) {
      const b = compileHookBinding(acc);
      if (b) bindings.push(b);
    }
    // Don't spawn the worker if there are no bindings and it isn't running yet.
    if (bindings.length === 0 && !this.proc) return;
    try {
      await this.ensureWorker();
      const child = this.proc;
      if (!child || child.killed || !child.stdin.writable) return;
      const b64 = Buffer.from(JSON.stringify(bindings), "utf8").toString("base64");
      child.stdin.write(`BIND ${b64}\n`, "utf8");
    } catch (err) {
      this.logger(`Macro hook bind sync failed: ${(err as Error).message}`);
    }
  }

  /** Pre-start the hidden STA PowerShell worker so the very first trigger is instant. */
  warmUp(): void {
    if (this.disposed || process.platform !== "win32") return;
    if (!this.proc) {
      this.ensureWorker().catch((err) => {
        this.logger(`Macro keySender warmup failed: ${(err as Error).message}`);
      });
    }
  }

  private ensureWorker(): Promise<void> {
    if (this.disposed) return Promise.reject(new Error("WinKeySender is disposed"));
    if (process.platform !== "win32") {
      return Promise.reject(new Error("Hotkey macros are only supported on Windows"));
    }
    if (this.readyPromise && this.proc && !this.proc.killed) {
      return this.readyPromise;
    }

    this.stdoutBuf = "";
    // Best-effort cleanup of orphaned worker scripts from prior crashed runs.
    try {
      const tmp = os.tmpdir();
      for (const name of fs.readdirSync(tmp)) {
        if (/^gmb-macro-worker-\d+\.ps1$/i.test(name)) {
          try { fs.rmSync(path.join(tmp, name), { force: true }); } catch { /* in use */ }
        }
      }
    } catch { /* ignore */ }
    const scriptPath = path.join(os.tmpdir(), `gmb-macro-worker-${process.pid}.ps1`);
    // Write with UTF-8 BOM so Windows PowerShell 5.1 reads UTF-8 cleanly.
    fs.writeFileSync(scriptPath, `\uFEFF${PS_WORKER_SCRIPT}`, "utf8");
    this.scriptFile = scriptPath;
    const child = spawn(
      "powershell.exe",
      ["-STA", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
      { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
    );
    this.proc = child;

    this.readyPromise = new Promise<void>((resolve, reject) => {
      this.readyResolve = resolve;
      this.readyReject = reject;
    });

    const bootTimer = setTimeout(() => {
      if (this.readyReject) {
        const rej = this.readyReject;
        this.readyResolve = null;
        this.readyReject = null;
        rej(new Error("Macro key sender timed out while starting"));
        this.resetWorker();
      }
    }, 12000);

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      this.stdoutBuf += chunk;
      let idx: number;
      while ((idx = this.stdoutBuf.indexOf("\n")) >= 0) {
        const line = this.stdoutBuf.slice(0, idx).trim();
        this.stdoutBuf = this.stdoutBuf.slice(idx + 1);
        if (!line) continue;

        if (line === "READY" || line.startsWith("READY ")) {
          this.elevated = line.includes("ELEVATED=1");
          clearTimeout(bootTimer);
          const res = this.readyResolve;
          this.readyResolve = null;
          this.readyReject = null;
          res?.();
          if (this.hookCallbacks.size > 0) this.scheduleBindSync();
          continue;
        }

        if (line.startsWith("TRIG ")) {
          const acc = line.slice(5).trim();
          const cb = this.hookCallbacks.get(acc);
          if (cb) cb();
          continue;
        }

        if (line.startsWith("BINDERR ")) {
          this.logger(`Macro hook bind error: ${line.slice(8)}`);
          continue;
        }

        const space1 = line.indexOf(" ");
        if (space1 > 0) {
          const status = line.slice(0, space1);
          const rest = line.slice(space1 + 1);
          const space2 = rest.indexOf(" ");
          const jobId = space2 > 0 ? rest.slice(0, space2) : rest;
          const detail = space2 > 0 ? rest.slice(space2 + 1) : "";
          const job = this.pending.get(jobId);
          if (job) {
            clearTimeout(job.timer);
            this.pending.delete(jobId);
            if (status === "OK") job.resolve();
            else job.reject(new Error(detail || "Macro execution failed"));
          }
        }
      }
    });

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      const msg = chunk.trim();
      if (msg) this.logger(`Macro worker stderr: ${msg}`);
    });

    child.on("exit", (code) => {
      clearTimeout(bootTimer);
      if (this.proc === child) {
        this.proc = null;
        this.readyPromise = null;
      }
      if (this.readyReject) {
        const rej = this.readyReject;
        this.readyResolve = null;
        this.readyReject = null;
        rej(new Error(`Macro worker exited early (code ${code ?? "null"})`));
      }
      for (const [id, job] of this.pending) {
        clearTimeout(job.timer);
        job.reject(new Error("Macro worker exited before completing job"));
        this.pending.delete(id);
      }
      // If bindings remain active and we weren't disposed, auto-respawn the hook worker.
      if (!this.disposed && this.hookCallbacks.size > 0) {
        setTimeout(() => {
          if (!this.disposed && this.hookCallbacks.size > 0) {
            void this.flushBindings();
          }
        }, 1000);
      }
    });

    child.on("error", (err) => {
      clearTimeout(bootTimer);
      this.logger(`Macro worker error: ${err.message}`);
      if (this.readyReject) {
        const rej = this.readyReject;
        this.readyResolve = null;
        this.readyReject = null;
        rej(err);
      }
    });

    return this.readyPromise;
  }

  private resetWorker(): void {
    const child = this.proc;
    this.proc = null;
    this.readyPromise = null;
    this.readyResolve = null;
    this.readyReject = null;
    if (child && !child.killed) {
      try {
        child.kill();
      } catch {
        /* noop */
      }
    }
  }

  async execute(
    macro: Pick<Macro, "steps" | "stepDelayMs" | "defaultTextMode" | "trigger">,
    opts?: { waitForTriggerRelease?: boolean },
  ): Promise<void> {
    const jobId = `job-${++this.seq}`;
    const payload = compileMacroPayload(jobId, macro, opts);
    if (payload.steps.length === 0) return;

    await this.ensureWorker();
    const child = this.proc;
    if (!child || child.killed || !child.stdin.writable) {
      throw new Error("Macro worker stdin is not writable");
    }

    const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(jobId);
        reject(new Error("Macro execution timed out"));
      }, 15000);
      this.pending.set(jobId, { resolve, reject, timer });
      child.stdin.write(`RUN ${b64}\n`, "utf8");
    });
  }

  dispose(): void {
    this.disposed = true;
    this.hookCallbacks.clear();
    for (const [id, job] of this.pending) {
      clearTimeout(job.timer);
      job.reject(new Error("WinKeySender disposed"));
      this.pending.delete(id);
    }
    this.resetWorker();
    if (this.scriptFile) {
      try {
        fs.rmSync(this.scriptFile, { force: true });
      } catch {
        /* noop */
      }
      this.scriptFile = null;
    }
  }
}
