import { interpolate } from 'remotion';
import { getWidgetDefinition } from '../../core/widgetRegistry';

export type ResolvedTransform = {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotateDeg: number;
  opacity: number;
};

export type ParentMode = 'all' | 'position' | 'scale' | 'rotation' | 'opacity';

const numeric = (value: unknown, fallback: number) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const sortedKeyframes = (keyframes: any[]) => [...keyframes]
  .filter((item: any) => Number.isFinite(Number(item?.frame)))
  .sort((a: any, b: any) => Number(a.frame) - Number(b.frame));

const TRANSFORM_CHANNELS = ['x', 'y', 'scaleX', 'scaleY', 'rotateDeg', 'opacity'] as const;

/** Read legacy bar-chart animation without changing saved projects. */
export function getTransformKeyframes(widget: string, props: Record<string, any>): any[] {
  const key = getWidgetDefinition(widget)?.animation?.transform.keyframesKey ?? 'transformKeyframes';
  const current = sortedKeyframes(Array.isArray(props[key]) ? props[key] : []);
  if (widget !== 'BAR_CHART' || !Array.isArray(props.barTransformKeyframes)) return current;

  const legacy = sortedKeyframes(props.barTransformKeyframes);
  const merged = new Map<number, Record<string, any>>();
  for (const frame of current) {
    const time = Number(frame.frame);
    merged.set(time, { ...merged.get(time), ...frame, frame: time });
  }
  for (const channel of TRANSFORM_CHANNELS) {
    if (current.some((frame) => frame[channel] != null && Number.isFinite(Number(frame[channel])))) continue;
    for (const frame of legacy) {
      if (frame[channel] == null || !Number.isFinite(Number(frame[channel]))) continue;
      const time = Number(frame.frame);
      merged.set(time, { ...merged.get(time), frame: time, [channel]: frame[channel] });
    }
  }
  return Array.from(merged.values()).sort((a, b) => a.frame - b.frame);
}

/** Migrate legacy values only when a user actually edits their transform. */
export function writeTransformKeyframes(widget: string, props: Record<string, any>, keyframes: any[]) {
  const key = getWidgetDefinition(widget)?.animation?.transform.keyframesKey ?? 'transformKeyframes';
  const next = { ...props, [key]: keyframes };
  if (widget === 'BAR_CHART' && Array.isArray(next.barTransformKeyframes) && next.barTransformKeyframes.length) {
    next.legacyChartLabels = true;
    delete next.barTransformKeyframes;
  }
  return next;
}

const positionToCanvas = (value: unknown, extent: number, fallback: number) =>
  -extent * 0.1 + extent * 1.2 * (numeric(value, fallback) / 100);

/**
 * Resolves a widget's transform from registry-declared mappings. Legacy fallback
 * mappings are retained for existing saved scenes that predate transform metadata.
 */
