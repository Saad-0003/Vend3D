/**
 * Camera fit for the auth stage.
 *
 * The object morphs through three shapes, so the camera is framed against the
 * largest bounding sphere across all of them — a sphere is rotation-invariant,
 * which is what keeps the silhouette (and its breathing room) constant while
 * the wireframe turns. `margin` is the inset per side of the limiting axis:
 * 0.07 leaves 14% of the frame empty around the sphere.
 */
export const STAGE_FOV_DEG = 32;
export const STAGE_FIT_MARGIN = 0.07;

export function stageFitDistance({
  radius,
  fovDeg = STAGE_FOV_DEG,
  aspect,
  margin = STAGE_FIT_MARGIN,
}: {
  radius: number;
  fovDeg?: number;
  aspect: number;
  margin?: number;
}): number {
  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 0.001;
  const safeFov = Math.min(170, Math.max(1, Number.isFinite(fovDeg) ? fovDeg : STAGE_FOV_DEG));
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const safeMargin = Math.min(0.4, Math.max(0, Number.isFinite(margin) ? margin : STAGE_FIT_MARGIN));

  const verticalHalf = (safeFov * Math.PI) / 360;
  const horizontalHalf = Math.atan(Math.tan(verticalHalf) * safeAspect);
  // The narrower axis decides how close the camera may sit.
  const half = Math.min(verticalHalf, horizontalHalf);
  const usableHalf = Math.atan(Math.tan(half) * (1 - 2 * safeMargin));

  return safeRadius / Math.sin(usableHalf);
}
