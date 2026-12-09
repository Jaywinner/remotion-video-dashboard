// Remotion's stitchFramesToVideo rejects non-integer frame dimensions, and
// H.264/yuv420p needs them even. Compositions render at 1920x1080 or 1080x1920,
// so these dyadic scales keep both dimensions integer and even.
const FAST_SCALE_CLOUD_LOW_MEM = 0.5;
const FAST_SCALE_DEFAULT = 0.75;

export function resolveRenderScale(quality, isCloudLowMem) {
  if (quality !== 'fast') return 1;
  return isCloudLowMem ? FAST_SCALE_CLOUD_LOW_MEM : FAST_SCALE_DEFAULT;
}
