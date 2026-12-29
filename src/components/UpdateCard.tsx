import { useEffect, useState } from "react";
import styled from "styled-components";
import { ArrowDownToLine, CheckCircle2, RefreshCw, RotateCcw, TriangleAlert } from "lucide-react";
import { bridge, type UpdateState } from "../bridge";
import { useT } from "../i18n";
import { LiquidButton } from "./liquid";

/**
 * "Check for updates" panel.
 *
 * Packaged builds run one lightweight read-only version check (`latest.yml`)
 * after legal acceptance so users see a badge when a new release ships;
 * downloads and installs never happen without an explicit user click.
 * The dev build reports "unsupported" and shows a one-line explanation.
 */
export function UpdateCard() {
  const t = useT();
  const [state, setState] = useState<UpdateState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void bridge.updateState().then((s) => {
      if (alive) setState(s);
    });
    const off = bridge.onUpdateState((s) => setState(s));
    return () => {
      alive = false;
      off();
    };
  }, []);

  const phase = state?.phase ?? "idle";

  const run = async (fn: () => Promise<UpdateState | boolean>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const status = (() => {
    if (!state) return t("update.loading");
    switch (state.phase) {
      case "unsupported":
        return t("update.devHint");
      case "checking":
        return t("update.checking");
      case "available":
        return t("update.available", { version: state.version ?? "" });
      case "none":
        return t("update.none");
      case "downloading":
        return t("update.downloading", { percent: state.percent ?? 0 });
      case "downloaded":
        return t("update.ready", { version: state.version ?? "" });
      case "error":
        return t("update.error", { message: messageFor(state.message, t) });
      default:
        return t("update.idle");
    }
  })();

  const icon = (() => {
    if (phase === "error") return <TriangleAlert size={16} />;
    if (phase === "downloaded" || phase === "none") return <CheckCircle2 size={16} />;
    if (phase === "available") return <ArrowDownToLine size={16} />;
    return <RefreshCw size={16} />;
  })();

  return (
    <Wrap>
      <Head>
        <h3>{t("update.title")}</h3>
        <Version>
          {t("update.current")} <code>v{state?.currentVersion ?? "—"}</code>
        </Version>
      </Head>

      <Status $tone={phase === "error" ? "bad" : phase === "available" || phase === "downloaded" ? "good" : "plain"}>
        {icon}
        <span>{status}</span>
      </Status>

      {phase === "downloading" && (
        <Bar>
          <i style={{ width: `${state?.percent ?? 0}%` }} />
        </Bar>
      )}

      {phase !== "unsupported" && (
        <Actions>
          {(phase === "idle" || phase === "none" || phase === "error") && (
            <LiquidButton variant="glass" size="sm" disabled={busy} onClick={() => void run(() => bridge.checkUpdate())}>
              <RefreshCw size={14} /> {t("update.check")}
            </LiquidButton>
          )}
          {phase === "checking" && (
            <LiquidButton variant="glass" size="sm" disabled>
              <RefreshCw size={14} /> {t("update.checkingShort")}
            </LiquidButton>
          )}
          {phase === "available" && (
            <LiquidButton variant="primary" size="sm" disabled={busy} onClick={() => void run(() => bridge.downloadUpdate())}>
              <ArrowDownToLine size={14} /> {t("update.download")}
            </LiquidButton>
          )}
          {phase === "downloaded" && (
            <LiquidButton variant="primary" size="sm" disabled={busy} onClick={() => void run(() => bridge.installUpdate())}>
              <RotateCcw size={14} /> {t("update.install")}
            </LiquidButton>
          )}
        </Actions>
      )}
    </Wrap>
  );
}

/** Map the main process' short error codes to localised text. */
function messageFor(code: string | undefined, t: (k: string) => string): string {
  if (code === "no-feed") return t("update.errNoFeed");
  if (code === "offline") return t("update.errOffline");
  return code ?? t("update.errUnknown");
}

const Wrap = styled.div`display: flex; flex-direction: column; gap: 12px;`;
const Head = styled.div`
  display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  h3 { font-size: 15px; color: ${({ theme }) => theme.accentWarm}; margin: 0; }
`;
const Version = styled.span`
  font-size: 11.5px; color: ${({ theme }) => theme.textDim};
  code { color: ${({ theme }) => theme.accent}; font-size: 11.5px; }
`;
const Status = styled.div<{ $tone: "plain" | "good" | "bad" }>`
  display: flex; align-items: center; gap: 8px; font-size: 12.5px;
  color: ${({ theme, $tone }) =>
    $tone === "bad" ? theme.danger : $tone === "good" ? theme.success : theme.textSoft};
  svg { flex: 0 0 auto; }
`;
const Bar = styled.div`
  height: 5px; border-radius: 99px; background: rgba(255,255,255,0.09); overflow: hidden;
  i {
    display: block; height: 100%; border-radius: inherit;
    background: linear-gradient(90deg, ${({ theme }) => theme.accent}, ${({ theme }) => theme.accent2});
    transition: width .3s ease;
  }
`;
const Actions = styled.div`display: flex; gap: 10px; flex-wrap: wrap;`;
