/**
 * Material response shared by the studio renderer. Finish already drives
 * roughness (see `roughnessFromFinish`); this adds the metal end of the
 * matte→gloss→metal range without adding a control to the approved sidebar —
 * pushing a finish past 85 makes the part read as a metal, and the shipped
 * "Lid finish: Gloss" option on the bottle is explicitly metallic.
 */

/** Finish value above which a surface starts reflecting like metal. */
export const METAL_FINISH_THRESHOLD = 85;
/** Maximum metalness reached at finish 100. */
export const METAL_MAX = 0.55;
/** Metalness for the bottle lid when its shipped option is "Gloss". */
export const LID_GLOSS_METALNESS = 0.65;

export function metalnessFromFinish(finish: number): number {
  if (!Number.isFinite(finish) || finish <= METAL_FINISH_THRESHOLD) return 0;
  const ratio = Math.min(1, (finish - METAL_FINISH_THRESHOLD) / (100 - METAL_FINISH_THRESHOLD));
  return Math.round(ratio * METAL_MAX * 1000) / 1000;
}

/** `extra` is the value of a shipped select option (e.g. `lid-finish`). */
export function metalnessForPart(
  finish: number,
  partId: string,
  extra: string | boolean | undefined,
): number {
  if (partId === "lid" && extra === "gloss") return LID_GLOSS_METALNESS;
  return metalnessFromFinish(finish);
}
