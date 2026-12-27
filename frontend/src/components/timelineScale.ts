export function getTimelineScale(durationFrames: number, visibleSeconds: number, fps: number) {
  const visibleFrames = Math.max(1, visibleSeconds * fps);
  const totalFrames = Math.max(visibleFrames, durationFrames);
  return { visibleFrames, totalFrames, widthRatio: totalFrames / visibleFrames };
}

export function timelinePercent(frame: number, totalFrames: number) {
  return Math.max(0, Math.min(100, frame / totalFrames * 100));
}
