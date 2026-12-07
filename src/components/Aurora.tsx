import styled from "styled-components";

/**
 * The aurora field the whole app floats on.
 *
 * It lives as real DOM nodes rather than `body::before/::after` because the
 * liquid-glass engine rasterises the page into a texture: pseudo-elements and
 * `filter` are not sampled, a real element with radial gradients is. So this is
 * simultaneously what you see and what the glass refracts — the brighter these
 * fields are, the more the glass has to bend.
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
  inset: -26%;
  z-index: -1;
  pointer-events: none;
  will-change: transform;
`;

const FieldA = styled.div`
  ${base}
  opacity: 1;
  background:
    radial-gradient(42% 36% at 14% 16%, rgba(125, 242, 197, 0.62), rgba(125, 242, 197, 0.22) 42%, transparent 70%),
    radial-gradient(40% 34% at 86% 10%, rgba(139, 141, 255, 0.70), rgba(139, 141, 255, 0.24) 44%, transparent 70%),
    radial-gradient(46% 42% at 76% 90%, rgba(255, 107, 143, 0.42), transparent 70%),
    radial-gradient(64% 52% at 50% 48%, rgba(64, 120, 255, 0.26), transparent 76%);
  animation: aurora-a 26s ease-in-out infinite alternate;
`;

const FieldB = styled.div`
  ${base}
  opacity: 0.9;
  background:
    radial-gradient(36% 32% at 38% 66%, rgba(94, 242, 155, 0.40), transparent 72%),
    radial-gradient(40% 36% at 2% 84%, rgba(64, 120, 255, 0.52), transparent 72%),
    radial-gradient(30% 26% at 98% 4%, rgba(255, 162, 107, 0.48), transparent 74%),
    radial-gradient(34% 30% at 64% 26%, rgba(184, 120, 255, 0.34), transparent 74%);
  animation: aurora-b 34s ease-in-out infinite alternate;
`;

/** A quiet lift under the content column, so panes have light to bend. */
const FieldC = styled.div`
  ${base}
  inset: -10%;
  opacity: 0.8;
  background:
    radial-gradient(46% 40% at 50% 38%, rgba(150, 190, 255, 0.20), transparent 72%),
    radial-gradient(40% 46% at 30% 78%, rgba(125, 242, 197, 0.14), transparent 74%);
`;
