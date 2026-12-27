import React from 'react';
import {
  AbsoluteFill,
  Sequence,
  Video,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  DEFAULT_COMPOSITION_THEME,
  type CompositionTheme,
} from '../types/theme';

import {
  getWidgetComponent,
} from '../core/widgetComponentRegistry';
import { getWidgetDefinition } from '../core/widgetRegistry';
import { applyParentDelta, getParentMode, resolveParentId, resolveTransform, type ParentMode, type ResolvedTransform } from '../scene/animation/transformRuntime';
import { resolveWidgetRenderProps } from '../scene/animation/widgetRenderProps';

type SceneConfigItem = {
  widget?: string;
  widgetType?: string; // Fallback field support
  startFrame: number;
  start?: number; // Fallback field support
  durationFrames: number;
  mainDurationInFrames?: number;
  visible?: boolean;
  props: Record<string, any>;
};

type Props = {
  scenes: SceneConfigItem[];
  theme?: Partial<CompositionTheme>;
  /** Local object URL or persisted URL for custom background footage. */
  backgroundVideoUrl?: string;
};

const getSafeProps = (widget: string, props: Record<string, any> = {}) => {
  const normalizedWidget = typeof widget === 'string' ? widget.toUpperCase() : '';
  // A scene can briefly contain props from the previously selected widget while
  // the editor is updating. Start with the new widget's defaults so required
  // values are always present, then let explicit scene props win.
  const defaultProps = getWidgetDefinition(normalizedWidget)?.defaultProps ?? {};
  const safeProps = {
    ...defaultProps,
    ...(props && typeof props === 'object' ? props : {}),
  };

  if (normalizedWidget === 'TITLE_CARD' && typeof safeProps.title !== 'string') {
    safeProps.title = 'Untitled scene';
  }

  if (['TEXT', 'TEXT_ANIMATIONS_WORD_HIGHLIGHT'].includes(normalizedWidget) && typeof safeProps.text !== 'string') {
    safeProps.text = 'Add text to this scene';
  }

  if (['TERMINAL_TYPING_TEXT', 'SVG_DRAW_IN_TEXT', 'SEQUENTIAL_ELASTIC_TEXT'].includes(normalizedWidget) && typeof safeProps.textToAnimate !== 'string') {
    safeProps.textToAnimate = 'Add text to this scene';
  }

  if (normalizedWidget === 'BULLET_POINTS' && !Array.isArray(safeProps.items)) {
    safeProps.items = ['Add an item to this list'];
  }

  if (normalizedWidget === 'SLIDING_WORD_MASK' && !Array.isArray(safeProps.wordsToCycle)) {
    safeProps.wordsToCycle = ['Add a word'];
  }

  if (['BAR_CHART', 'LINE_CHART', 'DONUT_CHART', 'PIE_CHART'].includes(normalizedWidget) && !safeProps.data) {
    safeProps.data = { labels: [], values: [] };
  }

  if (normalizedWidget === 'MULTI_LINE_CHART' && !safeProps.data) {
    safeProps.data = { labels: [], series: [] };
  }

  return safeProps;
};

function sceneAssetId(item: any, index: number): string {
  return String(item.id ?? item.entityId ?? item.sceneId ?? `${item.widget || item.widgetType || 'asset'}_${index + 1}`);
}

type WidgetErrorBoundaryProps = {
  widget: string;
  resetKey: string;
  children: React.ReactNode;
};

type WidgetErrorBoundaryState = {
  error: Error | null;
};

/**
 * Keep one broken widget from unmounting the whole composition. This is
 * especially important for data-driven SVG rigs, where an asset can be valid
 * SVG but still be missing a pivot required by a particular animation.
 */
class WidgetErrorBoundary extends React.Component<
  WidgetErrorBoundaryProps,
  WidgetErrorBoundaryState
