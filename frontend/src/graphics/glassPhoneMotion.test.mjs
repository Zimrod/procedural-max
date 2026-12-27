import test from 'node:test';
import assert from 'node:assert/strict';
import { glassPhoneMotion } from './glassPhoneMotion.ts';

const base = {
  frame: 30, fps: 30, durationInFrames: 90, startRotationY: -28, endRotationY: 16,
  tiltX: -6, scale: 1, floatIntensity: 0.06, entranceStyle: 'spring-up',
};

for (const entranceStyle of ['spring-up', 'spin-in', 'fade-tilt']) {
  test(`${entranceStyle} depends only on the supplied frame and props`, () => {
    const input = { ...base, entranceStyle };
    const first = glassPhoneMotion(input);
    glassPhoneMotion({ ...input, frame: 80 });
    assert.deepEqual(glassPhoneMotion(input), first);
    assert.notDeepEqual(glassPhoneMotion({ ...input, frame: 10 }), first);
  });
}

test('screen reveal clamps before and after its entrance', () => {
  assert.equal(glassPhoneMotion({ ...base, frame: 0 }).screenOpacity, 0);
  assert.equal(glassPhoneMotion({ ...base, frame: 60 }).screenOpacity, 1);
  assert.equal(glassPhoneMotion({ ...base, frame: 0, entranceStyle: 'fade-tilt' }).opacity, 0);
});

test('short compositions still produce finite poses', () => {
  const pose = glassPhoneMotion({ ...base, frame: 0, durationInFrames: 1 });
  assert.ok(Object.values(pose).every(Number.isFinite));
});
