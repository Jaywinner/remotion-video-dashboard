import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRenderScale } from './renderScale.js';

const COMPOSITIONS = [
  [1920, 1080],
  [1080, 1920],
];

test('every render scale yields integer, even frame dimensions', () => {
  for (const quality of ['fast', 'high']) {
    for (const isCloudLowMem of [true, false]) {
      const scale = resolveRenderScale(quality, isCloudLowMem);
      for (const [width, height] of COMPOSITIONS) {
        const outWidth = width * scale;
        const outHeight = height * scale;
        assert.ok(
          Number.isInteger(outWidth) && Number.isInteger(outHeight),
          `${quality} lowMem=${isCloudLowMem} ${width}x${height} @ ${scale} -> ${outWidth}x${outHeight}`
        );
        assert.equal(outWidth % 2, 0, `width must be even: ${outWidth}`);
        assert.equal(outHeight % 2, 0, `height must be even: ${outHeight}`);
      }
    }
  }
});

test('high quality renders at full size; fast quality downscales', () => {
  assert.equal(resolveRenderScale('high', true), 1);
  assert.equal(resolveRenderScale('high', false), 1);
  assert.ok(resolveRenderScale('fast', true) < 1);
  assert.ok(resolveRenderScale('fast', false) < 1);
});