> {
  state: WidgetErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): WidgetErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[WidgetErrorBoundary] ${this.props.widget}`, error, info);
  }

  componentDidUpdate(previousProps: WidgetErrorBoundaryProps) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: 32,
          backgroundColor: '#1a0505',
          border: '3px dashed #ef4444',
          color: '#fecaca',
          fontFamily: 'monospace',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 24, fontWeight: 700 }}>Widget unavailable</div>
        <div style={{ marginTop: 10, fontSize: 14 }}>{this.props.widget}</div>
        <div style={{ marginTop: 8, maxWidth: 720, fontSize: 11, opacity: 0.8 }}>
          This scene was isolated because its asset or props are invalid. The rest of the composition can continue rendering.
        </div>
      </AbsoluteFill>
    );
  }
}

export const VoiceoverScene: React.FC<Props> = ({
  scenes,
  theme = {},
  backgroundVideoUrl = '',
}) => {
  const { width, height } = useVideoConfig();
  const currentFrame = useCurrentFrame();
  const resolvedTheme = {
    ...DEFAULT_COMPOSITION_THEME,
    ...theme,
  };

  const containmentScale = Math.min(
    1,
    width < 500 ? width / 1400 : 1,
    height < 500 ? height / 900 : 1,
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: resolvedTheme.backgroundColor,
        overflow: 'hidden',
      }}
    >
      {backgroundVideoUrl && (
        <AbsoluteFill style={{ zIndex: 0, overflow: 'hidden' }}>
          <Video
            src={backgroundVideoUrl}
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        </AbsoluteFill>
      )}
      {scenes.map((item, i) => {
        if (item.visible === false) return null;
        // Resolve key supporting both naming conventions & upper-case normalization
        const rawWidgetKey = item.widget || item.widgetType || '';
        const normalizedWidgetKey = rawWidgetKey.toUpperCase();

        const WidgetComponent =
          getWidgetComponent(normalizedWidgetKey) || getWidgetComponent(rawWidgetKey);

        const localProps = getSafeProps(normalizedWidgetKey, item.props);
        const localTransform = resolveTransform(normalizedWidgetKey, localProps, currentFrame, width, height);
        const findWorldTransform = (sceneIndex: number, frame: number, stack: Set<number>): ResolvedTransform => {
          const currentItem = scenes[sceneIndex];
          const currentWidget = String(currentItem?.widget || currentItem?.widgetType || '').toUpperCase();
          const currentProps = getSafeProps(currentWidget, currentItem?.props);
          const currentLocal = resolveTransform(currentWidget, currentProps, frame, width, height);
          if (stack.has(sceneIndex)) return currentLocal;
          const nextStack = new Set(stack);
          nextStack.add(sceneIndex);
          const parentId = resolveParentId(currentWidget, currentProps, frame);
          const parentIndex = scenes.findIndex((candidate, candidateIndex) => candidateIndex !== sceneIndex && sceneAssetId(candidate, candidateIndex) === parentId);
          if (parentIndex < 0) return currentLocal;
          const parentItem = scenes[parentIndex];
          const parentBaseFrame = Number(parentItem.startFrame ?? parentItem.start ?? 0);
          const parentAtBase = findWorldTransform(parentIndex, parentBaseFrame, nextStack);
          const parentNow = findWorldTransform(parentIndex, frame, nextStack);
          const mode: ParentMode = getParentMode(currentWidget, currentProps);
          return applyParentDelta(currentLocal, parentAtBase, parentNow, mode);
        };
        const worldTransform = findWorldTransform(i, currentFrame, new Set());
        const parentDelta = {
          x: worldTransform.x - localTransform.x,
          y: worldTransform.y - localTransform.y,
          scaleX: localTransform.scaleX === 0 ? 1 : worldTransform.scaleX / localTransform.scaleX,
          scaleY: localTransform.scaleY === 0 ? 1 : worldTransform.scaleY / localTransform.scaleY,
          rotateDeg: worldTransform.rotateDeg - localTransform.rotateDeg,
          opacity: localTransform.opacity === 0 ? 1 : worldTransform.opacity / localTransform.opacity,
        };
        const isForklift = normalizedWidgetKey === 'FORKLIFT';
        const isIndustrial = normalizedWidgetKey === 'PALLET' || normalizedWidgetKey === 'OIL_DRUM' || isForklift;
        const forkliftKeyframes = isForklift
          ? [...(localProps.forkliftKeyframes ?? [])].filter((keyframe: any) => Number.isFinite(Number(keyframe?.frame))).sort((a: any, b: any) => Number(a.frame) - Number(b.frame))
          : [];
        const resolveForkliftValue = (key: 'distanceCovered' | 'forkPosition', fallback: number) => {
          if (!forkliftKeyframes.length) return fallback;
          if (forkliftKeyframes.length === 1) return Number(forkliftKeyframes[0][key] ?? fallback);
          const frames = forkliftKeyframes.map((keyframe: any) => Number(keyframe.frame));
          const values = forkliftKeyframes.map((keyframe: any) => Number(keyframe[key] ?? fallback));
          return interpolate(currentFrame, frames, values, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        };
        const renderProps = isIndustrial
          ? {
              ...localProps,
              x: localTransform.x,
              y: localTransform.y,
              ...(isForklift ? {
                positionX: localTransform.x,
                positionY: localTransform.y,
                scale: localTransform.scaleX,
                distanceCovered: resolveForkliftValue('distanceCovered', Number(localProps.distanceCovered ?? 0)),
                forkPosition: Math.round(resolveForkliftValue('forkPosition', Number(localProps.forkPosition ?? 0)) * 10) / 10,
              } : {}),
              scaleX: localTransform.scaleX,
              scaleY: localTransform.scaleY,
              rotateDeg: localTransform.rotateDeg,
              opacity: localTransform.opacity,
            }
          : resolveWidgetRenderProps(normalizedWidgetKey, localProps, currentFrame, localTransform);
        const hasParentDelta = Boolean(resolveParentId(normalizedWidgetKey, localProps, currentFrame));
        const applyTransformInWrapper = getWidgetDefinition(normalizedWidgetKey)?.animation?.transform?.applyMode === 'wrapper';

        return (
          <Sequence
            key={`${normalizedWidgetKey || 'WIDGET'}_${i}`}
            from={item.startFrame}
            durationInFrames={item.mainDurationInFrames ?? item.durationFrames}
          >
            <AbsoluteFill style={{ zIndex: 1, overflow: 'hidden' }}>
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  overflow: 'hidden',
                  transform: `scale(${containmentScale})`,
                  transformOrigin: 'center center',
                }}
              >
                <WidgetErrorBoundary
                  widget={normalizedWidgetKey || 'UNKNOWN_WIDGET'}
                  resetKey={JSON.stringify({ widget: normalizedWidgetKey, props: item.props })}
                >
                  <div
                    data-vce-widget-id={sceneAssetId(item, i)}
                    data-vce-x={worldTransform.x}
                    data-vce-y={worldTransform.y}
                    // Transform keyframes do not make a widget read-only. The
                    // editor overlay writes edits to the active frame when a
                    // transform channel is animated. Parenting remains locked
                    // until the parent-aware manipulation UI is implemented.
                    data-vce-editable={!hasParentDelta ? 'true' : 'false'}
                    style={applyTransformInWrapper ? {
                      width: '100%',
                      height: '100%',
                      transform: `translate(${worldTransform.x}px, ${worldTransform.y}px) rotate(${worldTransform.rotateDeg}deg) scale(${worldTransform.scaleX}, ${worldTransform.scaleY})`,
                      transformOrigin: 'center center',
                      opacity: worldTransform.opacity,
                    } : hasParentDelta ? {
                      width: '100%',
                      height: '100%',
                      transform: `translate(${parentDelta.x}px, ${parentDelta.y}px) rotate(${parentDelta.rotateDeg}deg) scale(${parentDelta.scaleX}, ${parentDelta.scaleY})`,
                      transformOrigin: `${localTransform.x}px ${localTransform.y}px`,
                      opacity: parentDelta.opacity,
                    } : undefined}
                  >
                    <WidgetComponent
                      {...renderProps}
                      timelineStartFrame={item.startFrame}
                    />
                  </div>
                </WidgetErrorBoundary>
              </div>
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
