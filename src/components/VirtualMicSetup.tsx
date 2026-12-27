import { useState } from "react";
import styled from "styled-components";
import { Mic, ShieldAlert, Check, ChevronDown, Search, Info } from "lucide-react";
import { useApp } from "../state/useApp";
import { pickCableAudioOutput } from "../audio/HowlerBackend";
import { Card, Button, Pill } from "./ui";
import { useT } from "../i18n";

/**
 * Explicit install + consent step for the virtual microphone (§8, roadmap).
 *
 * The virtual mic is a *separate, opt-in* Windows loopback driver. Game Music Box
 * never installs it silently and never bypasses game voice, permissions or
 * anti-cheat. Until the user installs the driver and confirms it here, selecting
 * a virtual-mic output only takes effect as an honest fallback to speakers.
 */
export function VirtualMicSetup() {
  const t = useT();
  const installed = useApp((s) => s.settings.virtualMicInstalled);
  const saveSettings = useApp((s) => s.saveSettings);
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [probe, setProbe] = useState<{ found: boolean; name?: string } | null>(null);
  const [probing, setProbing] = useState(false);

  const detectDriver = async () => {
    setProbing(true);
    try {
      const devices = (await navigator.mediaDevices?.enumerateDevices?.()) ?? [];
      const hit = pickCableAudioOutput(devices);
      setProbe(hit ? { found: true, name: hit.label || "VB-Audio CABLE" } : { found: false });
    } catch {
      setProbe({ found: false });
    } finally {
      setProbing(false);
    }
  };

  return (
    <Card>
      <Head>
        <Mic size={16} />
        <b>{t("vm.title")}</b>
        <Pill tone={installed ? "ok" : "bad"} data-testid="vm-status">
          {installed ? "● " + t("vm.installed") : "○ " + t("vm.notInstalled")}
        </Pill>
        <ToggleBtn type="button" onClick={() => setOpen((o) => !o)} data-testid="vm-toggle">
          <ChevronDown
            size={14}
            style={{
              transition: "transform 0.2s ease",
              transform: open ? "rotate(180deg)" : "none",
            }}
          />
        </ToggleBtn>
      </Head>

      {installed ? (
        <Note data-testid="vm-enabled-note">
          {t("vm.installedBlurb", { b: "" })}
        </Note>
      ) : open ? (
        <Body>
          <TipBanner>
            <Info size={14} />
            <span>{t("vm.speakersTip")}</span>
          </TipBanner>

          <ol>
            <li>{t("vm.step1", { b: "" })}</li>
            <li>{t("vm.step2", { b: "" })}</li>
            <li>{t("vm.step3")}</li>
          </ol>

          <Caveat>
            <ShieldAlert size={14} />
            <span>{t("vm.micCaveat")}</span>
          </Caveat>

          <ProbeRow>
            <Button variant="ghost" size="xs" disabled={probing} onClick={() => void detectDriver()}>
              <Search size={12} /> {t("vm.detectBtn")}
            </Button>
            {probe && (
              <ProbeMsg $ok={probe.found}>
                {probe.found
                  ? t("vm.detectFound", { name: probe.name ?? "VB-Audio CABLE" })
                  : t("vm.detectMissing")}
              </ProbeMsg>
            )}
          </ProbeRow>

          <label>
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              data-testid="vm-consent"
            />
            <span>{t("vm.consent")}</span>
          </label>

          <Actions>
            <Button
              variant="primary"
              size="sm"
              disabled={!consent}
              onClick={() => saveSettings({ virtualMicInstalled: true })}
              data-testid="vm-confirm"
            >
              <Check size={14} /> {t("vm.confirm")}
            </Button>
          </Actions>

          <Fallback>
            <ShieldAlert size={14} />
            <span>{t("vm.fallback")}</span>
          </Fallback>
        </Body>
      ) : (
        <>
          <Note data-testid="vm-cta-note">
            {t("vm.notInstalledHint", { b: "" })}
          </Note>
          <TipLine>{t("vm.speakersTip")}</TipLine>
        </>
      )}
    </Card>
  );
}

const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 9px;
  color: ${({ theme }) => theme.text};
  font-size: 13.5px;
  font-weight: 700;
  svg { color: ${({ theme }) => theme.accent}; }
`;

const ToggleBtn = styled.button`
  margin-left: auto;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid ${({ theme }) => theme.border};
  color: ${({ theme }) => theme.textSoft};
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
  &:hover {
    background: rgba(255, 255, 255, 0.10);
    border-color: rgba(216, 255, 0, 0.45);
    color: ${({ theme }) => theme.accent};
  }
`;

const Note = styled.p`
  margin-top: 10px;
  font-size: 12.5px;
  line-height: 1.6;
  color: ${({ theme }) => theme.textSoft};
`;

const TipLine = styled.p`
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: ${({ theme }) => theme.accent};
`;

const Body = styled.div`
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 13px;
  color: ${({ theme }) => theme.textSoft};
  line-height: 1.6;
  animation: pop-in 0.18s cubic-bezier(0.22, 1, 0.36, 1);
  ol {
    list-style: decimal;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  label {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 10px 12px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid ${({ theme }) => theme.borderSoft};
    cursor: pointer;
    input {
      margin-top: 3px;
      accent-color: ${({ theme }) => theme.accent};
    }
  }
`;

const TipBanner = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 10px;
  background: rgba(216, 255, 0, 0.08);
  border: 1px solid rgba(216, 255, 0, 0.24);
  font-size: 12px;
  color: ${({ theme }) => theme.accent};
  svg { flex-shrink: 0; }
`;

const Caveat = styled.p`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 10px;
  background: rgba(246, 193, 92, 0.08);
  border: 1px solid rgba(246, 193, 92, 0.24);
  font-size: 12px;
  color: ${({ theme }) => theme.warning};
  svg { flex-shrink: 0; margin-top: 2px; }
`;

const ProbeRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
`;

const ProbeMsg = styled.span<{ $ok: boolean }>`
  font-size: 12px;
  font-weight: 600;
  color: ${({ theme, $ok }) => ($ok ? theme.accent : theme.textDim)};
`;

const Actions = styled.div`
  display: flex;
  justify-content: flex-end;
`;

const Fallback = styled.p`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 10px;
  background: rgba(255, 70, 85, 0.08);
  border: 1px solid rgba(255, 70, 85, 0.24);
  font-size: 12px;
  color: ${({ theme }) => theme.danger};
  svg { flex-shrink: 0; }
`;