export function resolveTransform(
  widget: string,
  props: Record<string, any>,
  absoluteFrame: number,
  canvasWidth: number,
  canvasHeight: number,
): ResolvedTransform {
  const capability = getWidgetDefinition(widget)?.animation?.transform;
  const defaults: ResolvedTransform = capability?.defaults
    ? { x: 400, y: 400, scaleX: 1, scaleY: 1, rotateDeg: 0, opacity: 1, ...capability.defaults }
    : widget === 'BAR_CHART'
      ? { x: 0, y: 0, scaleX: 1, scaleY: 1, rotateDeg: 0, opacity: 1 }
      : { x: 400, y: 400, scaleX: 1, scaleY: 1, rotateDeg: 0, opacity: 1 };

  const baseProps = capability?.baseProps ?? {
    x: widget === 'FORKLIFT' ? 'positionX' : 'x',
    y: widget === 'FORKLIFT' ? 'positionY' : 'y',
    scaleX: widget === 'FORKLIFT' ? 'scale' : 'scaleX',
    scaleY: widget === 'FORKLIFT' ? 'scale' : 'scaleY',
    rotateDeg: 'rotateDeg',
    opacity: 'opacity',
    scale: 'scale',
  };
  const positionMode = capability?.positionMode ?? (widget === 'FORKLIFT' ? 'percent' : 'pixels');
  const readBase = (channel: keyof ResolvedTransform) => {
    const propKey = baseProps[channel];
    const scaleFallback = (channel === 'scaleX' || channel === 'scaleY') && baseProps.scale
      ? numeric(props[baseProps.scale], defaults[channel])
      : defaults[channel];
    const raw = propKey ? props[propKey] : undefined;
    if (channel === 'x' && positionMode === 'percent') return positionToCanvas(raw, canvasWidth, 50);
    if (channel === 'y' && positionMode === 'percent') return positionToCanvas(raw, canvasHeight, 50);
    return numeric(raw, scaleFallback);
  };
  const base: ResolvedTransform = {
    x: readBase('x'),
    y: readBase('y'),
    scaleX: readBase('scaleX'),
    scaleY: readBase('scaleY'),
    rotateDeg: readBase('rotateDeg'),
    opacity: readBase('opacity'),
  };

  const keyframes = getTransformKeyframes(widget, props);
  if (!keyframes.length) return base;

  const keyframeProps = capability?.keyframeProps ?? {
    x: widget === 'FORKLIFT' ? 'positionX' : 'x',
    y: widget === 'FORKLIFT' ? 'positionY' : 'y',
    scaleX: widget === 'FORKLIFT' ? 'scale' : 'scaleX',
    scaleY: widget === 'FORKLIFT' ? 'scale' : 'scaleY',
    rotateDeg: 'rotateDeg',
    opacity: 'opacity',
  };
  // Transform channels are independently keyframed. A keyframe that contains
  // only `rotateDeg`, for example, must not become an implicit base-value key
  // for position, scale, or opacity. Filter each channel to its own authored
  // keyframes before interpolation.
  const resolve = (channel: keyof ResolvedTransform) => {
    const propKey = keyframeProps[channel];
    if (!propKey) return base[channel];
    const channelKeyframes = keyframes.filter((item: any) =>
      item[propKey] !== undefined && item[propKey] !== null && Number.isFinite(Number(item[propKey]))
    );
    if (!channelKeyframes.length) return base[channel];
    const frames = channelKeyframes.map((item: any) => Number(item.frame));
    const values = channelKeyframes.map((item: any) => {
      const raw = item[propKey];
      if (channel === 'x' && positionMode === 'percent') return positionToCanvas(raw, canvasWidth, 50);
      if (channel === 'y' && positionMode === 'percent') return positionToCanvas(raw, canvasHeight, 50);
      return numeric(raw, base[channel]);
    });
    if (frames.length === 1) return values[0];
    return interpolate(absoluteFrame, frames, values, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  };
  return { x: resolve('x'), y: resolve('y'), scaleX: resolve('scaleX'), scaleY: resolve('scaleY'), rotateDeg: resolve('rotateDeg'), opacity: resolve('opacity') };
}

export function resolveParentId(widget: string, props: Record<string, any>, absoluteFrame: number): string {
  const parenting = getWidgetDefinition(widget)?.animation?.parenting;
  const parentIdKey = parenting?.parentIdKey ?? 'parentId';
  const keyframesKey = parenting?.parentKeyframesKey ?? 'parentKeyframes';
  const keyframes = sortedKeyframes(Array.isArray(props[keyframesKey]) ? props[keyframesKey] : []);
  let parentId = typeof props[parentIdKey] === 'string' ? props[parentIdKey] : '';
  for (const keyframe of keyframes) {
    if (absoluteFrame >= Number(keyframe.frame)) parentId = typeof keyframe.parentId === 'string' ? keyframe.parentId : '';
  }
  return parentId;
}

export function getParentMode(widget: string, props: Record<string, any>): ParentMode {
  const modeKey = getWidgetDefinition(widget)?.animation?.parenting?.parentModeKey ?? 'parentMode';
  const requestedMode = props[modeKey];
  return ['all', 'position', 'scale', 'rotation', 'opacity'].includes(requestedMode) ? requestedMode : 'all';
}

export function applyParentDelta(local: ResolvedTransform, parentAtBase: ResolvedTransform, parentNow: ResolvedTransform, mode: ParentMode): ResolvedTransform {
  const angle = ((parentNow.rotateDeg - parentAtBase.rotateDeg) * Math.PI) / 180;
  const ratioX = parentAtBase.scaleX === 0 ? 1 : parentNow.scaleX / parentAtBase.scaleX;
  const ratioY = parentAtBase.scaleY === 0 ? 1 : parentNow.scaleY / parentAtBase.scaleY;
  const relativeX = (local.x - parentAtBase.x) * ratioX;
  const relativeY = (local.y - parentAtBase.y) * ratioY;
  const rotatedX = relativeX * Math.cos(angle) - relativeY * Math.sin(angle);
  const rotatedY = relativeX * Math.sin(angle) + relativeY * Math.cos(angle);
  const usesPosition = mode === 'all' || mode === 'position';
  const usesScale = mode === 'all' || mode === 'scale';
  const usesRotation = mode === 'all' || mode === 'rotation';
  const usesOpacity = mode === 'all' || mode === 'opacity';
  return {
    x: usesPosition ? parentNow.x + rotatedX : local.x,
    y: usesPosition ? parentNow.y + rotatedY : local.y,
    scaleX: usesScale ? local.scaleX * ratioX : local.scaleX,
    scaleY: usesScale ? local.scaleY * ratioY : local.scaleY,
    rotateDeg: usesRotation ? local.rotateDeg + parentNow.rotateDeg - parentAtBase.rotateDeg : local.rotateDeg,
    opacity: usesOpacity ? local.opacity * (parentAtBase.opacity === 0 ? 1 : parentNow.opacity / parentAtBase.opacity) : local.opacity,
  };
}
