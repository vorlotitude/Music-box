import styled, { keyframes } from "styled-components";
import { X, Info, AlertTriangle, AlertCircle } from "lucide-react";
import { LiquidButton } from "./liquid";
import { useApp, type Notice } from "../state/useApp";
import { useT } from "../i18n";

export function NoticeHost() {
  const t = useT();
  const notices = useApp((s) => s.notices);
  const dismiss = useApp((s) => s.dismissNotice);

  return (
    <Host aria-live="polite">
      {notices.map((n) => (
        <Toast key={n.id} $kind={n.kind}>
          <KindIcon $kind={n.kind}>
            {n.kind === "error" ? (
              <AlertCircle size={15} />
            ) : n.kind === "warn" ? (
              <AlertTriangle size={15} />
            ) : (
              <Info size={15} />
            )}
          </KindIcon>
          <Text>{n.text}</Text>
          <Dismiss aria-label={t("notice.dismiss")} onClick={() => dismiss(n.id)}>
            <X size={13} />
          </Dismiss>
          <ProgressBar $kind={n.kind} />
        </Toast>
      ))}
    </Host>
  );
}

const shrink = keyframes`
  from { transform: scaleX(1); }
  to   { transform: scaleX(0); }
`;

const Host = styled.div`
  position: fixed;
  top: 78px;
  right: 22px;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(360px, calc(100vw - 36px));
`;

const shadowAccent = {
  info: "#d8ff00",
  warn: "#ff5a1f",
  error: "#ff4655",
} as const;

const Toast = styled.div<{ $kind: Notice["kind"] }>`
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 12px 15px 14px;
  border-radius: 14px;
  background: #f4f1e8;
  color: #101114;
  border: 2.5px solid #000000;
  box-shadow: 5px 5px 0 ${({ $kind }) => shadowAccent[$kind]};
  overflow: hidden;
  animation: toast-in 0.24s cubic-bezier(0.22, 1, 0.36, 1);
`;

const ProgressBar = styled.span<{ $kind: Notice["kind"] }>`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 4px;
  transform-origin: left;
  background: ${({ $kind }) => shadowAccent[$kind]};
  animation: ${shrink} 6s linear forwards;
`;

const KindIcon = styled.span<{ $kind: Notice["kind"] }>`
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  flex: 0 0 auto;
  background: #101114;
  color: ${({ $kind }) => shadowAccent[$kind]};
`;

const Text = styled.span`
  flex: 1;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.5;
  color: #101114;
`;

const Dismiss = styled(LiquidButton).attrs({ variant: "cream", size: "xs", shape: "circle" })`
  width: 26px;
  height: 26px;
  svg { width: 12px; height: 12px; }
`;
