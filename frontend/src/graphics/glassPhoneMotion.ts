import { Easing, interpolate, spring } from 'remotion';

export type GlassPhoneEntrance = 'spring-up' | 'spin-in' | 'fade-tilt';

export type GlassPhoneMotionInput = {
  frame: number;
  fps: number;
  durationInFrames: number;
  startRotationY: number;
  endRotationY: number;
  tiltX: number;
  scale: number;
  floatIntensity: number;
  entranceStyle: GlassPhoneEntrance;
};

/** Pure frame-to-pose mapping: seeking and parallel renders produce the same pose. */
export function glassPhoneMotion(input: GlassPhoneMotionInput) {
  const { frame, fps, durationInFrames, startRotationY, endRotationY, tiltX, scale, floatIntensity, entranceStyle } = input;
  const entranceFrames = Math.max(1, Math.min(Math.round(fps * 1.1), Math.max(1, durationInFrames - 1)));
  const turnFrames = Math.max(1, Math.min(Math.round(fps * 2), Math.max(1, durationInFrames - 1)));
  const entrance = spring({ frame, fps, durationInFrames: entranceFrames, config: { damping: 16, stiffness: 100, mass: 0.8 } });
  const turn = interpolate(frame, [0, turnFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const revealStart = Math.round(fps * 0.2);
  const revealEnd = Math.max(revealStart + 1, Math.round(fps * 0.8));
  const screenOpacity = interpolate(frame, [revealStart, revealEnd], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const opacity = entranceStyle === 'fade-tilt'
    ? interpolate(frame, [0, entranceFrames], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
    : 1;
  const bob = Math.sin(frame * Math.PI * 2 / Math.max(1, fps * 3)) * floatIntensity * Math.max(0, entrance);
  const rotationY = (startRotationY + (endRotationY - startRotationY) * turn) * Math.PI / 180 +
    (entranceStyle === 'spin-in' ? (1 - entrance) * -Math.PI * 2 : 0);
  const rotationX = (tiltX + (entranceStyle === 'fade-tilt' ? (1 - entrance) * 18 : 0)) * Math.PI / 180;
  const y = bob + (entranceStyle === 'spring-up' ? (1 - entrance) * -1.1 : 0);
  const resolvedScale = Math.max(0.01, scale) * (entranceStyle === 'spring-up' ? 0.92 + entrance * 0.08 : 1);
  return { rotationX, rotationY, y, scale: resolvedScale, opacity, screenOpacity };
}
