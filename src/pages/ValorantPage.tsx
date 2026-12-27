import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Target,
  Video,
  VideoOff,
} from "lucide-react";
import { useT } from "../i18n";
import { bridge } from "../bridge";
import { PageHeader, Title, Subtitle, StoryStage, Card, Pill, Button, Muted } from "../components/ui";
import {
  valorantCapture,
  type CaptureWindowInfo,
  type ValorantCaptureStatus,
} from "../valorant/capture";
import type { InspectResult } from "../valorant/inspect";
import {
  DEFAULT_PROBE_THRESHOLD,
  PROBE_KINDS,
  cropFrameDataUrl,
  emptyProfile,
  getProfileFor,
  latestProfile,
  loadProfileSet,
  rectFromPoints,
  saveProfileSet,
  upsertProfile,
  type NormRect,
  type ValorantProbeKind,
  type ValorantProfile,
  type ValorantProfileSet,
} from "../valorant/profile";

interface Picking {
  kind: ValorantProbeKind;
  imageUrl: string;
  frame: ImageData;
}

export function ValorantPage() {
  const t = useT();
  const navigate = useNavigate();
  const [windows, setWindows] = useState<CaptureWindowInfo[]>([]);
  const [selected, setSelected] = useState("");
  const [status, setStatus] = useState<ValorantCaptureStatus>(valorantCapture.getStatus());
  const [profileSet, setProfileSet] = useState<ValorantProfileSet>(() => loadProfileSet());
  const [picking, setPicking] = useState<Picking | null>(null);
  const [live, setLive] = useState<InspectResult | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const running = status.state === "running";
  const activeProfile = useMemo(() => {
    if (status.width && status.height) return getProfileFor(profileSet, status.width, status.height);
    return latestProfile(profileSet);
  }, [profileSet, status.width, status.height]);

  const refreshWindows = async () => {
    try {
      const list = await bridge.listCaptureWindows();
      setWindows(list);
      setWarning(list.length ? null : t("valorant.noWindows"));
      if (!selected && list.length) {
        const best =
          list.find((w) => /valorant|无畏契约/i.test(w.name)) ?? list[0];
        setSelected(best.id);
      }
    } catch (e) {
      setWarning((e as Error).message);
    }
  };

  useEffect(() => {
    void refreshWindows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => valorantCapture.subscribe(setStatus), []);

  // Attach the live capture stream to the preview element.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const stream = valorantCapture.getStream();
    if (running && stream) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
        void video.play().catch(() => undefined);
      }
    } else {
      video.srcObject = null;
    }
  }, [running]);

  // Poll the latest probe scores for the live verification panel.
  useEffect(() => {
    if (!running) {
      setLive(null);
      return;
    }
    const id = setInterval(() => setLive(valorantCapture.getLastInspect()), 500);
    return () => clearInterval(id);
  }, [running]);

  const startCapture = async () => {
    const win = windows.find((w) => w.id === selected);
    if (!win) return;
    setWarning(null);
    await valorantCapture.start({
      sourceId: win.id,
      sourceName: win.name,
      allowUncalibrated: true,
    });
    setProfileSet(loadProfileSet());
  };

  const persistProfile = (profile: ValorantProfile, reload = false) => {
    const next = upsertProfile(profileSet, profile);
    saveProfileSet(next);
    setProfileSet(next);
    if (reload) void valorantCapture.reloadProfiles();
  };

  const beginProbe = (kind: ValorantProbeKind) => {
    const snap = valorantCapture.snapshot();
    if (!snap) {
      setWarning(t("valorant.noFrame"));
      return;
    }
    setWarning(null);
    setPicking({ kind, imageUrl: snap.dataUrl, frame: snap.frame });
  };

  const confirmProbe = (rect: NormRect) => {
    if (!picking || !status.width || !status.height) return;
    const template = cropFrameDataUrl(picking.frame, rect);
    if (!template) return;
    const base =
      activeProfile && activeProfile.width === status.width && activeProfile.height === status.height
        ? activeProfile
        : emptyProfile(status.width, status.height);
    const existing = base.probes[picking.kind];
    const profile: ValorantProfile = {
      ...base,
      updatedAt: Date.now(),
      probes: {
        ...base.probes,
        [picking.kind]: {
          region: rect,
          template,
          threshold: existing?.threshold ?? DEFAULT_PROBE_THRESHOLD,
        },
      },
    };
    persistProfile(profile, true);
    setPicking(null);
  };

  const removeProbe = (kind: ValorantProbeKind) => {
    if (!activeProfile) return;
    const probes = { ...activeProfile.probes };
    delete probes[kind];
    persistProfile({ ...activeProfile, probes, updatedAt: Date.now() }, true);
  };

  const changeThreshold = (kind: ValorantProbeKind, value: number, commit: boolean) => {
    if (!activeProfile) return;
    const probe = activeProfile.probes[kind];
    if (!probe) return;
    persistProfile(
      {
        ...activeProfile,
        updatedAt: Date.now(),
        probes: { ...activeProfile.probes, [kind]: { ...probe, threshold: value } },
      },
      commit,
    );
  };

  const statusTone: "ok" | "bad" | "dim" =
    status.state === "running" ? "ok" : status.state === "error" ? "bad" : "dim";
  const statusLabel =
    status.state === "running"
      ? t("valorant.running")
      : status.state === "starting"
        ? t("valorant.starting")
        : status.state === "error"
          ? t("valorant.captureError")
          : t("valorant.idle");

  return (
    <StoryStage>
      <PageHeader>
        <div>
          <BackLink type="button" onClick={() => navigate("/games")}>
            <ArrowLeft size={14} />
            <span>{t("valorant.back")}</span>
          </BackLink>
          <Title>{t("valorant.title")}</Title>
          <Subtitle>{t("valorant.subtitle")}</Subtitle>
        </div>
      </PageHeader>

      <Stack>
        <Card>
          <Safety>
            <ShieldCheck size={20} />
            <div>
              <b>{t("valorant.safetyTitle")}</b>
              <p>{t("valorant.safetyBody")}</p>
            </div>
          </Safety>
        </Card>

        <Card>
          <SectionHead>
            <Monitor size={17} />
            <b>{t("valorant.step1")}</b>
            <Pill tone={statusTone}>{statusLabel}</Pill>
            {running && status.width && (
              <Muted>
                {status.width}×{status.height} · {status.fps} FPS
              </Muted>
            )}
            {running && (
              <Pill tone={status.calibrated ? "ok" : "bad"}>
                {status.calibrated ? t("valorant.calibrated") : t("valorant.notCalibrated")}
              </Pill>
            )}
          </SectionHead>
          <Muted style={{ fontSize: 12.5, marginTop: 4 }}>{t("valorant.step1Hint")}</Muted>

          <Controls>
            <Select
              aria-label={t("valorant.window")}
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="">{t("valorant.window")}</option>
              {windows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
            <Button variant="ghost" onClick={() => void refreshWindows()}>
              <RefreshCw size={14} />
              {t("valorant.refresh")}
            </Button>
            {running ? (
              <Button variant="danger" onClick={() => valorantCapture.stop()}>
                <VideoOff size={14} />
                {t("valorant.stop")}
              </Button>
            ) : (
              <Button onClick={() => void startCapture()} disabled={!selected}>
                <Video size={14} />
                {t("valorant.start")}
              </Button>
            )}
          </Controls>

          {windows.length === 0 && <Hint>{t("valorant.noWindows")}</Hint>}
          {warning && (
            <Hint>
              <AlertTriangle size={13} /> {warning}
            </Hint>
          )}
          {status.message && (
            <Hint>
              <AlertTriangle size={13} /> {status.message}
            </Hint>
          )}

          <Preview>
            <video ref={videoRef} muted playsInline />
            {!running && <PreviewOverlay>{t("valorant.previewIdle")}</PreviewOverlay>}
          </Preview>
        </Card>

        <Card>
          <SectionHead>
            <Target size={17} />
            <b>{t("valorant.step2")}</b>
            {activeProfile && (
              <Muted>
                {activeProfile.width}×{activeProfile.height}
              </Muted>
            )}
          </SectionHead>
          <Muted style={{ fontSize: 12.5, marginTop: 4 }}>{t("valorant.step2Hint")}</Muted>

          <ProbeGrid>
            {PROBE_KINDS.map((kind) => {
              const probe = activeProfile?.probes[kind];
              const score = live?.scores[kind];
              const matched = live?.matched[kind] === true;
              return (
                <ProbeCard key={kind}>
                  <ProbeHead>
                    <b>{t(`valorant.probe.${kind}`)}</b>
                    {probe ? (
                      <Pill tone="ok">{t("valorant.saved")}</Pill>
                    ) : (
                      <Pill tone="dim">{t("valorant.notCalibrated")}</Pill>
                    )}
                  </ProbeHead>
                  <ProbeHint>{t(`valorant.probeHint.${kind}`)}</ProbeHint>
                  <ProbeBody>
                    {probe ? (
                      <Thumb src={probe.template} alt="" />
                    ) : (
                      <ThumbEmpty />
                    )}
                    <ProbeMeta>
                      {probe ? (
                        <Muted style={{ fontSize: 11 }}>
                          {Math.round(probe.region.w * 100)}% × {Math.round(probe.region.h * 100)}%
                        </Muted>
                      ) : (
                        <Muted style={{ fontSize: 11 }}>—</Muted>
                      )}
                      <LiveScore>
                        <span>{t("valorant.score")}</span>
                        <b>{typeof score === "number" ? score.toFixed(3) : "—"}</b>
                        {matched && <Pill tone="ok">{t("valorant.match")}</Pill>}
                      </LiveScore>
                    </ProbeMeta>
                  </ProbeBody>
                  <ProbeActions>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => beginProbe(kind)}
                      disabled={!running}
                    >
                      {probe ? <RefreshCw size={13} /> : <Check size={13} />}
                      {t("valorant.calibrate")}
                    </Button>
                    {probe && (
                      <Button size="sm" variant="danger" onClick={() => removeProbe(kind)}>
                        {t("valorant.removeProbe")}
                      </Button>
                    )}
                  </ProbeActions>
                  {probe && (
                    <ThresholdRow>
                      <span>{t("valorant.threshold")}</span>
                      <input
                        type="range"
                        min={0.5}
                        max={0.98}
                        step={0.01}
                        value={probe.threshold}
                        onChange={(e) =>
                          changeThreshold(kind, Number(e.target.value), false)
                        }
                        onPointerUp={(e) =>
                          changeThreshold(kind, Number(e.currentTarget.value), true)
                        }
                      />
                      <b>{probe.threshold.toFixed(2)}</b>
                    </ThresholdRow>
                  )}
                </ProbeCard>
              );
            })}
          </ProbeGrid>
        </Card>

        <Card>
          <SectionHead>
            <Video size={17} />
            <b>{t("valorant.step3")}</b>
          </SectionHead>
          <Muted style={{ fontSize: 12.5, marginTop: 4 }}>{t("valorant.step3Hint")}</Muted>
          <Footnote>
            <span>{t("valorant.live")}</span>
            <code>
              {PROBE_KINDS.map((kind) => `${kind}:${live?.scores[kind] ?? "-"}`).join("  ")}
            </code>
          </Footnote>
          <Muted style={{ fontSize: 12, marginTop: 10 }}>{t("valorant.reactionsHint")}</Muted>
          <Controls>
            <Button variant="ghost" onClick={() => navigate("/games")}>
              {t("valorant.openGames")}
            </Button>
          </Controls>
        </Card>
      </Stack>

      {picking && (
        <RegionPicker
          imageUrl={picking.imageUrl}
          title={t("valorant.selectRegion", { probe: t(`valorant.probe.${picking.kind}`) })}
          hint={t("valorant.selectRegionHint")}
          cancelLabel={t("valorant.cancel")}
          confirmLabel={t("valorant.confirm")}
          onCancel={() => setPicking(null)}
          onConfirm={confirmProbe}
        />
      )}
    </StoryStage>
  );
}

