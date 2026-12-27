import { interpolate, interpolateColors } from 'remotion';
import { WIDGET_TAXONOMY } from '../../core/taxonomy/widgetTaxonomy';

type Transform = { x: number; y: number; scaleX: number; scaleY: number; rotateDeg: number; opacity: number };
const channels = ['x', 'y', 'scaleX', 'scaleY', 'rotateDeg', 'opacity'] as const;
const colors = ['#FFB3BA', '#B5EAD7', '#FFDAC1', '#E2F0CB', '#B5E3FF', '#C7CEE6', '#FFC8DD', '#FDE2C4'];
const numeric = (value: unknown, fallback: number) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export function supportsSharedTransform(widget: string) {
  return Object.hasOwn(WIDGET_TAXONOMY.TEXT_TYPOGRAPHY.types, widget) ||
    Object.hasOwn(WIDGET_TAXONOMY.DATA_REPORTING.types, widget);
}

export function resolveSharedTransform(widget: string, props: Record<string, any>, frame: number): Transform {
  const defaults: Transform = { x: 0, y: 0, scaleX: 1, scaleY: 1, rotateDeg: 0, opacity: 1 };
  const current = (Array.isArray(props.transformKeyframes) ? props.transformKeyframes : [])
    .filter((item: any) => Number.isFinite(Number(item?.frame)))
    .sort((a: any, b: any) => Number(a.frame) - Number(b.frame));
  const legacy = widget === 'BAR_CHART' && Array.isArray(props.barTransformKeyframes)
    ? props.barTransformKeyframes.filter((item: any) => Number.isFinite(Number(item?.frame)))
      .sort((a: any, b: any) => Number(a.frame) - Number(b.frame))
    : [];
  const resolve = (channel: keyof Transform) => {
    const base = numeric(props[channel], defaults[channel]);
    const channelFrames = (items: any[]) => items.filter((item: any) =>
      item[channel] != null && Number.isFinite(Number(item[channel])));
    const authored = channelFrames(current);
    const frames = authored.length ? authored : channelFrames(legacy);
    if (!frames.length) return base;
    if (frames.length === 1) return Number(frames[0][channel]);
    return interpolate(frame, frames.map((item: any) => Number(item.frame)), frames.map((item: any) => Number(item[channel])),
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  };
  return Object.fromEntries(channels.map((channel) => [channel, resolve(channel)])) as Transform;
}

export function resolveWidgetRenderProps(widget: string, props: Record<string, any>, frame: number, transform: Transform) {
  if (widget !== 'BAR_CHART') return props;
  const baseColors = Array.isArray(props.barColors) && props.barColors.length ? props.barColors : colors;
  const frames = (Array.isArray(props.barColorKeyframes) ? props.barColorKeyframes : [])
    .filter((item: any) => Number.isFinite(Number(item?.frame)) && Array.isArray(item.colors) && item.colors.length)
    .sort((a: any, b: any) => Number(a.frame) - Number(b.frame));
  const barColors = frames.length === 0 ? baseColors : baseColors.map((fallback: string, index: number) => {
    const values = frames.map((item: any) => item.colors[index] ?? fallback);
    if (frames.length === 1) return values[0];
    const inputRange = frames.map((item: any) => Number(item.frame));
    return interpolateColors(Math.min(inputRange[inputRange.length - 1], Math.max(inputRange[0], frame)), inputRange, values);
  });
  const legacyLabels = props.legacyChartLabels === true || (Array.isArray(props.barTransformKeyframes) && props.barTransformKeyframes.length > 0);
  return { ...props, barColors, ...(legacyLabels ? { legacyTextScale: { x: transform.scaleX, y: transform.scaleY } } : {}) };
}
