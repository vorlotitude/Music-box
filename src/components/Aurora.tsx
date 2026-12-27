import styled from "styled-components";

/**
 * The ambient aurora field the whole app floats on.
 *
 * Kept velvety and balanced so frosted glass panels read with depth and glow
 * while preserving crisp text contrast on every page.
 */
export function Aurora() {
  return (
    <>
      <FieldA aria-hidden />
      <FieldB aria-hidden />
      <FieldC aria-hidden />
    </>
  );
}

const base = `
  position: fixed;
  inset: -24%;
  z-index: -1;
  pointer-events: none;
  will-change: transform;
`;

const FieldA = styled.div`
  ${base}
  opacity: 0.78;
  background:
    radial-gradient(40% 34% at 14% 16%, rgba(125, 242, 197, 0.40), rgba(125, 242, 197, 0.12) 44%, transparent 72%),
    radial-gradient(42% 36% at 86% 12%, rgba(139, 141, 255, 0.48), rgba(139, 141, 255, 0.14) 46%, transparent 72%),
    radial-gradient(44% 40% at 78% 90%, rgba(255, 107, 143, 0.28), transparent 70%),
    radial-gradient(60% 50% at 50% 48%, rgba(64, 118, 255, 0.18), transparent 76%);
  animation: aurora-a 28s ease-in-out infinite alternate;
`;

const FieldB = styled.div`
  ${base}
  opacity: 0.68;
  background:
    radial-gradient(36% 32% at 36% 68%, rgba(94, 242, 155, 0.24), transparent 72%),
    radial-gradient(38% 36% at 4% 84%, rgba(64, 120, 255, 0.34), transparent 72%),
    radial-gradient(28% 24% at 96% 6%, rgba(255, 162, 107, 0.28), transparent 74%),
    radial-gradient(34% 30% at 64% 26%, rgba(184, 120, 255, 0.22), transparent 74%);
  animation: aurora-b 36s ease-in-out infinite alternate;
`;

/** Subtle luminous core lift behind the workspace so glass borders catch light. */
const FieldC = styled.div`
  ${base}
  inset: -10%;
  opacity: 0.65;
  background:
    radial-gradient(48% 42% at 52% 34%, rgba(136, 174, 255, 0.13), transparent 72%),
    radial-gradient(38% 44% at 24% 80%, rgba(125, 242, 197, 0.10), transparent 74%);
`;