/** Full-frame snapshot with a drag-to-select rectangle. */
function RegionPicker({
  imageUrl,
  title,
  hint,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  imageUrl: string;
  title: string;
  hint: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: (rect: NormRect) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<NormRect | null>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);

  const toNorm = (e: ReactPointerEvent) => {
    const box = boxRef.current;
    if (!box) return { x: 0, y: 0 };
    const r = box.getBoundingClientRect();
    return {
      x: r.width ? (e.clientX - r.left) / r.width : 0,
      y: r.height ? (e.clientY - r.top) / r.height : 0,
    };
  };

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toNorm(e);
    setStart(p);
    setRect(null);
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!start) return;
    const p = toNorm(e);
    setRect(rectFromPoints(start.x, start.y, p.x, p.y));
  };

  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (start) {
      const p = toNorm(e);
      setRect(rectFromPoints(start.x, start.y, p.x, p.y));
    }
    setStart(null);
  };

  return (
    <Overlay>
      <Panel>
        <b>{title}</b>
        <Muted style={{ fontSize: 12 }}>{hint}</Muted>
        <ImageWrap
          ref={boxRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <img src={imageUrl} alt="" draggable={false} />
          {rect && (
            <Selection
              style={{
                left: `${rect.x * 100}%`,
                top: `${rect.y * 100}%`,
                width: `${rect.w * 100}%`,
                height: `${rect.h * 100}%`,
              }}
            />
          )}
        </ImageWrap>
        <RowEnd>
          <Muted style={{ fontSize: 11 }}>
            {rect
              ? `${Math.round(rect.w * 100)}% × ${Math.round(rect.h * 100)}%`
              : hint}
          </Muted>
          <Button variant="ghost" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button disabled={!rect} onClick={() => rect && onConfirm(rect)}>
            {confirmLabel}
          </Button>
        </RowEnd>
      </Panel>
    </Overlay>
  );
}

