import test from 'node:test';
import assert from 'node:assert/strict';
import { getTimelineScale, timelinePercent } from './timelineScale.ts';

test('short compositions still show ten seconds', () => {
  const scale = getTimelineScale(90, 10, 30);
  assert.deepEqual(scale, { visibleFrames: 300, totalFrames: 300, widthRatio: 1 });
  assert.equal(timelinePercent(90, scale.totalFrames), 30);
});

test('long compositions scroll at both zoom limits', () => {
  const close = getTimelineScale(18000, 10, 30);
  const wide = getTimelineScale(18000, 300, 30);
  assert.equal(close.widthRatio, 60);
  assert.equal(wide.widthRatio, 2);
  assert.equal(timelinePercent(9000, close.totalFrames), 50);
});

test('zooming out to five minutes keeps the full visible interval', () => {
  const scale = getTimelineScale(1800, 300, 30);
  assert.deepEqual(scale, { visibleFrames: 9000, totalFrames: 9000, widthRatio: 1 });
  assert.equal(timelinePercent(1800, scale.totalFrames), 20);
});
