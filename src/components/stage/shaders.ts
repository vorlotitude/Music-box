/**
 * Stage shaders — the "Aurora Duet" hero.
 *
 * A single full-screen WebGL2 pass draws the whole scene procedurally:
 * a Counter-Terrorist on guitar and a Terrorist on cello, built from signed
 * distance fields (capsules, circles, rounded boxes), lit by volumetric stage
 * beams, with beat-synced ripples, staff lines, dust and a narrative colour
 * grade travelling between three chapters.
 *
 * Joint arrays `uA / uB` are 20 vec2 in scene space (x right, y up, 1.0 =
 * canvas height), written every frame by rig.ts — the shader only draws.
 */

export const STAGE_VERT = `#version 300 es
precision highp float;
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const STAGE_FRAG = `#version 300 es
precision highp float;

out vec4 fragColor;

uniform vec2  uRes;
uniform float uTime;
uniform float uChapter;   // 0 = standoff, 1 = ceasefire, 2 = duet
uniform float uBeat;      // 0..1 inside one beat
uniform float uEnergy;    // 0..1 musical energy
uniform float uPulse;     // 0..1 decaying event flash
uniform vec3  uPulseCol;
uniform vec2  uPointer;   // -1..1
uniform float uFocus;     // -1..1, which side the pointer favours
uniform vec2  uA[20];     // CT joints
uniform vec2  uB[20];     // T  joints

float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdCircle(vec2 p, vec2 c, float r) { return length(p - c) - r; }

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

float sdRotBox(vec2 p, vec2 c, vec2 b, float a, float r) {
  float s = sin(-a), co = cos(-a);
  vec2 q = vec2(co * (p.x - c.x) - s * (p.y - c.y), s * (p.x - c.x) + co * (p.y - c.y));
  return sdBox(q, b, r);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 34.56);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float s = 0.0, amp = 0.5;
  for (int i = 0; i < 4; i++) { s += amp * vnoise(p); p *= 2.03; amp *= 0.5; }
  return s;
}

vec2 jt(int w, int i) { return w == 0 ? uA[i] : uB[i]; }

/**
 * One operator, holding one instrument.
 * Returns vec4(rgb, signed distance) in the fighter's local space.
 */