/* ————————————————————————— styles ————————————————————————— */

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const BackLink = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  padding: 0;
  border: none;
  background: none;
  color: ${({ theme }) => theme.textSoft};
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  &:hover { color: ${({ theme }) => theme.accent}; }
`;

const Safety = styled.div`
  display: flex;
  gap: 14px;
  align-items: flex-start;
  color: ${({ theme }) => theme.accent};
  b { color: ${({ theme }) => theme.text}; font-size: 14px; }
  p {
    margin-top: 6px;
    color: ${({ theme }) => theme.textSoft};
    font-size: 12.5px;
    line-height: 1.6;
    max-width: 980px;
  }
`;

const SectionHead = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  b { font-size: 14px; }
  svg { color: ${({ theme }) => theme.accent}; }
`;

const Controls = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 14px;
`;

const Select = styled.select`
  min-width: 260px;
  max-width: 420px;
  flex: 1;
  height: 38px;
  padding: 0 13px;
  border-radius: ${({ theme }) => theme.radiusSm};
  border: 1px solid ${({ theme }) => theme.border};
  background: rgba(8, 11, 22, 0.78);
  color: ${({ theme }) => theme.text};
  font-size: 12.5px;
  outline: none;
  &:focus { border-color: ${({ theme }) => theme.accent}; }
