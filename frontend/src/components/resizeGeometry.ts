export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export type ResizeGeometry = {
  handle: ResizeHandle;
  width: number;
  height: number;
  angle: number;
  initialScaleX: number;
  initialScaleY: number;
  pixelsPerUnitX: number;
  pixelsPerUnitY: number;
  centerOffsetX: number;
  centerOffsetY: number;
};

// Screen-space selection center movement is corrected for the wrapper's
// composition-centered transform origin before converting back to canvas units.
export function resizeGeometry(geometry: ResizeGeometry, dx: number, dy: number, proportional = false) {
  const { handle, width, height, angle, initialScaleX, initialScaleY, pixelsPerUnitX, pixelsPerUnitY, centerOffsetX, centerOffsetY } = geometry;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const horizontal = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0;
  const vertical = handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0;
  const localX = dx * cos + dy * sin;
  const localY = -dx * sin + dy * cos;
  let newWidth = horizontal ? Math.max(width * 0.01 / Math.abs(initialScaleX), width + horizontal * localX) : width;
  let newHeight = vertical ? Math.max(height * 0.01 / Math.abs(initialScaleY), height + vertical * localY) : height;
  if (proportional && horizontal && vertical) {
    // Project the drag onto the corner diagonal to preserve the original aspect ratio.
    const ratio = Math.max(
      0.01 / Math.abs(initialScaleX),
      0.01 / Math.abs(initialScaleY),
      1 + (horizontal * localX * width + vertical * localY * height) / (width * width + height * height),
    );
    newWidth = width * ratio;
    newHeight = height * ratio;
  }
  const centerX = horizontal * (newWidth - width) / 2 - centerOffsetX * (newWidth / width - 1);
  const centerY = vertical * (newHeight - height) / 2 - centerOffsetY * (newHeight / height - 1);
  return {
    x: (centerX * cos - centerY * sin) / pixelsPerUnitX,
    y: (centerX * sin + centerY * cos) / pixelsPerUnitY,
    ...(horizontal ? { scaleX: initialScaleX * newWidth / width } : {}),
    ...(vertical ? { scaleY: initialScaleY * newHeight / height } : {}),
  };
}

export function rotateGeometry(
  initialAngle: number,
  deltaRadians: number,
  snap: boolean,
  offsetX: number,
  offsetY: number,
  pixelsPerUnitX: number,
  pixelsPerUnitY: number,
) {
  const angle = initialAngle + deltaRadians * 180 / Math.PI;
  const rotateDeg = snap ? Math.round(angle / 90) * 90 : angle;
  const delta = (rotateDeg - initialAngle) * Math.PI / 180;
  const cos = Math.cos(delta);
  const sin = Math.sin(delta);
  return {
    rotateDeg,
    x: (offsetX - (offsetX * cos - offsetY * sin)) / pixelsPerUnitX,
    y: (offsetY - (offsetX * sin + offsetY * cos)) / pixelsPerUnitY,
  };
}
