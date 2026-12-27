"use client";

import { RefObject, useMemo, useState, useEffect, useRef, type CSSProperties } from "react";
import { Player, PlayerRef } from "@remotion/player";
import { Maximize, Minimize, Pause, Play, SkipBack, SkipForward, Square } from "lucide-react";
import { Main } from "../graphics/Main";
import { VIDEO_FPS } from "../types/constants";
import { CompositionTheme } from "../types/theme";
import { AudioConfig } from "../graphics/AudioLayers";
import { AudioSelectionPanel } from "./AudioSelectionPanel";
import { CompositionEditorOverlay, sceneId } from "./CompositionEditorOverlay";
import { getWidgetDefinition, supportsSharedTransform } from "../core/widgetRegistry";
import { getTransformKeyframes, resolveTransform, writeTransformKeyframes } from "../scene/animation/transformRuntime";
import { getTimelineScale, timelinePercent } from "./timelineScale";
import styles from "./PreviewPlayer.module.css";

const TRACK_GUTTER = 56;

interface AspectRatio {
  label: string;
  value: number;
}

interface PreviewPlayerProps {
  playerRef: RefObject<PlayerRef | null>;
  selectedAspect: AspectRatio;
  setSelectedAspect: (aspect: AspectRatio) => void;
  aspectRatios: AspectRatio[];
  sceneConfig: any[];
  inputProps: any;
  totalDurationInFrames?: number;
  themeConfig: CompositionTheme;
  onScenesChange?: (updatedScenes: any[]) => void;
  audioConfig?: AudioConfig;
  onAudioConfigChange?: (updatedAudio: AudioConfig) => void;
}