`;

const Hint = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  font-size: 12px;
  color: ${({ theme }) => theme.warning};
`;

const Preview = styled.div`
  position: relative;
  margin-top: 14px;
  border-radius: ${({ theme }) => theme.radiusSm};
  border: 1px solid ${({ theme }) => theme.border};
  background: rgba(4, 6, 12, 0.75);
  overflow: hidden;
  aspect-ratio: 16 / 9;
  max-height: 420px;
  video {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
`;

const PreviewOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: ${({ theme }) => theme.textDim};
  font-size: 12.5px;
  background: rgba(4, 6, 12, 0.35);
`;

const ProbeGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;
  @media (max-width: 1180px) { grid-template-columns: 1fr; }
`;

const ProbeCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: ${({ theme }) => theme.radiusSm};
  border: 1px solid ${({ theme }) => theme.borderSoft};
  background: rgba(5, 8, 16, 0.42);
`;

const ProbeHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  b { font-size: 12.5px; }
`;

const ProbeHint = styled.div`
  font-size: 11.5px;
  line-height: 1.5;
  color: ${({ theme }) => theme.textDim};
`;

const ProbeBody = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const Thumb = styled.img`
  width: 64px;
  height: 64px;
  object-fit: contain;
  border-radius: 8px;
  border: 1px solid ${({ theme }) => theme.borderSoft};
  background: repeating-conic-gradient(#161a26 0% 25%, #0d101a 0% 50%) 50% / 12px 12px;
`;

const ThumbEmpty = styled.div`
  width: 64px;
  height: 64px;
  border-radius: 8px;
  border: 1px dashed ${({ theme }) => theme.border};
  background: rgba(255, 255, 255, 0.02);
`;

const ProbeMeta = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
`;

const LiveScore = styled.div`
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  color: ${({ theme }) => theme.textDim};
  b {
    color: ${({ theme }) => theme.text};
    font-variant-numeric: tabular-nums;
  }
`;

const ProbeActions = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
`;

const ThresholdRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: ${({ theme }) => theme.textDim};
  input {
    flex: 1;
    accent-color: ${({ theme }) => theme.accent};
  }
  b {
    font-variant-numeric: tabular-nums;
    color: ${({ theme }) => theme.textSoft};
  }
`;

const Footnote = styled.div`
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11px;
  color: ${({ theme }) => theme.textDim};
  code {
    font-size: 10.5px;
    color: ${({ theme }) => theme.textSoft};
    white-space: pre-wrap;
    word-break: break-all;
  }
`;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(2, 4, 10, 0.78);
  backdrop-filter: blur(8px);
`;

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: min(1100px, 94vw);
  max-height: 92vh;
  padding: 18px;
  border-radius: ${({ theme }) => theme.radius};
  border: 1px solid ${({ theme }) => theme.glassBorder};
  background: rgba(10, 13, 24, 0.96);
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
  overflow: auto;
`;

const ImageWrap = styled.div`
  position: relative;
  display: inline-block;
  line-height: 0;
  max-width: 100%;
  overflow: hidden;
  cursor: crosshair;
  user-select: none;
  touch-action: none;
  img {
    display: block;
    max-width: 100%;
    max-height: 64vh;
    width: auto;
    height: auto;
    border-radius: 8px;
  }
`;

const Selection = styled.div`
  position: absolute;
  border: 1.5px solid ${({ theme }) => theme.accent};
  background: rgba(125, 242, 197, 0.16);
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.35);
  pointer-events: none;
`;

const RowEnd = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
`;

export default ValorantPage;