vec4 figure(vec2 p, int w, int kind, float play, float time) {
  vec2 head  = jt(w, 0);
  vec2 chest = jt(w, 2);  vec2 pelvis = jt(w, 3);
  vec2 shL = jt(w, 4), elL = jt(w, 5), haL = jt(w, 6);
  vec2 shR = jt(w, 7), elR = jt(w, 8), haR = jt(w, 9);
  vec2 hipL = jt(w, 10), knL = jt(w, 11), anL = jt(w, 12);
  vec2 hipR = jt(w, 13), knR = jt(w, 14), anR = jt(w, 15);
  vec2 iA = jt(w, 16), iB = jt(w, 17), iC = jt(w, 18);

  vec3 suit   = kind == 0 ? vec3(0.048, 0.072, 0.118) : vec3(0.100, 0.068, 0.046);
  vec3 gear   = kind == 0 ? vec3(0.026, 0.036, 0.058) : vec3(0.048, 0.034, 0.026);
  vec3 vestC  = kind == 0 ? vec3(0.034, 0.048, 0.076) : vec3(0.066, 0.050, 0.036);
  vec3 gloveC = kind == 0 ? vec3(0.016, 0.020, 0.030) : vec3(0.018, 0.014, 0.012);
  vec3 headC  = kind == 0 ? vec3(0.030, 0.040, 0.062) : vec3(0.070, 0.050, 0.036);
  vec3 accC   = kind == 0 ? vec3(0.380, 0.900, 1.000) : vec3(1.000, 0.560, 0.230);
  vec3 woodC  = kind == 0 ? vec3(0.740, 0.330, 0.165) : vec3(0.640, 0.270, 0.165);

  // ————————————————— silhouette: one smooth body —————————————————
  float dLegs = min(
    min(sdSeg(p, hipL, knL, 0.0285), sdSeg(p, knL, anL, 0.0225)),
    min(sdSeg(p, hipR, knR, 0.0285), sdSeg(p, knR, anR, 0.0225)));
  float dBoots = min(
    sdSeg(p, anL - vec2(0.002, 0.012), anL + vec2(0.048, -0.010), 0.0265),
    sdSeg(p, anR - vec2(0.002, 0.012), anR + vec2(0.048, -0.010), 0.0265));
  dLegs = min(dLegs, dBoots);

  float dHips = sdSeg(p, hipL, hipR, 0.0350);
  float dTorso = sdSeg(p, pelvis, chest, 0.0475);
  float dChestMass = sdBox(p - (chest + vec2(0.004, -0.010)), vec2(0.0505, 0.0390), 0.026);
  float dYoke = sdSeg(p, shL, shR, 0.0305);

  float dArms = min(
    min(sdSeg(p, shL, elL, 0.0250), sdSeg(p, elL, haL, 0.0200)),
    min(sdSeg(p, shR, elR, 0.0250), sdSeg(p, elR, haR, 0.0200)));

  float dNeck = sdSeg(p, chest + vec2(0.008, 0.030), head - vec2(0.004, 0.030), 0.0195);

  float dHeadShape = sdCircle(p, head, 0.0455);
  if (kind == 0) {
    // helmet: brim forward, a slightly pointed crown at the back
    dHeadShape = smin(dHeadShape, sdCircle(p, head + vec2(-0.008, 0.004), 0.0475), 0.010);
    dHeadShape = min(dHeadShape, sdRotBox(p, head + vec2(0.028, -0.0250), vec2(0.030, 0.0085), -0.10, 0.007));
    dHeadShape = min(dHeadShape, sdRotBox(p, head + vec2(0.036, -0.0180), vec2(0.020, 0.0060), 0.28, 0.005));
  } else {
    dHeadShape = smin(dHeadShape, sdCircle(p, head + vec2(-0.004, 0.002), 0.0465), 0.012);
    dHeadShape = min(dHeadShape, sdRotBox(p, head + vec2(-0.030, -0.016), vec2(0.020, 0.024), 0.25, 0.012));
  }

  float d = dLegs;
  d = smin(d, dHips, 0.020);
  d = smin(d, dTorso, 0.024);
  d = smin(d, dChestMass, 0.030);
  d = smin(d, dYoke, 0.026);
  d = smin(d, dArms, 0.018);
  d = smin(d, dNeck, 0.016);
  d = smin(d, dHeadShape, 0.014);

  // ————————————————— instrument (part of the outline too) —————————————————
  vec2 dir = iB - iA;
  float L = max(length(dir), 1e-4);
  vec2 u = dir / L;
  float ang = atan(dir.y, dir.x);
  float dInstr;

  if (kind == 0) {
    float dLow = sdCircle(p, iA - u * 0.011, 0.0425);
    float dUp  = sdCircle(p, iA + u * 0.031, 0.0335);
    float dNeckI = sdSeg(p, iA + u * 0.022, iB, 0.0095);
    dInstr = min(min(dLow, dUp), dNeckI);
    dInstr = min(dInstr, sdRotBox(p, iB, vec2(0.022, 0.017), ang, 0.006));
  } else {
    float dLow = sdCircle(p, iA - u * 0.012, 0.0530);
    float dUp  = sdCircle(p, iA + u * 0.058, 0.0415);
    float dWaist = sdBox(p - (iA + u * 0.022), vec2(0.0300, 0.0180), 0.016);
    float dNeckI = sdSeg(p, iA + u * 0.068, iB, 0.0085);
    dInstr = min(min(min(dLow, dUp), dWaist), dNeckI);
    dInstr = min(dInstr, sdCircle(p, iB, 0.0125));
  }
  float dBow = kind == 0 ? 1.0 : sdSeg(p, haR, iC, 0.0052);
  d = min(d, min(dInstr, dBow));

  // ————————————————— colour regions, clipped to the body —————————————————
  vec3 col = suit;

  vec2 vc = mix(pelvis, chest, 0.54);
  float dVest   = sdBox(p - vc, vec2(0.0560, 0.0610), 0.020);
  float dCollar = sdBox(p - (chest + vec2(0.014, 0.029)), vec2(0.038, 0.0105), 0.006);
  float dStrapL = sdBox(p - (chest + vec2(-0.027, 0.002)), vec2(0.0085, 0.032), 0.005);
  float dStrapR = sdBox(p - (chest + vec2(0.031, 0.002)), vec2(0.0085, 0.032), 0.005);
  if (dVest < 0.0) col = vestC;
  if (dCollar < 0.0) col = vestC * 0.72;
  if (dStrapL < 0.0 || dStrapR < 0.0) col = vestC * 1.12;

  float dBelt = sdBox(p - (pelvis + vec2(0.0, 0.018)), vec2(0.052, 0.0120), 0.005);
  float dPouch = min(
    min(sdBox(p - (vc + vec2(0.030, -0.038)), vec2(0.0165, 0.0205), 0.008),
        sdBox(p - (vc + vec2(-0.030, -0.038)), vec2(0.0165, 0.0205), 0.008)),
    sdBox(p - (vc + vec2(0.004, 0.020)), vec2(0.022, 0.0145), 0.006));
  if (dBelt < 0.0) col = gear * 0.8;
  if (dPouch < 0.0) col = vestC * 0.85;

  float dKnee = min(sdCircle(p, knL + vec2(0.002, 0.004), 0.0262),
                    sdCircle(p, knR + vec2(0.002, 0.004), 0.0262));
  float dElb  = min(sdCircle(p, elL, 0.0230), sdCircle(p, elR, 0.0230));
  if (dKnee < 0.0) col = gear * 1.35;
  if (dElb < 0.0) col = gear * 1.35;

  float dBootTop = min(sdSeg(p, anL + vec2(0.0, 0.040), anL + vec2(0.012, -0.014), 0.0268),
                       sdSeg(p, anR + vec2(0.0, 0.040), anR + vec2(0.012, -0.014), 0.0268));
  if (dBootTop < 0.0) col = gloveC;

  float dHelmet = kind == 0
    ? min(smin(sdCircle(p, head, 0.0455), sdCircle(p, head + vec2(-0.008, 0.004), 0.0475), 0.010),
          sdRotBox(p, head + vec2(0.026, -0.0245), vec2(0.032, 0.0092), -0.06, 0.008))
    : smin(sdCircle(p, head, 0.0455), sdCircle(p, head + vec2(-0.004, 0.002), 0.0465), 0.012);
  if (dHelmet < 0.0) col = headC;

  if (kind == 0) {
    float dVisor = sdRotBox(p, head + vec2(0.016, 0.002), vec2(0.0265, 0.0058), -0.06, 0.005);
    float dLamp = sdCircle(p, head + vec2(0.033, -0.013), 0.0055);
    if (dVisor < 0.0) col = mix(accC, vec3(0.85, 1.0, 1.0), 0.35);
    if (dLamp < 0.0) col = vec3(1.0, 1.0, 0.92);
  } else {
    float dSlot = sdBox(p - head - vec2(0.022, 0.003), vec2(0.0270, 0.0110), 0.007);
    float dEye = min(sdCircle(p, head + vec2(0.032, 0.008), 0.0042),
                     sdCircle(p, head + vec2(0.034, -0.001), 0.0042));
    if (dSlot < 0.0) col = vec3(0.026, 0.022, 0.026);
    if (dEye < 0.0) col = vec3(1.0, 0.86, 0.62);
  }

  // instrument colour, then hands over it
  if (dInstr < 0.0) {
    col = woodC;
    if (kind == 0) {
      if (sdCircle(p, iA + u * 0.012, 0.0115) < 0.0) col = vec3(0.020, 0.024, 0.030);
      if (sdSeg(p, iA + u * 0.006, iB - u * 0.006, 0.0015) < 0.0) col = mix(accC, vec3(1.0), 0.55);
    } else {
      if (sdSeg(p, iA + u * 0.006, iB - u * 0.012, 0.0016) < 0.0) col = mix(accC, vec3(1.0), 0.55);
    }
  }
  if (dBow < 0.0) col = mix(accC, vec3(1.0), 0.30);

  float dHand = min(sdCircle(p, haL, 0.0215), sdCircle(p, haR, 0.0215));
  if (dHand < 0.0) col = gloveC;

  // ————————————————— shading —————————————————
  float vgrad = smoothstep(pelvis.y - 0.30, chest.y + 0.16, p.y);
  col *= 0.45 + 0.95 * vgrad;
  float key = smoothstep(0.30, 0.0, length(p - vec2(0.03, 0.19)));
  col += col * key * 1.35;
  col += accC * 0.020 * smoothstep(-0.06, -0.34, p.y);

  return vec4(col, d);
}