export function PreviewPlayer({
  playerRef,
  selectedAspect,
  setSelectedAspect,
  aspectRatios,
  sceneConfig = [],
  inputProps,
  totalDurationInFrames,
  themeConfig,
  onScenesChange,
  audioConfig,
  onAudioConfigChange,
}: PreviewPlayerProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const timelineScrollRef = useRef<HTMLDivElement>(null);
  const compositionViewportRef = useRef<HTMLDivElement>(null);
  const previewPanelRef = useRef<HTMLDivElement>(null);

  const [currentFrame, setCurrentFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [visibleSeconds, setVisibleSeconds] = useState(10);
  const [timelineScroll, setTimelineScroll] = useState({ left: 0, max: 0 });
  const [mutedAudio, setMutedAudio] = useState({ vo: false, bgm: false });
  const [timelineTotalFrames, setTimelineTotalFrames] = useState<number | null>(null);
  const [draggingSceneIndex, setDraggingSceneIndex] = useState<number | null>(null);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [activeEditorTab, setActiveEditorTab] = useState<"timeline" | "audio" | "background-video">("timeline");
  const [selectedBackgroundVideo, setSelectedBackgroundVideo] = useState<File | null>(null);
  const [backgroundVideoUrl, setBackgroundVideoUrl] = useState<string>("");
  const [backgroundVideoDurationFrames, setBackgroundVideoDurationFrames] = useState(0);

  // Create a browser URL for Remotion Player preview and release it when replaced/unmounted.
  useEffect(() => {
    if (!selectedBackgroundVideo) {
      setBackgroundVideoUrl("");
      setBackgroundVideoDurationFrames(0);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedBackgroundVideo);
    setBackgroundVideoUrl(objectUrl);
    setBackgroundVideoDurationFrames(0);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedBackgroundVideo]);
  const [draggingAudioTrack, setDraggingAudioTrack] = useState<"vo" | "bgm" | null>(null);
  const currentFrameRef = useRef(0);

  const sceneDragRef = useRef<{
    startX: number;
    initialStart: number;
    initialDuration: number;
    pxPerFrame: number;
    dragType: "move" | "resize-start" | "resize-end";
  } | null>(null);

  const audioDragRef = useRef<{
    startX: number;
    initialStart: number;
    duration: number;
    pxPerFrame: number;
  } | null>(null);

  // Fallback state if parent does not manage audioConfig directly
  const [internalAudioConfig, setInternalAudioConfig] = useState<AudioConfig>({
    voUrl: "",
    voVolume: 1.0,
    voStartFrame: 0,
    voDurationFrames: 0,
    bgmUrl: "",
    bgmVolume: 0.3,
    masterVolume: 1,
    autoDucking: true,
  });

  const activeAudioConfig = audioConfig || internalAudioConfig;
  const audioConfigRef = useRef(activeAudioConfig);
  audioConfigRef.current = activeAudioConfig;

  const handleAudioChange = (updated: AudioConfig) => {
    if (onAudioConfigChange) {
      onAudioConfigChange(updated);
    } else {
      setInternalAudioConfig(updated);
    }
  };

  const handleAudioFileSelect = (track: "vo" | "bgm", file: File) => {
    const url = URL.createObjectURL(file);
    handleAudioChange({
      ...activeAudioConfig,
      ...(track === "vo" ? { voUrl: url } : { bgmUrl: url }),
    });
  };

  const compositionDimensions = useMemo(() => {
    const height = 1080;
    return {
      width: Math.round(height * selectedAspect.value),
      height,
    };
  }, [selectedAspect.value]);

  // Calculate total composition duration based on the highest end frame across all independent widgets
  const computedTotalFrames = useMemo(() => {
    let maxFrame = 0;
    sceneConfig.forEach((scene) => {
      const start = scene.startFrame ?? scene.start ?? 0;
      const duration = scene.durationFrames ?? scene.durationInFrames ?? scene.duration ?? 90;
      const end = scene.endFrame ?? scene.end ?? start + duration;
      if (end > maxFrame) maxFrame = end;
    });

    if (totalDurationInFrames && totalDurationInFrames > maxFrame) {
      maxFrame = totalDurationInFrames;
    }
    // Keep the complete background footage in the preview even when the widget
    // tracks are shorter or empty.
    maxFrame = Math.max(maxFrame, backgroundVideoDurationFrames);

    return maxFrame > 0 ? maxFrame : 150;
  }, [sceneConfig, totalDurationInFrames, backgroundVideoDurationFrames]);

  const effectiveTotalFrames = timelineTotalFrames ?? computedTotalFrames;
  const timelineScale = getTimelineScale(effectiveTotalFrames, visibleSeconds, VIDEO_FPS);
  const lastFrame = Math.max(0, effectiveTotalFrames - 1);
  const hasPreview = sceneConfig.length > 0 || Boolean(backgroundVideoUrl);

  useEffect(() => {
    if (selectedSceneId !== null && !sceneConfig.some((scene, index) => sceneId(scene, index) === selectedSceneId)) {
      setSelectedSceneId(null);
    }
  }, [sceneConfig, selectedSceneId]);

  useEffect(() => {
    const scroller = timelineScrollRef.current;
    const track = trackRef.current;
    if (!scroller || !track) return;
    const measure = () => {
      const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      setTimelineScroll((previous) => previous.left === scroller.scrollLeft && previous.max === max
        ? previous : { left: scroller.scrollLeft, max });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    observer.observe(track);
    measure();
    return () => observer.disconnect();
  }, [activeEditorTab, timelineScale.widthRatio]);

  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(document.fullscreenElement === previewPanelRef.current);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  const seekToFrame = (frame: number) => {
    const nextFrame = Math.max(0, Math.min(lastFrame, Math.round(Number.isFinite(frame) ? frame : 0)));
    currentFrameRef.current = nextFrame;
    setCurrentFrame(nextFrame);
    playerRef.current?.seekTo(nextFrame);
    const scroller = timelineScrollRef.current;
    const track = trackRef.current;
    if (scroller && track) {
      const position = TRACK_GUTTER + (track.clientWidth - TRACK_GUTTER) * nextFrame / timelineScale.totalFrames;
      if (position < scroller.scrollLeft + TRACK_GUTTER) scroller.scrollLeft = Math.max(0, position - TRACK_GUTTER);
      else if (position > scroller.scrollLeft + scroller.clientWidth - 12) {
        scroller.scrollLeft = position - scroller.clientWidth + 12;
      }
    }
  };

  const selectTimelineScene = (index: number) => {
    const scene = sceneConfig[index];
    if (!scene) return;
    setSelectedSceneId(sceneId(scene, index));
    const start = Number(scene.startFrame ?? scene.start ?? 0);
    const duration = Number(scene.mainDurationInFrames ?? scene.durationFrames ?? scene.durationInFrames ?? scene.duration ?? 90);
    const frame = currentFrameRef.current;
    if (scene.visible !== false && start <= lastFrame && (frame < start || frame >= start + duration)) {
      playerRef.current?.pause();
      seekToFrame(start);
    }
  };

  const updateTimelineTotalFrames = (frames: number) => {
    const nextTotalFrames = Math.max(1, Math.round(Number.isFinite(frames) ? frames : effectiveTotalFrames));
    setTimelineTotalFrames(nextTotalFrames);
    if (currentFrame >= nextTotalFrames) {
      const nextFrame = nextTotalFrames - 1;
      currentFrameRef.current = nextFrame;
      setCurrentFrame(nextFrame);
      playerRef.current?.seekTo(nextFrame);
    }
  };

  // Check if voiceover audio extends beyond overall visual workspace
  const isAudioOverflowing = useMemo(() => {
    if (!activeAudioConfig.voUrl || !activeAudioConfig.voDurationFrames) return false;
    const voEnd = (activeAudioConfig.voStartFrame || 0) + activeAudioConfig.voDurationFrames;
    return voEnd > effectiveTotalFrames;
  }, [activeAudioConfig, effectiveTotalFrames]);

  // Sync current frame with Remotion Player
  useEffect(() => {
    const onFrameUpdate = (e: CustomEvent<{ frame: number }>) => {
      const frame = e.detail.frame;
      if (currentFrameRef.current === frame) return;
      currentFrameRef.current = frame;
      setCurrentFrame(frame);
    };
    let subscribedPlayer: PlayerRef | null = null;
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const poll = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;
      if (subscribedPlayer !== player) {
        subscribedPlayer?.removeEventListener("frameupdate", onFrameUpdate as any);
        subscribedPlayer?.removeEventListener("play", onPlay as any);
        subscribedPlayer?.removeEventListener("pause", onPause as any);
        player.addEventListener("frameupdate", onFrameUpdate as any);
        player.addEventListener("play", onPlay as any);
        player.addEventListener("pause", onPause as any);
        subscribedPlayer = player;
        setIsPlaying(player.isPlaying());
      }
      const frame = player.getCurrentFrame();
      if (currentFrameRef.current !== frame) {
        currentFrameRef.current = frame;
        setCurrentFrame(frame);
      }
    }, 50);
    return () => {
      subscribedPlayer?.removeEventListener("frameupdate", onFrameUpdate as any);
      subscribedPlayer?.removeEventListener("play", onPlay as any);
      subscribedPlayer?.removeEventListener("pause", onPause as any);
      window.clearInterval(poll);
    };
  }, [playerRef]);

  const formatSeconds = (frames: number) => {
    const sec = frames / VIDEO_FPS;
    return Number.isInteger(sec) ? `${sec}s` : `${sec.toFixed(1)}s`;
  };

  // Independent Widget Mouse Down Handler (Move / Resize Start / Resize End)
  const handleWidgetMouseDown = (
    e: React.MouseEvent,
    index: number,
    dragType: "move" | "resize-start" | "resize-end"
  ) => {
    e.stopPropagation();
    e.preventDefault();
    selectTimelineScene(index);
    if (!trackRef.current) return;

    const rect = trackRef.current.getBoundingClientRect();
    const timelineWidth = Math.max(1, rect.width - TRACK_GUTTER);
    const pxPerFrame = timelineWidth / timelineScale.totalFrames;

    const scene = sceneConfig[index];
    const initialStart = scene.startFrame ?? scene.start ?? 0;
    const initialDuration = scene.durationFrames ?? scene.durationInFrames ?? scene.duration ?? 90;

    sceneDragRef.current = {
      startX: e.clientX,
      initialStart,
      initialDuration,
      pxPerFrame: pxPerFrame > 0 ? pxPerFrame : 1,
      dragType,
    };
    setDraggingSceneIndex(index);
  };

  // Fully Decoupled Drag / Resize Event Listener
  useEffect(() => {
    if (draggingSceneIndex === null || !onScenesChange) return;

    const handleMouseMove = (e: MouseEvent) => {
      const drag = sceneDragRef.current;
      if (!drag || !trackRef.current) return;

      const deltaFrames = Math.round((e.clientX - drag.startX) / drag.pxPerFrame);
      const sceneIndex = draggingSceneIndex;
      const minFrames = 15;

      const updated = sceneConfig.map((s, idx) => {
        if (idx !== sceneIndex) return s;

        let newStart = s.startFrame ?? s.start ?? 0;
        let newDuration = s.durationFrames ?? s.durationInFrames ?? s.duration ?? 90;

        if (drag.dragType === "move") {
          newStart = Math.max(0, drag.initialStart + deltaFrames);
        } else if (drag.dragType === "resize-start") {
          const proposedStart = Math.max(0, drag.initialStart + deltaFrames);
          const maxStart = drag.initialStart + drag.initialDuration - minFrames;
          newStart = Math.min(proposedStart, maxStart);
          newDuration = drag.initialDuration + (drag.initialStart - newStart);
        } else if (drag.dragType === "resize-end") {
          newDuration = Math.max(minFrames, drag.initialDuration + deltaFrames);
        }

        const newEnd = newStart + newDuration;

        return {
          ...s,
          startFrame: newStart,
          start: newStart,
          durationFrames: newDuration,
          durationInFrames: newDuration,
          duration: newDuration,
          endFrame: newEnd,
          end: newEnd,
        };
      });

      onScenesChange(updated);
    };

    const handleMouseUp = () => {
      setDraggingSceneIndex(null);
      sceneDragRef.current = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [draggingSceneIndex, sceneConfig, effectiveTotalFrames, onScenesChange]);

  const handleAudioMouseDown = (e: React.MouseEvent, track: "vo" | "bgm") => {
    e.preventDefault();
    e.stopPropagation();
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const timelineWidth = Math.max(1, rect.width - TRACK_GUTTER);
    const isVoiceover = track === "vo";
    const initialStart = isVoiceover ? activeAudioConfig.voStartFrame ?? 0 : activeAudioConfig.bgmStartFrame ?? 0;
    const duration = isVoiceover
      ? activeAudioConfig.voDurationFrames || effectiveTotalFrames - initialStart
      : activeAudioConfig.bgmDurationFrames || effectiveTotalFrames - initialStart;
    audioDragRef.current = {
      startX: e.clientX,
      initialStart,
      duration: Math.max(1, duration),
      pxPerFrame: timelineWidth / timelineScale.totalFrames,
    };
    setDraggingAudioTrack(track);
  };

  useEffect(() => {
    if (!draggingAudioTrack) return;
    const handleMouseMove = (e: MouseEvent) => {
      const drag = audioDragRef.current;
      if (!drag) return;
      const deltaFrames = Math.round((e.clientX - drag.startX) / drag.pxPerFrame);
      const nextStart = Math.max(0, Math.min(effectiveTotalFrames - 1, drag.initialStart + deltaFrames));
      const nextDuration = Math.min(drag.duration, effectiveTotalFrames - nextStart);
      const currentAudioConfig = audioConfigRef.current;
      handleAudioChange(draggingAudioTrack === "vo"
        ? { ...currentAudioConfig, voStartFrame: nextStart, voDurationFrames: nextDuration }
        : { ...currentAudioConfig, bgmStartFrame: nextStart, bgmDurationFrames: nextDuration });
    };
    const handleMouseUp = () => {
      audioDragRef.current = null;
      setDraggingAudioTrack(null);
    };
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [draggingAudioTrack, effectiveTotalFrames]);

  const selectedIndex = selectedSceneId === null ? -1 : sceneConfig.findIndex((scene, index) => sceneId(scene, index) === selectedSceneId);
  const selectedTransformSceneIndex = selectedIndex < 0 ? null : selectedIndex;
  const selectedTransformScene = selectedTransformSceneIndex === null ? null : sceneConfig[selectedTransformSceneIndex] ?? null;
  const selectedTransformWidget = String(selectedTransformScene?.widget ?? selectedTransformScene?.widgetType ?? "").toUpperCase();
  const selectedDefinition = selectedTransformWidget ? getWidgetDefinition(selectedTransformWidget) : undefined;
  const selectedTransformCapability = selectedDefinition?.animation?.transform;
  const supportsTransformEditor = supportsSharedTransform(selectedTransformWidget);
  const selectedTransformKeyframes = selectedTransformScene
    ? getTransformKeyframes(selectedTransformWidget, selectedTransformScene.props ?? {})
    : [];

  const transformChannels = [
    { id: "position", label: "Position", keys: ["x", "y"], baseKeys: ["x", "y"], step: 1 },
    { id: "scale", label: "Scale", keys: ["scaleX", "scaleY"], baseKeys: ["scaleX", "scaleY"], step: 0.05 },
    { id: "rotation", label: "Rotation", keys: ["rotateDeg"], baseKeys: ["rotateDeg"], step: 1 },
    { id: "opacity", label: "Opacity", keys: ["opacity"], baseKeys: ["opacity"], step: 0.01 },
  ] as const;

  const getSelectedResolvedTransform = () => {
    if (!selectedTransformScene) return { x: 400, y: 400, scaleX: 1, scaleY: 1, rotateDeg: 0, opacity: 1 };
    return resolveTransform(selectedTransformWidget, selectedTransformScene.props ?? {}, currentFrame, compositionDimensions.width, compositionDimensions.height);
  };

  const updateSelectedSceneProps = (nextProps: Record<string, any>) => {
    if (selectedTransformSceneIndex === null || !onScenesChange) return;
    onScenesChange(sceneConfig.map((scene, index) => index === selectedTransformSceneIndex ? { ...scene, props: nextProps } : scene));
  };

  const addTransformKeyframeAt = (frame: number, channelId: string) => {
    if (!selectedTransformScene || selectedTransformSceneIndex === null || !onScenesChange || !selectedTransformCapability) return;
    const start = Number(selectedTransformScene.startFrame ?? selectedTransformScene.start ?? 0);
    const duration = Number(selectedTransformScene.durationFrames ?? selectedTransformScene.durationInFrames ?? selectedTransformScene.duration ?? 90);
    const targetFrame = Math.max(start, Math.min(start + Math.max(1, duration) - 1, Math.round(frame)));
    const resolved = resolveTransform(selectedTransformWidget, selectedTransformScene.props ?? {}, targetFrame, compositionDimensions.width, compositionDimensions.height);
    const channel = transformChannels.find((item) => item.id === channelId);
    if (!channel) return;
    const keyframeValues: Record<string, number> = { frame: targetFrame };
    channel.keys.forEach((key) => { keyframeValues[key] = resolved[key as keyof typeof resolved]; });
    const next = [...selectedTransformKeyframes];
    const existing = next.findIndex((item: any) => Number(item.frame) === targetFrame);
    if (existing >= 0) next[existing] = { ...next[existing], ...keyframeValues };
    else next.push(keyframeValues);
    updateSelectedSceneProps(writeTransformKeyframes(selectedTransformWidget, selectedTransformScene.props ?? {}, next.sort((a: any, b: any) => Number(a.frame) - Number(b.frame))));
  };

  const updateTransformChannelValue = (channelId: string, key: string, value: number) => {
    if (!Number.isFinite(value)) return;
    if (!selectedTransformScene || selectedTransformSceneIndex === null || !onScenesChange || !selectedTransformCapability) return;
    const channel = transformChannels.find((item) => item.id === channelId);
    if (!channel) return;
    const keyframes = [...selectedTransformKeyframes];
    const hasChannelKeyframes = keyframes.some((item: any) => channel.keys.some((channelKey) => item[channelKey] !== undefined));
    if (hasChannelKeyframes) {
      const resolved = resolveTransform(selectedTransformWidget, selectedTransformScene.props ?? {}, currentFrame, compositionDimensions.width, compositionDimensions.height);
      const currentIndex = keyframes.findIndex((item: any) => Number(item.frame) === currentFrame);
      const patch: Record<string, number> = { frame: currentFrame };
      channel.keys.forEach((channelKey) => { patch[channelKey] = channelKey === key ? value : resolved[channelKey as keyof typeof resolved]; });
      if (currentIndex >= 0) keyframes[currentIndex] = { ...keyframes[currentIndex], ...patch };
      else keyframes.push(patch);
      updateSelectedSceneProps(writeTransformKeyframes(selectedTransformWidget, selectedTransformScene.props ?? {}, keyframes.sort((a: any, b: any) => Number(a.frame) - Number(b.frame))));
    } else {
      const baseProps = selectedTransformCapability.baseProps ?? {};
      const propKey = (baseProps as any)[key] ?? key;
      updateSelectedSceneProps({ ...(selectedTransformScene.props ?? {}), [propKey]: value });
    }
  };

  const removeTransformChannelKeyframeAt = (channelId: string, frame: number) => {
    if (!selectedTransformScene || selectedTransformSceneIndex === null || !onScenesChange) return;
    const channel = transformChannels.find((item) => item.id === channelId);
    if (!channel) return;
    const next = selectedTransformKeyframes.map((item: any) => {
      if (Number(item.frame) !== frame) return item;
      const copy = { ...item };
      channel.keys.forEach((key) => delete copy[key]);
      return copy;
    }).filter((item: any) => Object.keys(item).some((key) => key !== "frame"));
    updateSelectedSceneProps(writeTransformKeyframes(selectedTransformWidget, selectedTransformScene.props ?? {}, next));
  };

  const playheadPercent = timelinePercent(currentFrame, timelineScale.totalFrames);
  const tickStep = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600]
    .find((step) => step >= visibleSeconds / 5 && timelineScale.totalFrames / VIDEO_FPS / step <= 1000) ?? 3600;
  const tickCount = Math.min(1000, Math.floor(timelineScale.totalFrames / VIDEO_FPS / tickStep));

  const playerInputProps = useMemo(() => ({
    ...inputProps,
    scenes: sceneConfig,
    sceneConfig,
    backgroundVideoUrl,
    audioConfig: {
      ...activeAudioConfig,
      voUrl: activeAudioConfig.voUrl || inputProps.audioUrl || "",
      voVolume: mutedAudio.vo ? 0 : activeAudioConfig.voVolume,
      bgmVolume: mutedAudio.bgm ? 0 : activeAudioConfig.bgmVolume,
      autoDucking: activeAudioConfig.autoDucking && !mutedAudio.vo,
    },
  }), [inputProps, sceneConfig, activeAudioConfig, backgroundVideoUrl, mutedAudio]);

  return (
    <div className="h-full min-h-0 flex flex-col gap-2">
      <div ref={previewPanelRef} className="flex-[3_1_0%] min-h-0 flex flex-col gap-1 bg-[#1e1e1e] rounded-lg border border-neutral-800 p-2 shadow-2xl shadow-black/60 fullscreen:p-4">
        {/* Header Controls */}
        <div className="flex shrink-0 items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">Live Preview</span>
          <div className="flex gap-1">
            {aspectRatios.map((ratio) => (
              <button
                key={ratio.label}
                onClick={() => setSelectedAspect(ratio)}
                className={`px-2 py-1 text-[10px] font-medium rounded transition-all ${
                  selectedAspect.label === ratio.label ? "bg-emerald-600 text-white" : "bg-neutral-800 text-neutral-400 hover:bg-neutral-700"
                }`}
              >
                {ratio.label}
              </button>
            ))}
          </div>
        </div>

        {/* Viewport / Player */}
        <div className="flex flex-1 min-h-0 items-center justify-center [container-type:size]">
          <div
            className="bg-black rounded-md overflow-hidden border border-neutral-800 relative shrink-0"
            style={{ aspectRatio: selectedAspect.value, width: `min(100cqw, calc(100cqh * ${selectedAspect.value}))` }}
          >
            <div ref={compositionViewportRef} className="absolute inset-0 flex items-center justify-center bg-[#121212]">
              {hasPreview ? (
                <Player
                  ref={playerRef}
                  component={Main}
                  inputProps={playerInputProps}
                  durationInFrames={effectiveTotalFrames}
                  fps={VIDEO_FPS}
                  compositionHeight={compositionDimensions.height}
                  compositionWidth={compositionDimensions.width}
                  style={{ width: "100%", height: "100%", backgroundColor: themeConfig.backgroundColor }}
                  autoPlay
                />
              ) : (
                <div className="flex flex-col items-center justify-center px-6 text-center text-neutral-500">
                  <div className="text-base font-medium text-neutral-300">Animated Video Will Appear Here</div>
                  <p className="mt-2 max-w-xs text-xs leading-relaxed text-neutral-500">
                    Select a tab, prepare your script, then trigger voiceover synthesis to unlock timeline synchronization.
                  </p>
                </div>
              )}
              {sceneConfig.length > 0 && (
                <CompositionEditorOverlay
                  viewportRef={compositionViewportRef}
                  scenes={sceneConfig}
                  compositionWidth={compositionDimensions.width}
                  compositionHeight={compositionDimensions.height}
                  currentFrame={currentFrame}
                  selectedId={selectedSceneId}
                  onSelectScene={setSelectedSceneId}
                  onScenesChange={onScenesChange}
                  onInteractionStart={() => playerRef.current?.pause()}
                />
              )}
            </div>
          </div>
        </div>

        {/* Transport controls are deliberately outside the preview viewport. */}
        <div className="flex h-6 shrink-0 items-center gap-1 rounded-md border border-neutral-800 bg-[#141414] px-2">
          <button
            type="button"
            onClick={() => seekToFrame(0)}
            disabled={!hasPreview}
            aria-label="Go to beginning"
            title="Go to beginning"
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-neutral-300 hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipBack size={12} />
          </button>
          <button
            type="button"
            onClick={() => {
              const player = playerRef.current;
              if (!player) return;
              if (player.isPlaying()) {
                player.pause();
                setIsPlaying(false);
              } else {
                player.play();
                setIsPlaying(true);
              }
            }}
            disabled={!hasPreview}
            aria-label={isPlaying ? "Pause preview" : "Play preview"}
            title={isPlaying ? "Pause" : "Play"}
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-neutral-800 text-white hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          </button>
          <button
            type="button"
            onClick={() => {
              playerRef.current?.pause();
              setIsPlaying(false);
              seekToFrame(0);
            }}
            disabled={!hasPreview}
            aria-label="Stop preview"
            title="Stop and return to beginning"
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-neutral-300 hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Square size={11} />
          </button>
          <button
            type="button"
            onClick={() => {
              playerRef.current?.pause();
              setIsPlaying(false);
              seekToFrame(lastFrame);
            }}
            disabled={!hasPreview}
            aria-label="Go to end"
            title="Go to end"
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-neutral-300 hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipForward size={12} />
          </button>
          <span className="w-12 shrink-0 text-right font-mono text-[10px] text-neutral-300">
            {formatSeconds(currentFrame)}
          </span>
          <input
            type="range"
            min={0}
            max={lastFrame}
            step={1}
            value={Math.min(currentFrame, lastFrame)}
            disabled={!hasPreview}
            onChange={(event) => seekToFrame(Number(event.target.value))}
            aria-label="Preview playhead"
            style={{ "--range-progress": `${lastFrame > 0 ? Math.min(currentFrame, lastFrame) / lastFrame * 100 : 0}%` } as CSSProperties}
            className={`min-w-0 flex-1 ${styles.range} ${styles.playhead}`}
          />
          <span className="w-12 shrink-0 font-mono text-[10px] text-neutral-500">
            {formatSeconds(effectiveTotalFrames)}
          </span>
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement === previewPanelRef.current) {
                void document.exitFullscreen().catch(console.error);
              } else {
                void previewPanelRef.current?.requestFullscreen().catch(console.error);
              }
            }}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-neutral-300 hover:bg-neutral-700"
          >
            {isFullscreen ? <Minimize size={12} /> : <Maximize size={12} />}
          </button>
        </div>
      </div>

      <div className="flex-[2_1_0%] min-h-0 flex flex-col gap-2 bg-[#1e1e1e] rounded-lg border border-neutral-800 p-2 shadow-2xl shadow-black/60">
        <div className="flex shrink-0 border border-neutral-800 p-1 bg-neutral-900 rounded-md">
          <button
            type="button"
            onClick={() => setActiveEditorTab("timeline")}
            className={`h-4 min-w-0 flex-1 truncate rounded-sm text-[10px] font-light leading-4 transition-colors ${activeEditorTab === "timeline" ? "bg-neutral-700 text-white" : "bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"}`}
          >
            Stacked Tracks
          </button>
          <button
            type="button"
            onClick={() => setActiveEditorTab("audio")}
            className={`h-4 min-w-0 flex-1 truncate rounded-sm text-[10px] font-light leading-4 transition-colors ${activeEditorTab === "audio" ? "bg-neutral-700 text-white" : "bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"}`}
          >
            Audio Control Panel
          </button>
          <button
            type="button"
            onClick={() => setActiveEditorTab("background-video")}
            className={`h-4 min-w-0 flex-1 truncate rounded-sm text-[10px] font-light leading-4 transition-colors ${activeEditorTab === "background-video" ? "bg-neutral-700 text-white" : "bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"}`}
          >
            Upload Background Video
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
        {activeEditorTab === "background-video" && (
          <div className="space-y-3 rounded-xl border border-violet-500/30 bg-[#141414] p-4">
            <div>
              <h3 className="text-[11px] font-light text-violet-300">Custom Background Footage</h3>
              <p className="mt-1 text-[10px] leading-relaxed text-neutral-500">Choose a video for the Custom Script or Upload Audio workflows. AI Prompt background footage is generated by AI and is not uploaded here.</p>
            </div>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-700 bg-black/30 px-4 py-6 text-center transition-colors hover:border-violet-400/70">
              <svg className="h-7 w-7 text-violet-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 7a2 2 0 012-2h12a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V7zm5 1.5v7l6-3.5-6-3.5z" /></svg>
              <span className="text-xs font-semibold text-neutral-200">{selectedBackgroundVideo ? "Choose a different video" : "Select background video"}</span>
              <span className="text-[10px] text-neutral-500">MP4, WebM or MOV · Plays beneath all widgets in the preview</span>
              <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*" className="hidden" onChange={(event) => setSelectedBackgroundVideo(event.target.files?.[0] ?? null)} />
            </label>
            {backgroundVideoUrl && (
              <video
                key={backgroundVideoUrl}
                src={backgroundVideoUrl}
                preload="metadata"
                className="hidden"
                onLoadedMetadata={(event) => {
                  const duration = event.currentTarget.duration;
                  if (Number.isFinite(duration) && duration > 0) {
                    setBackgroundVideoDurationFrames(Math.ceil(duration * VIDEO_FPS));
                    setTimelineTotalFrames(null);
                  }
                }}
                onError={() => setBackgroundVideoDurationFrames(0)}
              />
            )}
            {selectedBackgroundVideo && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-black/30 p-3">
                <div className="min-w-0"><p className="truncate text-xs font-medium text-neutral-200">{selectedBackgroundVideo.name}</p><p className="mt-0.5 text-[10px] text-neutral-500">{(selectedBackgroundVideo.size / (1024 * 1024)).toFixed(1)} MB · Local preview only; not uploaded to Supabase</p></div>
                <button type="button" onClick={() => setSelectedBackgroundVideo(null)} className="shrink-0 rounded-md px-2 py-1 text-[10px] text-neutral-400 hover:bg-neutral-800 hover:text-white">Remove</button>
              </div>
            )}
          </div>
        )}

        {activeEditorTab === "audio" && (
          <AudioSelectionPanel
            audioConfig={activeAudioConfig}
            onChange={handleAudioChange}
            onAudioFileSelect={handleAudioFileSelect}
            audioOverflowWarning={isAudioOverflowing}
          />
        )}

        {/* Stacked Multi-Track Concurrent Timeline */}
        {activeEditorTab === "timeline" && (
          <div className="pt-1 border-t border-neutral-800/80 space-y-1 select-none">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10px] font-light text-neutral-400">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Independent Widget Tracks
              </span>
              <div className="flex flex-wrap items-center justify-end gap-1.5 font-normal normal-case">
                <label className="flex items-center gap-1 text-neutral-500">
                  <span>Seconds</span>
                  <input type="number" min="0" step="0.1" value={(currentFrame / VIDEO_FPS).toFixed(1)} onChange={(event) => seekToFrame(Number(event.target.value) * VIDEO_FPS)} aria-label="Elapsed seconds" className="w-16 rounded border border-neutral-700 bg-[#141414] px-1.5 py-0.5 text-right font-mono text-[10px] text-emerald-400 focus:border-emerald-500 focus:outline-none" />
                  <span>/</span>
                  <input type="number" min="0.1" step="0.1" value={(effectiveTotalFrames / VIDEO_FPS).toFixed(1)} onChange={(event) => updateTimelineTotalFrames(Number(event.target.value) * VIDEO_FPS)} aria-label="Total duration seconds" className="w-16 rounded border border-neutral-700 bg-[#141414] px-1.5 py-0.5 text-right font-mono text-[10px] text-neutral-300 focus:border-emerald-500 focus:outline-none" />
                  <span>s</span>
                </label>
                <label className="flex items-center gap-1 text-neutral-500">
                  <span>Frames</span>
                  <input type="number" min="0" step="1" value={currentFrame} onChange={(event) => seekToFrame(Number(event.target.value))} aria-label="Elapsed frames" className="w-16 rounded border border-neutral-700 bg-[#141414] px-1.5 py-0.5 text-right font-mono text-[10px] text-emerald-400 focus:border-emerald-500 focus:outline-none" />
                  <span>/</span>
                  <input type="number" min="1" step="1" value={effectiveTotalFrames} onChange={(event) => updateTimelineTotalFrames(Number(event.target.value))} aria-label="Total frames" className="w-16 rounded border border-neutral-700 bg-[#141414] px-1.5 py-0.5 text-right font-mono text-[10px] text-neutral-300 focus:border-emerald-500 focus:outline-none" />
                </label>
              </div>
            </div>

            <label className="flex h-3 items-center gap-2 text-[10px] font-light leading-3 text-neutral-400">
              <span className="shrink-0">Timeline View</span>
              <span>10s</span>
              <input
                type="range"
                min={10}
                max={300}
                step={1}
                value={visibleSeconds}
                onChange={(event) => setVisibleSeconds(Number(event.target.value))}
                aria-label="Timeline visible duration"
                aria-valuetext={`${visibleSeconds} seconds visible`}
                style={{ "--range-progress": `${(visibleSeconds - 10) / 290 * 100}%` } as CSSProperties}
                className={`min-w-0 flex-1 ${styles.range} ${styles.zoom}`}
              />
              <span>5m</span>
              <span className="w-12 text-right font-mono">{visibleSeconds}s</span>
            </label>
            <div ref={timelineScrollRef} className="overflow-x-auto rounded-xl border border-neutral-800 bg-black/80" tabIndex={0} aria-label="Scrollable timeline tracks" onScroll={(event) => {
              const scroller = event.currentTarget;
              setTimelineScroll({ left: scroller.scrollLeft, max: Math.max(0, scroller.scrollWidth - scroller.clientWidth) });
            }}>
            <div
              ref={trackRef}
              style={{ width: `calc(${timelineScale.widthRatio * 100}% - ${(timelineScale.widthRatio - 1) * TRACK_GUTTER}px)` }}
              className="min-w-full flex flex-col gap-1 relative cursor-default"
            >
              {/* Playhead Line */}
              <div
                style={{ left: `calc(${TRACK_GUTTER * (1 - playheadPercent / 100)}px + ${playheadPercent}%)` }}
                className="pointer-events-none absolute top-0 bottom-0 z-40 flex flex-col items-center"
              >
                <div className="w-2.5 h-2.5 bg-amber-400 border-2 border-neutral-900 rounded-full shadow-[0_0_8px_rgba(251,191,36,0.9)] -mt-0.5" />
                <div className="w-[2px] h-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
              </div>

              {/* Start Boundary Marker (0s) */}
              <div className="absolute left-14 top-0 bottom-0 z-20 flex flex-col items-center pointer-events-none">
                <div className="w-[2px] h-full bg-emerald-500/80" />
              </div>

              <div className="flex h-5">
                <div className="sticky left-0 z-50 w-14 shrink-0 bg-neutral-950" />
                <div className="relative flex-1 border-b border-neutral-800">
                  {Array.from({ length: tickCount + 1 }, (_, index) => {
                    const seconds = index * tickStep;
                    return (
                      <span
                        key={seconds}
                        className={`absolute bottom-0 border-l border-neutral-600 pl-1 text-[9px] leading-4 text-neutral-400 ${seconds * VIDEO_FPS === timelineScale.totalFrames ? "-translate-x-full" : ""}`}
                        style={{ left: `${timelinePercent(seconds * VIDEO_FPS, timelineScale.totalFrames)}%` }}
                      >
                        {seconds}s
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* INDEPENDENT WIDGET TRACKS */}
              <div className="w-full flex flex-col gap-1 relative min-h-[40px]">
                {sceneConfig.length > 0 ? (
                  sceneConfig.map((scene, idx) => {
                    const startFrame = scene.startFrame ?? scene.start ?? 0;
                    const duration = scene.durationFrames ?? scene.durationInFrames ?? scene.duration ?? 90;
                    const endFrame = scene.endFrame ?? scene.end ?? startFrame + duration;

                    const leftPercent = (startFrame / timelineScale.totalFrames) * 100;
                    const widthPercent = (duration / timelineScale.totalFrames) * 100;
                    const widgetName = String(scene.widget || scene.type || `Widget #${idx + 1}`)
                      .toLowerCase().replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
                    const durationSec = formatSeconds(duration);

                    return (
                      <div
                        key={scene.id || idx}
                        className="w-full h-6 bg-neutral-900/60 rounded-md relative flex items-center"
                      >
                        <div className="sticky left-0 z-50 flex h-6 w-14 shrink-0 items-center justify-center gap-2 bg-neutral-950 text-[10px] font-mono text-neutral-300">
                          <span>{idx + 1}</span>
                          <button
                            type="button"
                            disabled={!onScenesChange}
                            aria-label={`${scene.visible === false ? "Show" : "Hide"} track ${idx + 1}: ${widgetName}`}
                            aria-pressed={scene.visible !== false}
                            title={scene.visible === false ? "Show track" : "Hide track"}
                            onClick={() => onScenesChange?.(sceneConfig.map((item, index) => index === idx ? { ...item, visible: item.visible === false } : item))}
                            className={`h-3 w-3 rounded-full border border-emerald-400 disabled:opacity-40 ${scene.visible === false ? "bg-transparent" : "bg-emerald-400"}`}
                          />
                        </div>
                        <div className="relative h-full min-w-0 flex-1 overflow-hidden">
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label={`Select track ${idx + 1}: ${widgetName}`}
                          aria-pressed={selectedTransformSceneIndex === idx}
                          data-vce-timeline-id={sceneId(scene, idx)}
                          style={{
                            left: `${leftPercent}%`,
                            width: `${widthPercent}%`,
                          }}
                          onClick={() => selectTimelineScene(idx)}
                          onMouseDown={(e) => handleWidgetMouseDown(e, idx, "move")}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              selectTimelineScene(idx);
                            }
                          }}
                          className={`group absolute top-0.5 h-[18px] rounded px-1.5 flex items-center justify-between text-[8px] cursor-grab active:cursor-grabbing transition-colors border ${scene.visible === false ? "opacity-40" : ""} ${selectedTransformSceneIndex === idx ? "bg-emerald-950/80 border-emerald-500" : "bg-neutral-800 border-neutral-700 hover:bg-emerald-950/70 hover:border-emerald-500/80"}`}
                        >
                          {/* Left Resize Handle */}
                          <div
                            onMouseDown={(e) => handleWidgetMouseDown(e, idx, "resize-start")}
                            className="absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-emerald-400/80 rounded-l"
                          />

                          <div className="flex items-center gap-1 truncate pointer-events-none">
                            <span className="font-light text-neutral-200 group-hover:text-emerald-300 truncate">
                              {widgetName}
                            </span>
                          </div>

                          <span className="font-mono text-neutral-400 group-hover:text-emerald-400 text-[7.5px] flex-shrink-0 pointer-events-none">
                            f:{startFrame}–{endFrame} ({durationSec})
                          </span>

                          {/* Right Resize Handle */}
                          <div
                            onMouseDown={(e) => handleWidgetMouseDown(e, idx, "resize-end")}
                            className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-emerald-400/80 rounded-r"
                          />
                        </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="w-full h-7 bg-neutral-900/30 border border-dashed border-neutral-800/80 rounded-lg flex items-center justify-center text-[9px] text-neutral-600 font-light">
                    Empty Timeline — Add scenes to populate tracks
                  </div>
                )}
              </div>

              {/* UNIVERSAL TRANSFORM LANES */}
              {selectedTransformScene && supportsTransformEditor && (
                <div className="relative z-10 rounded-lg border border-emerald-900/70 bg-[#101713] p-2 space-y-2" onClick={(event) => event.stopPropagation()}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[9px] font-light text-emerald-300">
                      Transform · {selectedTransformScene.title ?? selectedTransformScene.props?.title ?? selectedTransformWidget.replace(/_/g, " ")}
                    </div>
                    <span className="text-[8px] text-neutral-500">Playhead: frame {currentFrame}</span>
                  </div>
                  {transformChannels.map((channel) => {
                    const resolved = getSelectedResolvedTransform();
                    const channelKeyframes = selectedTransformKeyframes.filter((item: any) => channel.keys.some((key) => item[key] !== undefined));
                    const fieldLabels = channel.id === "position" ? ["X", "Y"] : channel.id === "scale" ? ["X", "Y"] : [""];
                    return (
                      <div key={channel.id} className="grid grid-cols-[58px_minmax(0,1fr)_auto] items-center gap-2 rounded border border-neutral-800/80 bg-black/20 px-2 py-1.5">
                        <span className="text-[9px] font-medium text-neutral-300">{channel.label}</span>
                        <div className="flex min-w-0 items-center gap-1.5">
                          {channel.keys.map((key, keyIndex) => (
                            <label key={key} className="flex min-w-0 items-center gap-1 text-[8px] text-neutral-500">
                              {fieldLabels[keyIndex] && <span>{fieldLabels[keyIndex]}</span>}
                              <input
                                type="number"
                                step={channel.step}
                                min={channel.id === "opacity" ? 0 : undefined}
                                max={channel.id === "opacity" ? 1 : undefined}
                                value={Number(resolved[key as keyof typeof resolved].toFixed(channel.id === "opacity" || channel.id === "scale" ? 2 : 1))}
                                onChange={(event) => updateTransformChannelValue(channel.id, key, Number(event.target.value))}
                                disabled={!onScenesChange}
                                aria-label={`${channel.label} ${fieldLabels[keyIndex] || "value"}`}
                                className="w-[66px] rounded border border-neutral-700 bg-[#111] px-1.5 py-1 text-right font-mono text-[9px] text-neutral-100 outline-none focus:border-emerald-500 disabled:opacity-40"
                              />
                            </label>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => addTransformKeyframeAt(currentFrame, channel.id)}
                          disabled={!onScenesChange}
                          className="rounded border border-emerald-700 bg-emerald-950/70 px-2 py-1 text-[8px] text-emerald-200 hover:bg-emerald-900 disabled:opacity-40"
                          title={`Set ${channel.label.toLowerCase()} keyframe at frame ${currentFrame}`}
                        >
                          ◆ Keyframe
                        </button>
                        <div className="col-span-3 relative ml-[60px] h-5 rounded border border-neutral-800 bg-black/50">
                          <div className="absolute inset-x-0 top-1/2 border-t border-neutral-800" />
                          {channelKeyframes.map((keyframe: any) => (
                            <div key={`${channel.id}-${keyframe.frame}`} className="absolute inset-y-0" style={{ left: `${timelinePercent(Number(keyframe.frame), timelineScale.totalFrames)}%` }}>
                              <button
                                type="button"
                                onClick={() => seekToFrame(Number(keyframe.frame))}
                                onContextMenu={(event) => { event.preventDefault(); removeTransformChannelKeyframeAt(channel.id, Number(keyframe.frame)); }}
                                title={`${channel.label} keyframe at frame ${keyframe.frame}. Right-click to delete.`}
                                className="absolute left-0 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-emerald-100 bg-emerald-500 hover:scale-125"
                              />
                            </div>
                          ))}
                          <div style={{ left: `${playheadPercent}%` }} className="pointer-events-none absolute inset-y-0 z-10 w-px bg-amber-400/80" />
                        </div>
                      </div>
                    );
                  })}
                  <div className="text-[8px] text-neutral-500">Each channel has independent keyframes. Change a value to edit the base transform, or edit its animated value at the current playhead. Right-click a diamond to delete that channel keyframe.</div>
                </div>
              )}

              {/* VOICE OVER TRACK */}
              <div className="w-full h-6 bg-neutral-900/50 rounded relative flex items-center">
                <div className="sticky left-0 z-50 flex h-6 w-14 shrink-0 items-center justify-center gap-2 bg-neutral-950 text-[10px] font-mono text-neutral-300">
                  <span>{sceneConfig.length + 1}</span>
                  <button
                    type="button"
                    aria-label={`${mutedAudio.vo ? "Unmute" : "Mute"} voiceover preview`}
                    aria-pressed={!mutedAudio.vo}
                    title={mutedAudio.vo ? "Unmute voiceover preview" : "Mute voiceover preview"}
                    onClick={() => setMutedAudio((current) => ({ ...current, vo: !current.vo }))}
                    className={`h-3 w-3 rounded-full border border-emerald-400 ${mutedAudio.vo ? "bg-transparent" : "bg-emerald-400"}`}
                  />
                </div>
                <div className="relative h-full min-w-0 flex-1 overflow-hidden">
                {activeAudioConfig.voUrl ? (
                  (() => {
                    const voStart = activeAudioConfig.voStartFrame || 0;
                    const voDur = activeAudioConfig.voDurationFrames || effectiveTotalFrames;
                    const startPercent = (voStart / timelineScale.totalFrames) * 100;
                    const widthPercent = Math.max(0, Math.min(100 - startPercent, (voDur / timelineScale.totalFrames) * 100));

                    return (
                      <div
                        style={{
                          left: `${startPercent}%`,
                          width: `${widthPercent}%`,
                        }}
                        onMouseDown={(e) => handleAudioMouseDown(e, "vo")}
                        className={`absolute top-1.5 h-3 border rounded flex items-center justify-between px-1.5 text-[7.5px] font-mono transition-colors cursor-grab active:cursor-grabbing ${mutedAudio.vo ? "opacity-40" : ""} ${
                          isAudioOverflowing
                            ? "bg-amber-500/20 border-amber-500/80 text-amber-300"
                            : "bg-emerald-500/20 border-emerald-500/60 text-emerald-300"
                        }`}
                      >
                        <span className="truncate">🎙️ Voiceover</span>
                        <span className="flex-shrink-0 opacity-80">{formatSeconds(voDur)}</span>
                      </div>
                    );
                  })()
                ) : (
                  <span className="text-[7.5px] font-mono text-neutral-600 px-1 leading-6">🎙️ Voiceover (No Track Loaded)</span>
                )}
                </div>
              </div>

              {/* BACKGROUND MUSIC TRACK */}
              <div className="w-full h-6 bg-neutral-900/50 rounded relative flex items-center">
                <div className="sticky left-0 z-50 flex h-6 w-14 shrink-0 items-center justify-center gap-2 bg-neutral-950 text-[10px] font-mono text-neutral-300">
                  <span>{sceneConfig.length + 2}</span>
                  <button
                    type="button"
                    aria-label={`${mutedAudio.bgm ? "Unmute" : "Mute"} background music preview`}
                    aria-pressed={!mutedAudio.bgm}
                    title={mutedAudio.bgm ? "Unmute background music preview" : "Mute background music preview"}
                    onClick={() => setMutedAudio((current) => ({ ...current, bgm: !current.bgm }))}
                    className={`h-3 w-3 rounded-full border border-emerald-400 ${mutedAudio.bgm ? "bg-transparent" : "bg-emerald-400"}`}
                  />
                </div>
                <div className="relative h-full min-w-0 flex-1 overflow-hidden">
                {activeAudioConfig.bgmUrl ? (
                  <div
                    onMouseDown={(e) => handleAudioMouseDown(e, "bgm")}
                    style={{
                      left: `${((activeAudioConfig.bgmStartFrame ?? 0) / timelineScale.totalFrames) * 100}%`,
                      width: `${Math.max(0, Math.min(100 - ((activeAudioConfig.bgmStartFrame ?? 0) / timelineScale.totalFrames) * 100, ((activeAudioConfig.bgmDurationFrames || effectiveTotalFrames) / timelineScale.totalFrames) * 100))}%`,
                    }}
                    className={`absolute top-1.5 h-3 bg-cyan-500/20 border border-cyan-500/60 rounded flex items-center justify-between px-1.5 text-[7.5px] font-mono text-cyan-300 cursor-grab active:cursor-grabbing ${mutedAudio.bgm ? "opacity-40" : ""}`}
                  >
                    <span className="truncate">🎵 Background Music</span>
                    <span className="opacity-80">Full Length</span>
                  </div>
                ) : (
                  <span className="text-[7.5px] font-mono text-neutral-600 px-1 leading-6">🎵 Background Music (No Track Loaded)</span>
                )}
                </div>
              </div>
            </div>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, timelineScroll.max)}
              value={Math.min(timelineScroll.left, timelineScroll.max)}
              disabled={timelineScroll.max === 0}
              onChange={(event) => {
                if (timelineScrollRef.current) timelineScrollRef.current.scrollLeft = Number(event.target.value);
              }}
              aria-label="Scroll timeline horizontally"
              className="w-full accent-emerald-500 disabled:opacity-30"
            />
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
