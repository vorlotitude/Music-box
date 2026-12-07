/**
 * Rig — turns chapter + beat into joint positions for the two fighters.
 *
 * All coordinates are local to the pelvis, +x is the way the fighter faces,
 * +y is up, and 1.0 is the canvas height. The shader mirrors and rotates the
 * whole local frame per side, so this file stays mirror-agnostic.
 *
 * Slot map (20 × vec2, uploaded to `uA` / `uB`):
 *   0 head · 1 neck · 2 chest · 3 pelvis
 *   4 shoulderL · 5 elbowL · 6 handL
 *   7 shoulderR · 8 elbowR · 9 handR
 *  10 hipL · 11 kneeL · 12 ankleL
 *  13 hipR · 14 kneeR · 15 ankleR
 *  16 instrument body · 17 instrument neck end · 18 bow tip
 */

export type Side = "ct" | "t";

type V2 = [number, number];

const SKELETON = {
  chest: [0, 0.150] as V2,
  neck: [0, 0.184] as V2,
  head: [0, 0.252] as V2,
  shL: [-0.079, 0.128] as V2,
  shR: [0.079, 0.128] as V2,
  hipL: [-0.033, 0] as V2,
  hipR: [0.033, 0] as V2,
  /* a staggered stance — one foot back: this alone stops them reading as mannequins */
  knL: [-0.046, -0.192] as V2,
  knR: [0.046, -0.190] as V2,
  anL: [-0.062, -0.352] as V2,
  anR: [0.066, -0.350] as V2,
};

type Arm = { elL: V2; haL: V2; elR: V2; haR: V2 };
type Kit = { body: V2; neck: V2 };

const IDLE_ARM: Arm = {
  elL: [-0.094, 0.010],
  haL: [-0.098, -0.118],
  elR: [0.094, 0.006],
  haR: [0.102, -0.122],
};

const PLAY_ARM: Record<Side, Arm> = {
  // guitar: left hand up the fretboard, right hand strumming over the body
  ct: { elL: [-0.110, 0.058], haL: [-0.166, 0.050], elR: [0.104, 0.012], haR: [0.030, -0.062] },
  // cello: left hand high on the neck, right hand drawing the bow
  t: { elL: [-0.004, 0.036], haL: [0.038, 0.104], elR: [0.136, 0.014], haR: [0.072, -0.056] },
};

const IDLE_KIT: Record<Side, Kit> = {
  ct: { body: [0.075, -0.100], neck: [0.150, 0.052] },
  t: { body: [0.078, -0.148], neck: [0.132, 0.020] },
};

const PLAY_KIT: Record<Side, Kit> = {
  ct: { body: [0.016, -0.070], neck: [-0.190, 0.066] },
  t: { body: [0.044, -0.146], neck: [0.032, 0.118] },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix2 = (a: V2, b: V2, t: number): V2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** 0 at rest, 1 in full duet. Chapter 1 (ceasefire) lifts the instruments halfway. */
export const playAmount = (chapter: number) => smoothstep(0.7, 1.85, chapter);

/**
 * Fill `out` (40 floats) with the joints for one side.
 * `beat` is the 0..1 phase inside the current beat, `chapter` is 0..2 continuous.
 */
export function writeJoints(
  out: Float32Array,
  side: Side,
  chapter: number,
  beat: number,
  time: number,
  energy: number,
): void {
  const play = playAmount(chapter);
  const calm = 1 - smoothstep(0.8, 1.9, chapter); // standoff is tenser, duet looser
  const arm = {
    elL: mix2(IDLE_ARM.elL, PLAY_ARM[side].elL, play),
    haL: mix2(IDLE_ARM.haL, PLAY_ARM[side].haL, play),
    elR: mix2(IDLE_ARM.elR, PLAY_ARM[side].elR, play),
    haR: mix2(IDLE_ARM.haR, PLAY_ARM[side].haR, play),
  };
  const kit = {
    body: mix2(IDLE_KIT[side].body, PLAY_KIT[side].body, play),
    neck: mix2(IDLE_KIT[side].neck, PLAY_KIT[side].neck, play),
  };

  const twoPi = Math.PI * 2;
  const strum = Math.sin(twoPi * beat * 2);
  const bow = Math.sin(twoPi * beat * 2 + 0.9);
  const sway = Math.sin(time * 0.9) * 0.0035 * calm + Math.sin(twoPi * beat * 0.5) * 0.0022;
  const breathe = Math.sin(time * 1.35) * 0.0022;
  const bob = Math.sin(twoPi * beat) * 0.0045 * play * (0.6 + 0.4 * energy);

  if (side === "ct") {
    // strumming hand: fast vertical sweep over the strings
    arm.haR = [arm.haR[0] - strum * 0.005 * play, arm.haR[1] + strum * 0.018 * play];
    arm.elR = [arm.elR[0] + strum * 0.003 * play, arm.elR[1] + strum * 0.006 * play];
    // fretting hand slides a little along the neck
    arm.haL = [arm.haL[0] + Math.sin(time * 0.7) * 0.004 * play, arm.haL[1] + Math.sin(time * 0.9) * 0.003 * play];
  } else {
    // bow arm draws across the body
    arm.haR = [arm.haR[0] + bow * 0.031 * play, arm.haR[1] + bow * 0.004 * play];
    arm.elR = [arm.elR[0] + bow * 0.012 * play, arm.elR[1] + bob * 0.4];
    arm.haL = [arm.haL[0] + Math.sin(time * 0.8) * 0.0025 * play, arm.haL[1] + Math.sin(time * 1.1) * 0.004 * play];
  }

  const lean = 0.006 * play + Math.sin(twoPi * beat * 0.5) * 0.0018 * play;
  const head: V2 = [
    SKELETON.head[0] + sway * 0.9 + Math.sin(twoPi * beat) * 0.0022 * play + lean * 1.6,
    SKELETON.head[1] + bob + breathe - 0.004 * play,
  ];
  const chest: V2 = [SKELETON.chest[0] + sway * 0.5 + lean, SKELETON.chest[1] + breathe];
  const shL: V2 = [SKELETON.shL[0] + sway * 0.6, SKELETON.shL[1] + breathe];
  const shR: V2 = [SKELETON.shR[0] + sway * 0.6, SKELETON.shR[1] + breathe];

  const set = (i: number, v: V2) => {
    out[i * 2] = v[0];
    out[i * 2 + 1] = v[1];
  };

  set(0, head);
  set(1, [chest[0], chest[1] + 0.034]);
  set(2, chest);
  set(3, [0, 0]);
  set(4, shL);
  set(5, arm.elL);
  set(6, arm.haL);
  set(7, shR);
  set(8, arm.elR);
  set(9, arm.haR);
  set(10, SKELETON.hipL);
  set(11, SKELETON.knL);
  set(12, SKELETON.anL);
  set(13, SKELETON.hipR);
  set(14, SKELETON.knR);
  set(15, SKELETON.anR);
  set(16, kit.body);
  set(17, kit.neck);

  if (side === "t") {
    // bow tip trails the hand, angled across the cello
    set(18, [arm.haR[0] + 0.165, arm.haR[1] + 0.022]);
  } else {
    set(18, [arm.haR[0] + 0.02, arm.haR[1] - 0.02]);
  }
}

export const JOINT_FLOATS = 40;