float beamAt(vec2 p, vec2 o, float slant, float spread, float w0, float len) {
  float y = o.y - p.y;
  if (y < 0.0 || y > len) return 0.0;
  float cx = o.x + y * slant;
  float hw = w0 + y * spread;
  float b = smoothstep(hw, hw * 0.18, abs(p.x - cx));
  return b * exp(-y * 0.95) * (1.0 - smoothstep(len * 0.5, len, y));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float t = uTime;
  float c = uChapter;

  float facing  = smoothstep(0.12, 1.10, c);
  float playing = smoothstep(0.70, 1.85, c);
  float energy  = clamp(uEnergy * (0.55 + 0.45 * playing), 0.0, 1.0);

  vec2 bg = uv + uPointer * vec2(0.022, 0.011) * (1.0 + 0.45 * (1.0 - facing));

  // ——— palette ———
  vec3 duelA = vec3(0.16, 0.42, 0.86);
  vec3 duelB = vec3(0.95, 0.34, 0.14);
  vec3 duel  = mix(duelA, duelB, smoothstep(-0.12, 0.12, bg.x));
  vec3 peace = vec3(0.52, 0.62, 0.72);
  vec3 duet  = mix(vec3(0.34, 0.98, 0.86), vec3(1.00, 0.70, 0.40), smoothstep(-0.20, 0.20, bg.x));
  vec3 haloC = mix(duel, peace, smoothstep(0.10, 1.05, c));
  haloC = mix(haloC, duet, smoothstep(1.05, 1.95, c));

  vec3 scene = mix(vec3(0.016, 0.020, 0.038), vec3(0.030, 0.034, 0.062),
                   smoothstep(-0.50, 0.50, bg.y));

  // stage halo behind the pair
  float haloR = length(vec2(bg.x * 0.72, (bg.y - 0.010) * 1.05));
  scene += haloC * exp(-haloR * 2.6) * (0.34 + 0.34 * energy);
  // a low pool of light on the floor
  float pool = exp(-length(vec2(bg.x * 0.62, (bg.y + 0.395) * 2.2)) * 2.2);
  scene += mix(haloC, vec3(1.0), 0.25) * pool * (0.24 + 0.34 * energy);

  // the record: a slow disc behind them, its rim catching the stage light
  vec2 vc = bg - vec2(0.0, 0.115);
  float vd = length(vc);
  float disc = smoothstep(0.315, 0.300, vd);
  float vring = smoothstep(0.006, 0.0, abs(vd - 0.300)) + 0.5 * smoothstep(0.003, 0.0, abs(vd - 0.286));
  float grooves = 0.5 + 0.5 * sin(vd * 420.0 + atan(vc.y, vc.x) * 2.0);
  scene += mix(vec3(0.05, 0.07, 0.11), haloC * 0.35, 0.35) * disc * (0.55 + 0.30 * grooves);
  scene += mix(vec3(1.0), haloC, 0.30) * vring * (0.30 + 0.35 * energy);

  // the floor: a hard line of light where the stage meets the room
  float floorLine = smoothstep(0.004, 0.0, abs(bg.y + 0.402)) * smoothstep(0.62, 0.0, abs(bg.x));
  scene += mix(haloC, vec3(1.0), 0.5) * floorLine * 0.22;

  // ——— volumetric beams ———
  float bL = beamAt(bg + uPointer * 0.014, vec2(-0.46, 0.80), 0.44, 0.22, 0.018, 1.30);
  float bR = beamAt(bg - uPointer * 0.014, vec2( 0.46, 0.80), -0.44, 0.22, 0.018, 1.30);
  float bC = beamAt(bg, vec2(0.0, 0.88), 0.0, 0.15, 0.026, 1.40) * smoothstep(0.35, 1.15, c);
  scene += mix(duelA, vec3(0.90, 0.96, 1.0), facing) * bL * (0.30 + 0.14 * energy);
  scene += mix(duelB, vec3(0.90, 0.96, 1.0), facing) * bR * (0.30 + 0.14 * energy);
  scene += mix(vec3(0.95, 1.0, 0.98), haloC, 0.40) * bC * (0.30 + 0.30 * energy);

  // ——— floor fog ———
  float fog = fbm(vec2(bg.x * 2.4, bg.y * 3.4 - t * 0.06));
  fog *= smoothstep(-0.14, -0.48, bg.y);
  scene += mix(vec3(0.15, 0.20, 0.30), haloC, 0.50) * fog * (0.34 + 0.22 * energy);

  // ——— aurora ribbons: the sky behind the stage ———
  float ribbon = 0.0;
  for (int i = 0; i < 3; i++) {
    float ph = float(i) * 2.1;
    float y = 0.30 - float(i) * 0.085 + 0.035 * sin(bg.x * 2.4 + t * 0.24 + ph);
    float w = 0.030 + 0.012 * sin(bg.x * 3.1 + t * 0.4 + ph);
    ribbon += smoothstep(w, 0.0, abs(bg.y - y)) * (0.5 - 0.12 * float(i));
  }
  scene += mix(duet, vec3(0.55, 0.62, 1.0), 0.45) * ribbon * (0.06 + 0.16 * smoothstep(0.6, 1.9, c));

  // ——— staff lines ———
  float staff = 0.0;
  for (int i = 0; i < 5; i++) {
    float ly = 0.070 - float(i) * 0.047;
    float amp = 0.003 + 0.012 * playing;
    float yy = ly + amp * sin(bg.x * 6.5 + t * (1.1 + float(i) * 0.22));
    staff += smoothstep(0.0016, 0.0, abs(bg.y - yy));
  }
  scene += mix(vec3(1.0), haloC, 0.55) * staff * playing * 0.17;

  // ——— beat ripples ———
  float rings = 0.0;
  for (int i = 0; i < 3; i++) {
    float ph = fract(uBeat - float(i) * 0.34);
    float rad = 0.10 + ph * 0.68;
    float d2 = length(vec2(bg.x * 0.80, (bg.y + 0.34) * 1.45)) - rad;
    rings += smoothstep(0.013, 0.0, abs(d2)) * (1.0 - ph);
  }
  scene += mix(vec3(1.0), haloC, 0.65) * rings * (0.10 + 0.30 * energy);

  // floor shadows under each fighter
  for (int k = 0; k < 2; k++) {
    float cx = k == 0 ? -0.200 : 0.200;
    float sh = exp(-length(vec2((bg.x - cx) * 4.0, (bg.y + 0.408) * 12.0)) * 2.4);
    scene *= 1.0 - 0.6 * sh;
  }

  // the ceasefire seam: one line of light between them
  float seamA = smoothstep(0.55, 1.15, c) * (1.0 - smoothstep(1.75, 2.05, c));
  float seam = exp(-abs(uv.x) * 110.0) * seamA;
  seam *= smoothstep(-0.46, -0.30, uv.y) * (1.0 - smoothstep(0.20, 0.36, uv.y));
  scene += vec3(1.0, 0.96, 0.88) * seam * (0.10 + 0.14 * energy);

  // ——— the two operators ———
  vec2 oA = vec2(-0.200, -0.018);
  vec2 oB = vec2( 0.200, -0.018);
  float turnA = -0.16 * (1.0 - facing);
  float turnB =  0.16 * (1.0 - facing);

  vec3 rimA = mix(mix(duelA, vec3(1.0), 0.55), vec3(0.55, 1.0, 0.94), smoothstep(0.9, 1.9, c));
  vec3 rimB = mix(mix(duelB, vec3(1.0), 0.50), vec3(1.0, 0.86, 0.58), smoothstep(0.9, 1.9, c));
  rimA *= 1.0 + 0.55 * clamp(-uFocus, 0.0, 1.0);
  rimB *= 1.0 + 0.55 * clamp( uFocus, 0.0, 1.0);

  // a coloured bloom behind each, so the silhouette separates from the night
  scene += rimA * exp(-length((uv - oA - vec2(0.0, 0.10)) * vec2(1.7, 1.05)) * 5.2) * 0.20;
  scene += rimB * exp(-length((uv - oB - vec2(0.0, 0.10)) * vec2(1.7, 1.05)) * 5.2) * 0.20;

  for (int k = 0; k < 2; k++) {
    vec2 q = uv - (k == 0 ? oA : oB);
    q.x *= (k == 0 ? 1.0 : -1.0);
    float turn = k == 0 ? turnA : turnB;
    float cs = cos(turn), sn = sin(turn);
    q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
    q /= 1.20;

    vec4 f = figure(q, k, k, playing, t);
    float d = f.w;
    vec3 col = f.xyz;
    vec3 rim = k == 0 ? rimA : rimB;

    float e = max(fwidth(d), 0.00030);
    float a = 1.0 - smoothstep(-e, e, d);
    float band = 1.0 - smoothstep(0.0, e * 4.6, abs(d));
    vec2 nrm = normalize(vec2(dFdx(d), dFdy(d)) + vec2(1e-5, 1e-5));
    float lit = 0.26 + 0.74 * clamp(dot(nrm, normalize(vec2(-0.26, 1.0))), 0.0, 1.0);

    col += rim * band * lit * (1.45 + 0.55 * playing);
    scene = mix(scene, col, a);
    scene += rim * exp(-max(d, 0.0) * 38.0) * (0.30 + 0.28 * energy) * (1.0 - a);
  }

  // ——— dust ———
  vec2 gp = uv * vec2(11.0, 17.0) + vec2(0.0, -t * 0.11);
  vec2 gid = floor(gp);
  vec2 gf = fract(gp) - 0.5;
  float h = hash21(gid);
  float mote = smoothstep(0.10, 0.0, length(gf)) * step(0.88, h);
  mote *= 0.45 + 0.55 * sin(t * 2.4 + h * 40.0);
  scene += mix(vec3(1.0), haloC, 0.55) * mote * (0.40 + 0.60 * playing);

  // ——— event pulse ———
  if (uPulse > 0.001) {
    float pr = (1.0 - uPulse) * 0.85;
    float pd = length(vec2(uv.x * 0.9, (uv.y + 0.16) * 1.4)) - pr;
    scene += uPulseCol * smoothstep(0.05, 0.0, abs(pd)) * uPulse * 0.60;
    scene += uPulseCol * uPulse * 0.06;
  }

  // ——— grade ———
  float vig = smoothstep(0.32, 1.18, length(uv * vec2(0.86, 1.10)));
  scene *= 1.0 - 0.55 * vig;
  scene += (hash21(gl_FragCoord.xy + fract(t) * 37.0) - 0.5) * 0.010;
  scene = max(scene, vec3(0.0));
  scene = scene / (1.0 + scene * 0.20);

  fragColor = vec4(pow(scene, vec3(0.94)), 1.0);
}
`;
