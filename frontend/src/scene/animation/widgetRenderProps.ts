import { interpolateColors } from 'remotion';
import type { ResolvedTransform } from './transformRuntime';

const DEFAULT_BAR_COLORS = ['#FFB3BA', '#B5EAD7', '#FFDAC1', '#E2F0CB', '#B5E3FF', '#C7CEE6', '#FFC8DD', '#FDE2C4'];

/** Adapt older widget-specific animation data before it reaches a rig. */
export function resolveWidgetRenderProps(widget: string, props: Record<string, any>, frame: number, transform: ResolvedTransform) {
  if (widget !== 'BAR_CHART') return props;
  const colors = Array.isArray(props.barColors) && props.barColors.length ? props.barColors : DEFAULT_BAR_COLORS;
  const frames = (Array.isArray(props.barColorKeyframes) ? props.barColorKeyframes : [])
    .filter((item: any) => Number.isFinite(Number(item?.frame)) && Array.isArray(item.colors) && item.colors.length)
    .sort((a: any, b: any) => Number(a.frame) - Number(b.frame));
  const resolvedColors = frames.length === 0 ? colors : colors.map((fallback: string, index: number) => {
    const values = frames.map((item: any) => item.colors[index] ?? fallback);
    if (frames.length === 1) return values[0];
    const inputRange = frames.map((item: any) => Number(item.frame));
    const clamped = Math.min(inputRange[inputRange.length - 1], Math.max(inputRange[0], frame));
    return interpolateColors(clamped, inputRange, values);
  });
  const legacyLabels = props.legacyChartLabels === true || (Array.isArray(props.barTransformKeyframes) && props.barTransformKeyframes.length > 0);
  return {
    ...props,
    barColors: resolvedColors,
    ...(legacyLabels ? { legacyTextScale: { x: transform.scaleX, y: transform.scaleY } } : {}),
  };
}
