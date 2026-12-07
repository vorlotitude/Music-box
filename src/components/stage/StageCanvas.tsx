import { useEffect, useRef } from "react";
import { JOINT_FLOATS, playAmount, writeJoints } from "./rig";
import { STAGE_FRAG, STAGE_VERT } from "./shaders";

const BPM = 96;

type StageCanvasProps = {
  /** 0 = standoff, 1 = ceasefire, 2 = duet. Animated internally with a spring. */
  chapter: number;
  /** 0..1 — how loud the room is (paused reactions dim the stage). */
  intensity?: number;
  /** Bump `id` to fire a shockwave (a game event landed). */
  pulse?: { id: number; color?: [number, number, number] };
  className?: string;
};

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.error("[stage] shader error:", gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function StageCanvas({ chapter, intensity = 1, pulse, className }: StageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chapterTarget = useRef(chapter);
  chapterTarget.current = chapter;
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;
  const pulseRef = useRef({ id: -1, at: 0, color: [0.4, 0.96, 0.8] as [number, number, number] });
  const pulseProp = pulse;
  useEffect(() => {
    if (!pulseProp || pulseProp.id === pulseRef.current.id) return;
    pulseRef.current = {
      id: pulseProp.id,
      at: performance.now() / 1000,
      color: pulseProp.color ?? [0.4, 0.96, 0.8],
    };
  }, [pulseProp]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      });
    } catch {
      gl = null;
    }
    if (!gl) return; // no WebGL2 (jsdom / very old GPU): the CSS backdrop stays

    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let raf = 0;
    let disposed = false;
    let start = performance.now() / 1000;
    let last = start;
    let chapterNow = chapterTarget.current;
    let focus = 0;
    let pointer = { x: 0, y: 0 };
    let pointerTarget = { x: 0, y: 0 };
    const jointsA = new Float32Array(JOINT_FLOATS);
    const jointsB = new Float32Array(JOINT_FLOATS);

    const build = () => {
      const vs = compile(gl!, gl!.VERTEX_SHADER, STAGE_VERT);
      const fs = compile(gl!, gl!.FRAGMENT_SHADER, STAGE_FRAG);
      if (!vs || !fs) return false;
      const p = gl!.createProgram();
      if (!p) return false;
      gl!.attachShader(p, vs);
      gl!.attachShader(p, fs);
      gl!.linkProgram(p);
      if (!gl!.getProgramParameter(p, gl!.LINK_STATUS)) {
        console.error("[stage] link error:", gl!.getProgramInfoLog(p));
        return false;
      }
      program = p;

      const verts = new Float32Array([-1, -1, 3, -1, -1, 3]);
      buffer = gl!.createBuffer();
      gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
      gl!.bufferData(gl!.ARRAY_BUFFER, verts, gl!.STATIC_DRAW);
      const loc = gl!.getAttribLocation(p, "aPos");
      gl!.enableVertexAttribArray(loc);
      gl!.vertexAttribPointer(loc, 2, gl!.FLOAT, false, 0, 0);
      return true;
    };

    if (!build()) return;

    const U = (name: string) => gl!.getUniformLocation(program!, name);
    const uni = {
      res: U("uRes"),
      time: U("uTime"),
      chapter: U("uChapter"),
      beat: U("uBeat"),
      energy: U("uEnergy"),
      pulse: U("uPulse"),
      pulseCol: U("uPulseCol"),
      pointer: U("uPointer"),
      focus: U("uFocus"),
      a: U("uA[0]"),
      b: U("uB[0]"),
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl!.viewport(0, 0, w, h);
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointerTarget = {
        x: ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1,
        y: 1 - ((e.clientY - r.top) / Math.max(1, r.height)) * 2,
      };
    };
    const onLeave = () => {
      pointerTarget = { x: 0, y: 0 };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    canvas.addEventListener("pointerleave", onLeave);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const frame = () => {
      if (disposed) return;
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      resize();

      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0.001, now - last));
      last = now;
      const t = now - start;

      // spring the chapter so a click sweeps the scene instead of cutting it
      chapterNow += (chapterTarget.current - chapterNow) * Math.min(1, dt * 4.2);
      focus += ((pointer.x - focus) * Math.min(1, dt * 3.4));
      pointer.x += (pointerTarget.x - pointer.x) * Math.min(1, dt * 3.2);
      pointer.y += (pointerTarget.y - pointer.y) * Math.min(1, dt * 3.2);

      const beatPhase = ((t * BPM) / 60) % 1;
      const play = playAmount(chapterNow);
      const kick = Math.pow(1 - beatPhase, 2.4);
      const energy = Math.min(
        1,
        (0.22 + 0.78 * kick * (0.35 + 0.65 * play)) * intensityRef.current,
      );

      writeJoints(jointsA, "ct", chapterNow, beatPhase, t, energy);
      writeJoints(jointsB, "t", chapterNow, beatPhase, t, energy);

      const pulseAge = pulseRef.current.at > 0 ? now - pulseRef.current.at : 99;
      const pulseAmt = Math.max(0, 1 - pulseAge / 1.15);
      const pc = pulseRef.current.color;

      gl!.useProgram(program);
      gl!.uniform2f(uni.res, canvas.width, canvas.height);
      gl!.uniform1f(uni.time, t);
      gl!.uniform1f(uni.chapter, chapterNow);
      gl!.uniform1f(uni.beat, beatPhase);
      gl!.uniform1f(uni.energy, energy);
      gl!.uniform1f(uni.pulse, pulseAmt * pulseAmt);
      gl!.uniform3f(uni.pulseCol, pc[0], pc[1], pc[2]);
      gl!.uniform2f(uni.pointer, pointer.x, pointer.y);
      gl!.uniform1f(uni.focus, focus);
      gl!.uniform2fv(uni.a, jointsA);
      gl!.uniform2fv(uni.b, jointsB);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    };

    if (reduce.matches) {
      // one still frame: the composition without the motion
      start = performance.now() / 1000 - 1.4;
      chapterNow = chapterTarget.current;
      frame();
      cancelAnimationFrame(raf);
    } else {
      raf = requestAnimationFrame(frame);
    }

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
    };
    const onRestored = () => {
      start = performance.now() / 1000;
      if (build()) raf = requestAnimationFrame(frame);
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (buffer) gl!.deleteBuffer(buffer);
      if (program) gl!.deleteProgram(program);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden />;
}
