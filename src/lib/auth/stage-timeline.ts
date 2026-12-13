/**
 * The auth stage's 12-second loop, as pure maths.
 *
 * Each state owns 4s: a 1s morph into the state, then 3s held. Keeping the
 * clock here instead of in the R3F component means the headline and the
 * geometry read the same clock, and the schedule is unit-tested without WebGL.
 */
export const AUTH_STATE_MS = 4_000;
export const AUTH_MORPH_MS = 1_000;

/** The three landing lines, in state order. */
export const AUTH_STATES = ["See it.", "Shape it.", "Own it."] as const;

export type AuthStateIndex = 0 | 1 | 2;

export type StageFrame = {
  /** The state being entered/held. */
  state: AuthStateIndex;
  /** The state the morph starts from (the previous one in the loop). */
  from: AuthStateIndex;
  /** 0..1 progress through the 1s morph; 1 during the hold. */
  morph: number;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** The system's single curve (`components/home/motion.ts`). */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Where the loop is at `elapsedMs`. Negative/non-finite input clamps to the
 * start, so a paused tab or a clock that has not started yet cannot produce a
 * NaN rotation.
 */
export function stageFrameAt(elapsedMs: number): StageFrame {
  const ms = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  const state = (Math.floor(ms / AUTH_STATE_MS) % 3) as AuthStateIndex;
  const from = ((state + 2) % 3) as AuthStateIndex;
  const local = ms % AUTH_STATE_MS;
  return { state, from, morph: clamp01(local / AUTH_MORPH_MS) };
}

/** Solid lime only in "Own it."; the two wireframe states are 0. */
function solidTarget(state: AuthStateIndex): number {
  return state === 2 ? 1 : 0;
}

/** How solid the object is: 0 wireframe, 1 solid, eased across a morph. */
export function stageSolidness({ state, from, morph }: StageFrame): number {
  const t = easeInOutCubic(morph);
  return solidTarget(from) + (solidTarget(state) - solidTarget(from)) * t;
}

/** Yaw amplitude in radians per state. The solid state only sways gently. */
const SWAY_AMPLITUDE: Record<AuthStateIndex, number> = {
  0: 0.95,
  1: 0.55,
  2: 0.16,
};

export function stageSwayAmplitude({ state, from, morph }: StageFrame): number {
  const t = easeInOutCubic(morph);
  return SWAY_AMPLITUDE[from] + (SWAY_AMPLITUDE[state] - SWAY_AMPLITUDE[from]) * t;
}
