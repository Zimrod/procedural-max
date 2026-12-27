'use client';

import React, { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getTransformKeyframes, resolveParentId, resolveTransform, writeTransformKeyframes } from '../scene/animation/transformRuntime';
import { supportsSharedTransform } from '../core/widgetRegistry';
import { resizeGeometry, rotateGeometry, type ResizeGeometry, type ResizeHandle } from './resizeGeometry';
import { hasExternalMutations, retainUnchangedBounds, type SelectionBounds } from './selectionMeasurement';

type Scene = {
  id?: string;
  entityId?: string;
  sceneId?: string;
  widget?: string;
  widgetType?: string;
  props?: Record<string, any>;
  [key: string]: any;
};

type Bounds = SelectionBounds;
type DragState = {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  initialX: number;
  initialY: number;
  sceneId: string;
  frame: number;
  resize?: ResizeGeometry;
  rotation?: {
    centerX: number;
    centerY: number;
    lastPointerAngle: number;
    delta: number;
    initialAngle: number;
    offsetX: number;
    offsetY: number;
    pixelsPerUnitX: number;
    pixelsPerUnitY: number;
  };
};

type Props = {
  viewportRef: RefObject<HTMLDivElement | null>;
  scenes: Scene[];
  compositionWidth: number;
  compositionHeight: number;
  currentFrame: number;
  selectedId: string | null;
  onSelectScene: (id: string | null) => void;
  onScenesChange?: (scenes: Scene[]) => void;
  onInteractionStart?: () => void;
};

export const sceneId = (scene: Scene, index: number) =>
  String(scene.id ?? scene.entityId ?? scene.sceneId ?? `${scene.widget || scene.widgetType || 'asset'}_${index + 1}`);

// Prefer rig-authored bounds. For other widgets, use their first content box or
// the union of an SVG's geometry rather than its usually full-canvas viewport.
function widgetGeometry(widgetNode: HTMLElement) {
  const explicit = widgetNode.querySelector<SVGGraphicsElement | HTMLElement>('[data-vce-bounds]');
  if (explicit) return { element: explicit, rect: explicit.getBoundingClientRect() };

  const rootRect = widgetNode.getBoundingClientRect();
  for (const element of Array.from(widgetNode.querySelectorAll('*'))) {
    if (element instanceof SVGSVGElement) {
      try {
        const box = element.getBBox();
        const matrix = element.getScreenCTM();
        if (matrix && box.width > 0 && box.height > 0) {
          const points = [
            new DOMPoint(box.x, box.y), new DOMPoint(box.x + box.width, box.y),
            new DOMPoint(box.x, box.y + box.height), new DOMPoint(box.x + box.width, box.y + box.height),
          ].map((point) => point.matrixTransform(matrix));
          const left = Math.min(...points.map((point) => point.x));
          const top = Math.min(...points.map((point) => point.y));
          const right = Math.max(...points.map((point) => point.x));
          const bottom = Math.max(...points.map((point) => point.y));
          return { element, rect: DOMRect.fromRect({ x: left, y: top, width: right - left, height: bottom - top }) };
        }
      } catch {
        // Some SVGs have no measurable geometry until their assets load.
      }
      continue;
    }
    if (element instanceof HTMLElement) {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 &&
          (rect.width < rootRect.width - 1 || rect.height < rootRect.height - 1)) {
        return { element, rect };
      }
    }
  }
  return { element: widgetNode, rect: rootRect };
}

function orientedGeometry(element: SVGGraphicsElement | HTMLElement, viewport: HTMLElement, angle: number, rect: DOMRect) {
  try {
    let width: number;
    let height: number;
    let matrix: DOMMatrix | DOMMatrixReadOnly | null;
    if (element instanceof SVGGraphicsElement) {
      const box = element.getBBox();
      width = box.width;
      height = box.height;
      matrix = element.getScreenCTM();
    } else {
      width = element.offsetWidth;
      height = element.offsetHeight;
      matrix = new DOMMatrix();
      for (let node: HTMLElement | null = element; node && node !== viewport; node = node.parentElement) {
        const transform = getComputedStyle(node).transform;
        if (transform && transform !== 'none') matrix = new DOMMatrix(transform).multiply(matrix);
      }
    }
    if (!matrix || !width || !height) return null;
    const sx = Math.hypot(matrix.a, matrix.b);
    const sy = Math.hypot(matrix.c, matrix.d);
    if (!sx || !sy) return null;
    const theta = angle * Math.PI / 180;
    const axis = Math.atan2(matrix.b, matrix.a);
    const alignment = Math.abs(Math.sin(axis - theta));
    const skew = Math.abs(matrix.a * matrix.c + matrix.b * matrix.d) / (sx * sy);
    width *= sx;
    height *= sy;
    const projectedWidth = Math.abs(Math.cos(theta)) * width + Math.abs(Math.sin(theta)) * height;
    const projectedHeight = Math.abs(Math.sin(theta)) * width + Math.abs(Math.cos(theta)) * height;
    if (alignment > 0.01 || skew > 0.01 ||
        Math.abs(projectedWidth - rect.width) > 2 || Math.abs(projectedHeight - rect.height) > 2) return null;
    return { width, height };
  } catch {
    return null;
  }
}

