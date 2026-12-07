import styled from "styled-components";
import { X } from "lucide-react";
import { LiquidButton } from "./liquid";
import { useApp, type Notice } from "../state/useApp";
import { useT } from "../i18n";

/**
 * User-facing status/error host (§26). Renders engine-translated notices
 * (audio unavailable, game disconnected, ...) as dismissible liquid-glass
 * toasts. Purely a view: notice data comes from the store, which the
 * app layer feeds.
 */
export function NoticeHost() {
  const t = useT();
  const notices = useApp((s) => s.notices);
  const dismiss = useApp((s) => s.dismissNotice);

  return (
    <Host aria-live="polite">
      {notices.map((n) => (
        <Toast key={n.id} $kind={n.kind}>
          <Text>{n.text}</Text>
          <Dismiss aria-label={t("notice.dismiss")} onClick={() => dismiss(n.id)}>
            <X size={14} />
          </Dismiss>
        </Toast>
      ))}
    </Host>
  );
}

const Host = styled.div`
  position: fixed;
  top: 26px;
  right: 26px;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(360px, calc(100vw - 36px));
`;

const kindColor = {
  info: "accent",
  warn: "accentWarm",
  error: "danger",
} as const;

const Toast = styled.div<{ $kind: Notice["kind"] }>`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px 15px;
  border-radius: 18px;
  background:
    radial-gradient(140% 100% at 10% -20%, rgba(255,255,255,0.12), transparent 60%),
    rgba(255,255,255,0.02);
  backdrop-filter: ${({ theme }) => theme.blur};
  -webkit-backdrop-filter: ${({ theme }) => theme.blur};
  border: 1px solid ${({ theme }) => theme.glassBorder};
  box-shadow:
    inset 0 1px 0 ${({ theme }) => theme.glassHi},
    0 18px 44px rgba(0,0,0,0.4);
  overflow: hidden;
  animation: toast-in 0.34s cubic-bezier(0.34, 1.56, 0.64, 1);
  transition: border-color 0.2s, transform 0.2s;

  /* tinted aurora glow bleeding from the left edge */
  &::before {
    content: "";
    position: absolute;
    left: 0; top: 12%; bottom: 12%;
    width: 3px;
    border-radius: 99px;
    background: ${({ theme, $kind }) => theme[kindColor[$kind]]};
    box-shadow: 0 0 14px ${({ theme, $kind }) => theme[kindColor[$kind]]};
  }
  &:hover {
    border-color: rgba(255,255,255,0.28);
    transform: translateX(-2px);
  }

  @keyframes toast-in {
    0%   { opacity: 0; transform: translateX(22px) scale(0.94); }
    70%  { opacity: 1; transform: translateX(-2px) scale(1.01); }
    100% { opacity: 1; transform: translateX(0) scale(1); }
  }
`;

const Text = styled.span`
  flex: 1;
  font-size: 13px;
  line-height: 1.45;
  color: ${({ theme }) => theme.text};
`;

const Dismiss = styled(LiquidButton).attrs({ variant: "glass", size: "xs", shape: "circle" })`
  color: ${({ theme }) => theme.textDim};
  svg { width: 12px; height: 12px; }
`;