export function CompositionEditorOverlay({
  viewportRef,
  scenes,
  compositionWidth,
  compositionHeight,
  currentFrame,
  selectedId,
  onSelectScene,
  onScenesChange,
  onInteractionStart,
}: Props) {
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<DragState | null>(null);
  const scenesRef = useRef(scenes);
  scenesRef.current = scenes;

  const selectedScene = useMemo(() => {
    if (!selectedId) return null;
    const index = scenes.findIndex((scene, i) => sceneId(scene, i) === selectedId);
    return index < 0 ? null : { scene: scenes[index], index };
  }, [scenes, selectedId]);

  const measureSelection = useCallback(() => {
    const updateBounds = (next: Bounds | null) => {
      setBounds((previous) => retainUnchangedBounds(previous, next));
    };
    const viewport = viewportRef.current;
    if (!viewport || !selectedId) {
      updateBounds(null);
      return;
    }
    const nodes = Array.from(viewport.querySelectorAll<HTMLElement>('[data-vce-widget-id]'));
    const widgetNode = nodes.find((node) => node.dataset.vceWidgetId === selectedId);
    if (!widgetNode) {
      updateBounds(null);
      return;
    }
    const { element: geometry, rect } = widgetGeometry(widgetNode);
    const viewportRect = viewport.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      updateBounds(null);
      return;
    }
    const selection = scenesRef.current.find((scene, index) => sceneId(scene, index) === selectedId);
    const widget = String(selection?.widget || selection?.widgetType || '').toUpperCase();
    if (supportsSharedTransform(widget) && selection) {
      const transform = resolveTransform(widget, selection.props || {}, currentFrame, compositionWidth, compositionHeight);
      const oriented = orientedGeometry(geometry, viewport, transform.rotateDeg, rect);
      if (oriented) {
        const { width, height } = oriented;
        updateBounds({
          left: rect.left - viewportRect.left + (rect.width - width) / 2,
          top: rect.top - viewportRect.top + (rect.height - height) / 2,
          width,
          height,
          angle: transform.rotateDeg,
          canTransform: true,
        });
        return;
      }
      updateBounds({ left: rect.left - viewportRect.left, top: rect.top - viewportRect.top, width: rect.width, height: rect.height, canTransform: false });
      return;
    }
    updateBounds({ left: rect.left - viewportRect.left, top: rect.top - viewportRect.top, width: rect.width, height: rect.height });
  }, [selectedId, viewportRef, currentFrame, compositionWidth, compositionHeight]);

  useEffect(() => {
    measureSelection();
    const viewport = viewportRef.current;
    if (!viewport || !selectedId) return;
    const observer = new ResizeObserver(measureSelection);
    observer.observe(viewport);
    const selectedNode = Array.from(viewport.querySelectorAll<HTMLElement>('[data-vce-widget-id]'))
      .find((node) => node.dataset.vceWidgetId === selectedId);
    if (selectedNode) observer.observe(selectedNode);
    return () => observer.disconnect();
  }, [measureSelection, selectedId, scenes, viewportRef]);

  // Remotion's preview frame changes can alter animated geometry, so refresh the
  // measured bounds whenever the DOM is updated by the player.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !selectedId) return;
    const observer = new MutationObserver((mutations) => {
      // Rendering the selection box must not trigger another measurement of itself.
      if (hasExternalMutations(mutations)) measureSelection();
    });
    observer.observe(viewport, { subtree: true, attributes: true, childList: true });
    return () => observer.disconnect();
  }, [measureSelection, selectedId, viewportRef]);

  const selectAtPointer = useCallback((event: PointerEvent) => {
    if ((event.target as HTMLElement | null)?.closest('[data-vce-overlay-control="true"]')) return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const nodes = Array.from(viewport.querySelectorAll<HTMLElement>('[data-vce-widget-id]'));
    // Last matching node is visually highest in normal DOM paint order.
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const node = nodes[i];
      const { rect } = widgetGeometry(node);
      if (!rect.width || !rect.height) continue;
      if (event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom) {
        const id = node.dataset.vceWidgetId || null;
        onSelectScene(id);
        return;
      }
    }
    onSelectScene(null);
  }, [viewportRef, onSelectScene]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.addEventListener('pointerdown', selectAtPointer);
    return () => viewport.removeEventListener('pointerdown', selectAtPointer);
  }, [selectAtPointer, viewportRef]);

  const startDrag = (event: React.PointerEvent<HTMLElement>, handle?: ResizeHandle | 'rotate') => {
    if (!selectedScene || !onScenesChange || !bounds) return;
    if (event.button !== 0) return;
    const widgetNode = Array.from(viewportRef.current?.querySelectorAll<HTMLElement>('[data-vce-widget-id]') ?? [])
      .find((node) => node.dataset.vceWidgetId === selectedId);
    if (!widgetNode || widgetNode.dataset.vceEditable !== 'true') return;
    event.preventDefault();
    event.stopPropagation();
    const initialX = Number(widgetNode.dataset.vceX);
    const initialY = Number(widgetNode.dataset.vceY);
    if (!Number.isFinite(initialX) || !Number.isFinite(initialY)) return;
    const widget = String(selectedScene.scene.widget || selectedScene.scene.widgetType || '').toUpperCase();
    const viewportRect = viewportRef.current?.getBoundingClientRect();
    const transform = resolveTransform(widget, selectedScene.scene.props || {}, currentFrame, compositionWidth, compositionHeight);
    if (handle && (!supportsSharedTransform(widget) || bounds.canTransform === false || !viewportRect || !transform.scaleX || !transform.scaleY)) return;
    const containment = Math.min(1, compositionWidth < 500 ? compositionWidth / 1400 : 1, compositionHeight < 500 ? compositionHeight / 900 : 1);
    const pixelsPerUnitX = containment * (viewportRect?.width ?? 0) / compositionWidth;
    const pixelsPerUnitY = containment * (viewportRect?.height ?? 0) / compositionHeight;
    const angle = transform.rotateDeg * Math.PI / 180;
    // The wrapper scales around the composition center, not the selection center.
    const offsetX = bounds.left + bounds.width / 2 - (viewportRect?.width ?? 0) / 2 - initialX * pixelsPerUnitX;
    const offsetY = bounds.top + bounds.height / 2 - (viewportRect?.height ?? 0) / 2 - initialY * pixelsPerUnitY;
    dragRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      initialX,
      initialY,
      sceneId: selectedId!,
      frame: currentFrame,
      ...(handle && handle !== 'rotate' && viewportRect ? { resize: {
        handle,
        width: bounds.width,
        height: bounds.height,
        angle,
        initialScaleX: transform.scaleX,
        initialScaleY: transform.scaleY,
        pixelsPerUnitX,
        pixelsPerUnitY,
        centerOffsetX: offsetX * Math.cos(angle) + offsetY * Math.sin(angle),
        centerOffsetY: -offsetX * Math.sin(angle) + offsetY * Math.cos(angle),
      } } : {}),
      ...(handle === 'rotate' && viewportRect ? { rotation: {
        centerX: viewportRect.left + bounds.left + bounds.width / 2,
        centerY: viewportRect.top + bounds.top + bounds.height / 2,
        lastPointerAngle: Math.atan2(
          event.clientY - (viewportRect.top + bounds.top + bounds.height / 2),
          event.clientX - (viewportRect.left + bounds.left + bounds.width / 2),
        ),
        delta: 0,
        initialAngle: transform.rotateDeg,
        offsetX,
        offsetY,
        pixelsPerUnitX,
        pixelsPerUnitY,
      } } : {}),
    };
    onInteractionStart?.();
    const captureTarget = handle ? event.currentTarget.parentElement : event.currentTarget;
    captureTarget?.setPointerCapture(event.pointerId);
    setIsDragging(true);
  };

  const moveDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !onScenesChange) return;
    const viewportRect = viewportRef.current?.getBoundingClientRect();
    if (!viewportRect) return;
    const containment = Math.min(1, compositionWidth < 500 ? compositionWidth / 1400 : 1, compositionHeight < 500 ? compositionHeight / 900 : 1);
    const scaleX = compositionWidth / Math.max(1, viewportRect.width) / containment;
    const scaleY = compositionHeight / Math.max(1, viewportRect.height) / containment;
    let nextX = drag.initialX + (event.clientX - drag.startClientX) * scaleX;
    let nextY = drag.initialY + (event.clientY - drag.startClientY) * scaleY;
    let transformValues: { scaleX?: number; scaleY?: number; rotateDeg?: number } | undefined;
    if (drag.resize) {
      const { x, y, ...scaleValues } = resizeGeometry(drag.resize, event.clientX - drag.startClientX, event.clientY - drag.startClientY, event.shiftKey);
      nextX = drag.initialX + x;
      nextY = drag.initialY + y;
      transformValues = scaleValues;
    } else if (drag.rotation) {
      const rotation = drag.rotation;
      const pointerAngle = Math.atan2(event.clientY - rotation.centerY, event.clientX - rotation.centerX);
      const angleChange = pointerAngle - rotation.lastPointerAngle;
      rotation.delta += Math.atan2(Math.sin(angleChange), Math.cos(angleChange));
      rotation.lastPointerAngle = pointerAngle;
      const { x, y, rotateDeg } = rotateGeometry(
        rotation.initialAngle, rotation.delta, event.shiftKey,
        rotation.offsetX, rotation.offsetY, rotation.pixelsPerUnitX, rotation.pixelsPerUnitY,
      );
      nextX = drag.initialX + x;
      nextY = drag.initialY + y;
      transformValues = { rotateDeg };
    }

    const nextScenes = scenesRef.current.map((scene, index) => {
      if (sceneId(scene, index) !== drag.sceneId) return scene;
      const widget = String(scene.widget || scene.widgetType || '').toUpperCase();
      const props = { ...(scene.props || {}) };
      if (transformValues || supportsSharedTransform(widget)) {
        const keyframes = getTransformKeyframes(widget, props);
        const values = { x: nextX, y: nextY, ...transformValues };
        const animatedValues: Record<string, number> = {};
        for (const [key, value] of Object.entries(values)) {
          if (keyframes.some((item: any) => Number.isFinite(Number(item?.frame)) && item?.[key] != null && Number.isFinite(Number(item[key])))) {
            animatedValues[key] = value;
          } else {
            props[key] = value;
          }
        }
        if (Object.keys(animatedValues).length) {
          const frameIndex = keyframes.findIndex((item: any) => Number(item.frame) === drag.frame);
          if (frameIndex >= 0) keyframes[frameIndex] = { ...keyframes[frameIndex], ...animatedValues };
          else keyframes.push({ frame: drag.frame, ...animatedValues });
          return { ...scene, props: writeTransformKeyframes(widget, props, keyframes.sort((a: any, b: any) => Number(a.frame) - Number(b.frame))) };
        }
        return { ...scene, props };
      }
      const nextXValue = widget === 'FORKLIFT'
        ? ((nextX / compositionWidth + 0.1) / 1.2) * 100
        : nextX;
      const nextYValue = widget === 'FORKLIFT'
        ? ((nextY / compositionHeight + 0.1) / 1.2) * 100
        : nextY;
      const keyframesKey = widget === 'FORKLIFT' ? 'forkliftKeyframes' : 'transformKeyframes';
      const keyframes = Array.isArray(props[keyframesKey]) ? [...props[keyframesKey]] : [];
      const hasTransformAnimation = keyframes.some((item: any) =>
        Number.isFinite(Number(item?.frame)) && (item.x !== undefined || item.y !== undefined || item.positionX !== undefined || item.positionY !== undefined)
      );
      if (hasTransformAnimation) {
        const xKey = widget === 'FORKLIFT' ? 'positionX' : 'x';
        const yKey = widget === 'FORKLIFT' ? 'positionY' : 'y';
        const frameIndex = keyframes.findIndex((item: any) => Number(item.frame) === drag.frame);
        const positionValues = { frame: drag.frame, [xKey]: nextXValue, [yKey]: nextYValue };
        if (frameIndex >= 0) keyframes[frameIndex] = { ...keyframes[frameIndex], ...positionValues };
        else keyframes.push(positionValues);
        props[keyframesKey] = keyframes.sort((a: any, b: any) => Number(a.frame) - Number(b.frame));
      } else if (widget === 'FORKLIFT') {
        props.positionX = nextXValue;
        props.positionY = nextYValue;
      } else {
        props.x = nextXValue;
        props.y = nextYValue;
      }
      return { ...scene, props };
    });
    scenesRef.current = nextScenes;
    onScenesChange(nextScenes);
  };

  const stopDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  if (!selectedId || !bounds) {
    return <div data-vce-overlay-root="true" className="absolute inset-0 z-[60]" style={{ pointerEvents: 'none', background: 'transparent' }} />;
  }

  const editable = Boolean(selectedScene && (() => {
    const widget = String(selectedScene.scene.widget || selectedScene.scene.widgetType || '').toUpperCase();
    const props = selectedScene.scene.props || {};
    // Existing animation is editable at the playhead; only parent-driven
    // transforms are locked because moving a child needs parent-space math.
    return !resolveParentId(widget, props, currentFrame);
  })());
  const canResize = editable && Boolean(onScenesChange) && bounds.canTransform !== false &&
    supportsSharedTransform(String(selectedScene?.scene.widget || selectedScene?.scene.widgetType || '').toUpperCase());
  const handles: { id: ResizeHandle; position: string; cursor: string }[] = [
    { id: 'nw', position: 'left-0 top-0', cursor: 'nwse-resize' },
    { id: 'n', position: 'left-1/2 top-0', cursor: 'ns-resize' },
    { id: 'ne', position: 'left-full top-0', cursor: 'nesw-resize' },
    { id: 'e', position: 'left-full top-1/2', cursor: 'ew-resize' },
    { id: 'se', position: 'left-full top-full', cursor: 'nwse-resize' },
    { id: 's', position: 'left-1/2 top-full', cursor: 'ns-resize' },
    { id: 'sw', position: 'left-0 top-full', cursor: 'nesw-resize' },
    { id: 'w', position: 'left-0 top-1/2', cursor: 'ew-resize' },
  ];
  const rotationHandles = [
    { id: 'nw', position: '-left-5 -top-5' },
    { id: 'ne', position: '-right-5 -top-5' },
    { id: 'se', position: '-right-5 -bottom-5' },
    { id: 'sw', position: '-left-5 -bottom-5' },
  ];

  return (
    <div data-vce-overlay-root="true" className="absolute inset-0 z-[60]" style={{ pointerEvents: 'none', background: 'transparent' }}>
      <div
        data-vce-overlay-control="true"
        data-vce-selected-id={selectedId}
        onPointerDown={(event) => startDrag(event)}
        onPointerMove={moveDrag}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onLostPointerCapture={stopDrag}
        title={editable ? 'Drag to reposition widget' : 'This widget has animated or rig-specific positioning; direct movement is not enabled yet.'}
        className={`absolute border-2 ${isDragging ? 'border-cyan-300' : 'border-cyan-400'} ${editable ? 'cursor-move' : 'cursor-not-allowed'}`}
        style={{ left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height, transform: `rotate(${bounds.angle ?? 0}deg)`, touchAction: 'none', pointerEvents: 'auto', background: 'rgba(34,211,238,0.035)' }}
      >
        <div className="absolute -top-6 left-0 rounded-t bg-cyan-500 px-2 py-0.5 text-[10px] font-semibold text-slate-950">
          {String(selectedScene?.scene.widget || selectedScene?.scene.widgetType || 'Widget')} {editable ? '· Drag to move' : '· Read only'}
        </div>
        {canResize && handles.map((handle) => (
          <span
            key={handle.id}
            data-vce-resize-handle={handle.id}
            title={handle.id.length === 2 ? 'Drag to resize; hold Shift to keep proportions' : 'Drag to resize'}
            className={`absolute ${handle.position} h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-white bg-cyan-500`}
            style={{ cursor: handle.cursor }}
            onPointerDown={(event) => startDrag(event, handle.id)}
          />
        ))}
        {canResize && rotationHandles.map((handle) => (
          <span
            key={handle.id}
            data-vce-rotation-handle={handle.id}
            title="Drag to rotate; hold Shift to snap to 90°"
            className={`absolute ${handle.position} flex h-4 w-4 items-center justify-center rounded-full border border-white bg-cyan-700 text-xs font-bold leading-none text-white`}
            style={{ cursor: 'grab' }}
            onPointerDown={(event) => startDrag(event, 'rotate')}
          >
            ↻
          </span>
        ))}
      </div>
    </div>
  );
}
