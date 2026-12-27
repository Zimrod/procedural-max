"use client";

import { useState, useRef, useEffect } from "react";
import { getManagedEditorPropKeys, getWidgetDefinition } from "../core/widgetRegistry";
import { RenderAndSaveButtons } from "./RenderAndSaveButtons";
import type { RenderedVideoItem } from "./Navbar";

const isChartWidget = (widget = "") => widget.toUpperCase().includes("CHART");

function ChartDataEditor({
  widget,
  data,
  palette,
  onPaletteChange,
  onChange,
}: {
  widget: string;
  data: any;
  palette?: string[];
  onPaletteChange?: (palette: string[]) => void;
  onChange: (data: any) => void;
}) {
  const DEFAULT_PALETTE = ["#22c55e", "#06b6d4", "#f59e0b", "#f43f5e", "#8b5cf6", "#ec4899"];
  const multiSeries = widget.toUpperCase() === "MULTI_LINE_CHART";
  const labels: string[] = Array.isArray(data?.labels) ? data.labels : [];
  const series = Array.isArray(data?.series) ? data.series : [];
  const seriesRowCount = series.reduce((max: number, item: any) => Math.max(max, Array.isArray(item.values) ? item.values.length : 0), 0);
  const rowCount = Math.max(labels.length, multiSeries ? seriesRowCount : Array.isArray(data?.values) ? data.values.length : 0);
  const chartPalette = Array.from({ length: rowCount }, (_, index) => palette?.[index] ?? DEFAULT_PALETTE[index % DEFAULT_PALETTE.length]);

  const updateRow = (rowIndex: number, label: string, values: number[]) => {
    if (multiSeries) {
      onChange({
        ...data,
        labels: labels.map((item, index) => index === rowIndex ? label : item),
        series: series.map((item: any, index: number) => ({
          ...item,
          values: item.values.map((value: number, valueIndex: number) => valueIndex === rowIndex ? values[index] : value),
        })),
      });
      return;
    }
    onChange({
      ...data,
      labels: labels.map((item, index) => index === rowIndex ? label : item),
      values: (data?.values || []).map((value: number, index: number) => index === rowIndex ? values[0] : value),
    });
  };

  const addRow = () => {
    const nextLabel = `Item ${rowCount + 1}`;
    const nextPalette = [...chartPalette, DEFAULT_PALETTE[chartPalette.length % DEFAULT_PALETTE.length]];
    if (multiSeries) {
      onChange({
        ...data,
        labels: [...labels, nextLabel],
        series: series.map((item: any) => ({ ...item, values: [...(item.values || []), 0] })),
      });
    } else {
      onChange({ ...data, labels: [...labels, nextLabel], values: [...(data?.values || []), 0] });
    }
    onPaletteChange?.(nextPalette);
  };

  const removeRow = (rowIndex: number) => {
    const nextPalette = chartPalette.filter((_, index) => index !== rowIndex);
    if (multiSeries) {
      onChange({
        ...data,
        labels: labels.filter((_, index) => index !== rowIndex),
        series: series.map((item: any) => ({ ...item, values: (item.values || []).filter((_: number, index: number) => index !== rowIndex) })),
      });
    } else {
      onChange({
        ...data,
        labels: labels.filter((_, index) => index !== rowIndex),
        values: (data?.values || []).filter((_: number, index: number) => index !== rowIndex),
      });
    }
    onPaletteChange?.(nextPalette);
  };

  return (
    <div className="rounded-lg border border-neutral-800 bg-[#111111] p-2.5 space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">Chart Data</span>
          <p className="text-[9px] text-neutral-500">Edit chart values without entering an object.</p>
        </div>
        <button type="button" onClick={addRow} className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-500">+ Add Data Row</button>
      </div>
      {multiSeries && series.length > 0 && (
        <div className="flex items-center gap-2 text-[9px] font-bold uppercase text-neutral-500">
          <span className="w-1/3 shrink-0">Label</span>{series.map((item: any, index: number) => <span key={index} className="w-1/4 shrink-0 truncate">{item.name || `Series ${index + 1}`}</span>)}
        </div>
      )}
      {Array.from({ length: rowCount }).map((_, rowIndex) => {
        const rowValues: number[] = multiSeries
          ? series.map((item: any) => Number(item.values?.[rowIndex] ?? 0))
          : [Number(data?.values?.[rowIndex] ?? 0)];
        return (
          <div key={rowIndex} className="flex items-center gap-2">
              <input type="text" value={labels[rowIndex] ?? ""} onChange={(e) => updateRow(rowIndex, e.target.value, rowValues)} placeholder="Label" className="h-[18px] w-1/3 shrink-0 rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-0 text-[11px] leading-4 text-neutral-200" />
              {rowValues.map((value: number, valueIndex: number) => (
                <input key={valueIndex} type="number" value={value} onChange={(e) => updateRow(rowIndex, labels[rowIndex] ?? `Item ${rowIndex + 1}`, rowValues.map((item: number, index: number) => index === valueIndex ? Number(e.target.value) : item))} className="h-[18px] w-1/4 min-w-0 shrink-0 rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-0 text-[11px] leading-4 text-neutral-200" />
              ))}
            <button type="button" onClick={() => removeRow(rowIndex)} aria-label={`Remove data row ${rowIndex + 1}`} title="Remove data row" className="shrink-0 rounded border border-rose-500/40 p-1 text-rose-300 hover:bg-rose-500/10">
              <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 6h18m-11 4v6m4-6v6M5 6l1 14h12l1-14M9 6V4h6v2" />
              </svg>
            </button>
          </div>
        );
      })}
      {rowCount === 0 && <p className="py-2 text-center text-[10px] text-neutral-500">No data rows yet. Add one to begin.</p>}
    </div>
  );
}

function PropInput({ field, value, onChange }: { field: any; value: any; onChange: (value: any) => void }) {
  if (field?.kind === "boolean") return <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="rounded bg-black border-neutral-700 text-emerald-500" />;
  if (field?.kind === "select") return <select value={value ?? field.options?.[0] ?? ""} onChange={(e) => onChange(e.target.value)} className="h-5 w-full px-1.5 py-0 bg-[#1e1e1e] border border-neutral-800 rounded text-xs leading-4 text-neutral-200">{field.options?.map((option: string) => <option key={option} value={option}>{option}</option>)}</select>;
  if (field?.kind === "range") return <div className="flex items-center gap-2"><input type="range" min={field.min} max={field.max} step={field.step} value={value ?? field.defaultValue ?? field.min ?? 0} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-emerald-500" /><span className="w-10 text-right font-mono text-[10px] text-emerald-300">{value ?? field.defaultValue ?? field.min ?? 0}</span></div>;
  return <input type={field?.kind === "number" ? "number" : field?.kind === "color" ? "color" : "text"} value={value ?? ""} onChange={(e) => onChange(field?.kind === "number" ? Number(e.target.value) : e.target.value)} className="h-5 w-full px-1.5 py-0 bg-[#1e1e1e] border border-neutral-800 rounded text-xs leading-4 text-neutral-200 focus:ring-1 focus:ring-emerald-500 focus:outline-none" />;
}

function ColorInput({ value, onChange }: { value: any; onChange: (value: string) => void }) {
  const isPalette = Array.isArray(value);
  const colors = isPalette ? value : [value ?? ""];
  const colorValue = (color: any) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) ? color : "#000000";
  const updateColor = (index: number, nextColor: string) => {
    if (isPalette) {
      onChange(colors.map((color: string, colorIndex: number) => colorIndex === index ? nextColor : color) as any);
    } else {
      onChange(nextColor);
    }
  };

  return (
    <div className={`min-w-0 gap-1.5 ${isPalette ? "flex flex-wrap items-center" : "flex items-center"}`}>
      <div className={`flex min-w-0 flex-wrap gap-0.5 ${isPalette ? "" : "shrink-0"}`}>
        {colors.map((color: string, index: number) => (
          <input
            key={index}
            type="color"
            value={colorValue(color)}
            onChange={(e) => updateColor(index, e.target.value)}
            aria-label={`Open colour palette ${index + 1}`}
            className="h-[19px] w-6 cursor-pointer rounded border border-neutral-700 bg-[#1e1e1e] p-0.5"
          />
        ))}
      </div>
      <input
        type="text"
        value={isPalette ? colors.join(", ") : value ?? ""}
        onChange={(e) => onChange(isPalette ? e.target.value.split(",").map((color) => color.trim()).filter(Boolean) as any : e.target.value)}
        aria-label="Colour value"
        className={`${isPalette ? "basis-full" : "min-w-0 w-full"} h-5 rounded border border-neutral-800 bg-[#1e1e1e] px-2 py-0 text-[11px] leading-4 font-mono text-neutral-200 focus:outline-none focus:ring-1 focus:ring-emerald-500`}
      />
    </div>
  );
}

interface SceneEditorProps {
  localConfig: any[];
  sceneConfig: any[];
  collapsedScenes: Record<number, boolean>;
  isDirty: boolean;
  rawText: string;
  currentJobId: string | null;
  aspectRatio?: number;
  toggleSceneCollapse: (index: number) => void;
  moveSceneUp: (index: number) => void;
  moveSceneDown: (index: number) => void;
  addSceneAfter: (index: number) => void;
  deleteScene: (index: number) => void;
  updateSceneMeta: (index: number, key: string, value: any) => void;
  updateWidgetType: (index: number, newType: string) => void;
  updateWidgetProp: (index: number, propKey: string, value: any) => void;
  handleApplyConfigRefresh: () => void;
  widgetOptions: string[];
  defaultWidgetType: string;
  setDashboardOpen: (open: boolean) => void;
  onRenderComplete?: (render: RenderedVideoItem) => void;
}

export function SceneEditor({
  localConfig, sceneConfig, collapsedScenes, isDirty, rawText, currentJobId,
  aspectRatio,
  toggleSceneCollapse, moveSceneUp, moveSceneDown, addSceneAfter, deleteScene,
  updateSceneMeta, updateWidgetType, updateWidgetProp, handleApplyConfigRefresh,
  widgetOptions, defaultWidgetType, setDashboardOpen, onRenderComplete,
}: SceneEditorProps) {
  const [activePropTab, setActivePropTab] = useState<Record<number, "properties" | "colors" | "animation">>({});
  const [activeLeftTab, setActiveLeftTab] = useState<"dashboard" | "refresh" | "render" | null>(null);

  const renderContainerRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  // Retract buttons when clicking outside the floating toolbar area
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) {
        setActiveLeftTab(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <div className="relative flex-1 h-full w-full overflow-visible bg-[#0d0d0e]">
      {/* Offscreen Render Controller. Its modal must remain mounted and visible. */}
      <div className="absolute left-0 top-0 z-50 h-0 w-0">
        <div ref={renderContainerRef}>
          <RenderAndSaveButtons
            rawText={rawText}
            sceneConfig={sceneConfig}
            projectId={currentJobId || undefined}
            aspectRatio={aspectRatio}
            onRenderComplete={onRenderComplete}
          />
        </div>
      </div>

      {/* Floating Overlay Toolbar */}
      <div ref={toolbarRef} className="absolute left-[-8px] top-1/2 z-20 flex -translate-y-1/2 flex-col items-start gap-2.5 pointer-events-none">

        {/* 1. Dashboard Button */}
        <div className="relative pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              if (activeLeftTab !== "dashboard") {
                setActiveLeftTab("dashboard");
              } else {
                setDashboardOpen(true);
              }
            }}
            title="Open Dashboard"
            className={`flex items-center h-9 transition-all duration-200 ease-out rounded-lg border text-xs font-semibold overflow-hidden shadow-2xl backdrop-blur-md ${
              activeLeftTab === "dashboard"
                ? "w-32 px-2.5 bg-emerald-950/90 border-emerald-500/60 text-emerald-300 shadow-emerald-950/50"
                : "w-9 justify-center bg-[#1a1a1c]/90 hover:bg-neutral-800/90 border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <svg className="w-4 h-4 shrink-0 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            <span className={`ml-2 whitespace-nowrap transition-opacity duration-200 ${activeLeftTab === "dashboard" ? "opacity-100" : "opacity-0 hidden"}`}>
              Dashboard
            </span>
          </button>
        </div>

        {/* 2. Refresh Animation Button */}
        <div className="relative pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              if (activeLeftTab !== "refresh") {
                setActiveLeftTab("refresh");
              } else {
                if (isDirty) handleApplyConfigRefresh();
              }
            }}
            disabled={!isDirty}
            title="Refresh Animation"
            className={`flex items-center h-9 transition-all duration-200 ease-out rounded-lg border text-xs font-semibold overflow-hidden shadow-2xl backdrop-blur-md disabled:opacity-30 disabled:cursor-not-allowed ${
              activeLeftTab === "refresh"
                ? "w-44 px-2.5 bg-sky-950/90 border-sky-500/60 text-sky-300 shadow-sky-950/50"
                : "w-9 justify-center bg-[#1a1a1c]/90 hover:bg-neutral-800/90 border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <svg className="w-4 h-4 shrink-0 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className={`ml-2 whitespace-nowrap transition-opacity duration-200 ${activeLeftTab === "refresh" ? "opacity-100" : "opacity-0 hidden"}`}>
              Refresh Animation
            </span>
          </button>
        </div>

        {/* 3. Render Animation Button */}
        <div className="relative pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              setActiveLeftTab("render");
              renderContainerRef.current?.querySelector("button")?.click();
            }}
            title="Render Animation"
            className={`flex items-center h-9 transition-all duration-200 ease-out rounded-lg border text-xs font-semibold overflow-hidden shadow-2xl backdrop-blur-md ${
              activeLeftTab === "render"
                ? "w-40 px-2.5 bg-violet-950/90 border-violet-500/60 text-violet-300 shadow-violet-950/50"
                : "w-9 justify-center bg-[#1a1a1c]/90 hover:bg-neutral-800/90 border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <svg className="w-4 h-4 shrink-0 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <span className={`ml-2 whitespace-nowrap transition-opacity duration-200 ${activeLeftTab === "render" ? "opacity-100" : "opacity-0 hidden"}`}>
              Render Animation
            </span>
          </button>
        </div>

      </div>

      {/* Main Content Area */}
      <div className="w-full h-full overflow-y-auto p-3 space-y-3">
        {localConfig.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6 text-neutral-500 border border-dashed border-neutral-800 rounded-xl bg-[#141414]/50">
            <span className="text-xs">No scenes yet. Trigger animation or add scenes to populate.</span>
            <button onClick={() => setDashboardOpen(true)} className="mt-3 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition">
              + Open Dashboard
            </button>
          </div>
        ) : (
          localConfig.map((scene, sceneIdx) => {
            const startFrame = scene.startFrame ?? scene.start ?? 0;
            const duration = scene.durationFrames ?? scene.durationInFrames ?? scene.duration ?? 90;
            const endFrame = scene.endFrame ?? scene.end ?? startFrame + duration;

            return (
              <div key={sceneIdx} className="p-3.5 bg-[#141414] border border-white/40 rounded-xl space-y-3">
                <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
                  <div className="flex items-center gap-2">
                    <button onClick={() => toggleSceneCollapse(sceneIdx)} className="w-5 h-5 text-neutral-400 hover:text-white">
                      <span className={`inline-block transition-transform ${collapsedScenes[sceneIdx] ? "-rotate-90" : "rotate-0"}`}>⌄</span>
                    </button>
                    <span className="text-xs font-bold text-neutral-200">
                      Scene #{sceneIdx + 1}
                      {collapsedScenes[sceneIdx] && <span className="ml-2 text-neutral-400 font-normal">· {scene.widget}</span>}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => moveSceneUp(sceneIdx)} disabled={sceneIdx === 0} className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-xs disabled:opacity-30">↑</button>
                    <button onClick={() => moveSceneDown(sceneIdx)} disabled={sceneIdx === localConfig.length - 1} className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-xs disabled:opacity-30">↓</button>
                    <button onClick={() => addSceneAfter(sceneIdx)} className="px-2 py-1 rounded bg-emerald-600 text-white text-xs">+</button>
                    <button onClick={() => deleteScene(sceneIdx)} className="px-2 py-1 rounded bg-rose-600 text-white text-xs">×</button>
                  </div>
                </div>

                <div className={`overflow-hidden transition-all duration-300 ${collapsedScenes[sceneIdx] ? "max-h-0 opacity-0" : "max-h-[1500px] opacity-100"}`}>
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-neutral-400 mb-1">Start Frame</label>
                        <input
                          type="number"
                          value={startFrame}
                          onChange={(e) => {
                            const newStart = Math.max(0, Number(e.target.value));
                            updateSceneMeta(sceneIdx, "startFrame", newStart);
                            updateSceneMeta(sceneIdx, "start", newStart);
                            updateSceneMeta(sceneIdx, "endFrame", newStart + duration);
                            updateSceneMeta(sceneIdx, "end", newStart + duration);
                          }}
                          className="h-[20px] w-full rounded border border-neutral-800 bg-black px-2 py-0 text-[10px] leading-[13px] font-medium text-neutral-200 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-neutral-400 mb-1">Duration (Frames)</label>
                        <input
                          type="number"
                          value={duration}
                          onChange={(e) => {
                            const newDur = Math.max(1, Number(e.target.value));
                            updateSceneMeta(sceneIdx, "durationFrames", newDur);
                            updateSceneMeta(sceneIdx, "durationInFrames", newDur);
                            updateSceneMeta(sceneIdx, "duration", newDur);
                            updateSceneMeta(sceneIdx, "endFrame", startFrame + newDur);
                            updateSceneMeta(sceneIdx, "end", startFrame + newDur);
                          }}
                          className="h-[20px] w-full rounded border border-neutral-800 bg-black px-2 py-0 text-[10px] leading-[13px] font-medium text-neutral-200 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-neutral-400 mb-1">End Frame</label>
                        <input
                          type="number"
                          value={endFrame}
                          onChange={(e) => {
                            const newEnd = Number(e.target.value);
                            const newDur = Math.max(15, newEnd - startFrame);
                            updateSceneMeta(sceneIdx, "endFrame", newEnd);
                            updateSceneMeta(sceneIdx, "end", newEnd);
                            updateSceneMeta(sceneIdx, "durationFrames", newDur);
                            updateSceneMeta(sceneIdx, "durationInFrames", newDur);
                            updateSceneMeta(sceneIdx, "duration", newDur);
                          }}
                          className="h-[20px] w-full rounded border border-neutral-800 bg-black px-2 py-0 text-[10px] leading-[13px] font-medium text-neutral-200 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-neutral-400 uppercase mb-1">Widget Class</label>
                      <select
                        value={scene.widget || defaultWidgetType}
                        onChange={(e) => updateWidgetType(sceneIdx, e.target.value)}
                        className="h-[23px] w-full px-2 py-0 bg-black border border-neutral-800 rounded-lg text-xs leading-4 font-medium text-neutral-200"
                      >
                        {widgetOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                    </div>
                  </div>

                  {scene.props && (
                    <div className="pt-2 border-t border-neutral-800 space-y-3 bg-black/50 p-2.5 rounded-lg mt-3 border">
                      <span className="block text-[9px] font-bold uppercase tracking-wider text-emerald-400">Widget Props</span>
                      {(() => {
                        const registryEntry = getWidgetDefinition(scene.widget);
                        const schemaFields = registryEntry?.editorFields ?? [];
                        const schemaFieldMap = new Map(schemaFields.map((item) => [item.key, item]));
                        const orderedKeys = [...schemaFields.map((item) => item.key), ...Object.keys(scene.props).filter((key) => !schemaFieldMap.has(key))];

                        const isContentProp = (key: string, field?: any) => {
                          if (field?.type === "textarea") return true;
                          const contentRegex = /^(text|label|title|subtitle|description|caption|content|heading|message|body|prompt)$/i;
                          return contentRegex.test(key) || contentRegex.test(field?.label || "");
                        };

                        const contentKeys = orderedKeys.filter((key) => isContentProp(key, schemaFieldMap.get(key)));
                        const isColorProp = (key: string, field?: any) => field?.kind === "color" || (field?.kind === "array" && /colors?$/i.test(key));
                        const colorKeys = orderedKeys.filter((key) => isColorProp(key, schemaFieldMap.get(key)));
                        const managedKeys = getManagedEditorPropKeys(registryEntry);
                        const compactKeys = orderedKeys.filter((key) => !["data", ...managedKeys].includes(key) && !isContentProp(key, schemaFieldMap.get(key)) && !colorKeys.includes(key));
                        const activeTab = activePropTab[sceneIdx] === "colors" ? "colors" : "properties";
                        const chartPaletteKey = scene.widget === "BAR_CHART"
                          ? "barColors"
                          : scene.widget === "LINE_CHART"
                            ? "pointColors"
                            : scene.widget === "PIE_CHART" || scene.widget === "DONUT_CHART"
                              ? "pieColors"
                              : undefined;

                        return (
                          <div className="space-y-3">
                            {contentKeys.length > 0 && (
                              <div className="space-y-2">
                                {contentKeys.map((propKey) => {
                                  const schemaField = schemaFieldMap.get(propKey);
                                  const rawValue = scene.props[propKey];
                                  return (
                                    <div key={propKey}>
                                      <label className="block text-[10px] font-medium text-neutral-400 mb-0.5">
                                        {schemaField?.label ?? propKey}
                                      </label>
                                      <input
                                        type="text"
                                        value={rawValue ?? ""}
                                        onChange={(e) => updateWidgetProp(sceneIdx, propKey, e.target.value)}
                                        className="h-5 w-full px-1.5 py-0 bg-[#1e1e1e] border border-neutral-800 rounded text-xs leading-4 text-neutral-200 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {isChartWidget(scene.widget) && schemaFieldMap.has("data") && (
                              <ChartDataEditor
                                widget={scene.widget}
                                data={scene.props.data ?? registryEntry?.defaultProps?.data}
                                onChange={(data) => updateWidgetProp(sceneIdx, "data", data)}
                                palette={chartPaletteKey ? scene.props[chartPaletteKey] : undefined}
                                onPaletteChange={chartPaletteKey ? (palette) => updateWidgetProp(sceneIdx, chartPaletteKey, palette) : undefined}
                              />
                            )}

                            {(compactKeys.length > 0 || colorKeys.length > 0) && (
                              <>
                                <div className="flex items-center gap-1 border-b border-neutral-800">
                                  {compactKeys.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setActivePropTab((tabs) => ({ ...tabs, [sceneIdx]: "properties" }))}
                                      className={`border-b-2 px-2 py-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${activeTab === "properties" ? "border-emerald-400 text-emerald-300" : "border-transparent text-neutral-500 hover:text-neutral-300"}`}
                                    >
                                      Properties
                                    </button>
                                  )}
                                  {colorKeys.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setActivePropTab((tabs) => ({ ...tabs, [sceneIdx]: "colors" }))}
                                      className={`border-b-2 px-2 py-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${activeTab === "colors" ? "border-emerald-400 text-emerald-300" : "border-transparent text-neutral-500 hover:text-neutral-300"}`}
                                    >
                                      Colors <span className="text-neutral-500">({colorKeys.length})</span>
                                    </button>
                                  )}
                                </div>

                                {activeTab === "colors" && colorKeys.length > 0 && (
                                  <div className="grid grid-cols-2 gap-2">
                                    {colorKeys.map((propKey) => {
                                      const schemaField = schemaFieldMap.get(propKey);
                                      const isPalette = schemaField?.kind === "array";
                                      return (
                                        <div key={propKey} className={`min-w-0 ${isPalette ? "col-span-2" : ""}`}>
                                          <label className="mb-0.5 block truncate text-[10px] font-medium text-neutral-400" title={schemaField?.label ?? propKey}>
                                            {schemaField?.label ?? propKey}
                                          </label>
                                          <ColorInput
                                            value={scene.props[propKey]}
                                            onChange={(value) => updateWidgetProp(sceneIdx, propKey, value)}
                                          />
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}


                                {activeTab === "properties" && compactKeys.length > 0 && (
                                  <div className="grid grid-cols-3 gap-2">
                                    {compactKeys.map((propKey) => {
                                      const schemaField = schemaFieldMap.get(propKey);
                                      const rawValue = scene.props[propKey];
                                      const routeCountryKey = scene.widget === "COUNTRY_ROUTE" && (propKey === "fromCountry" || propKey === "toCountry");
                                      const otherRouteCountry = propKey === "fromCountry" ? scene.props.toCountry : scene.props.fromCountry;
                                      const inputField = routeCountryKey && schemaField?.kind === "select"
                                        ? { ...schemaField, options: schemaField.options?.filter((option: string) => option !== otherRouteCountry || option === rawValue) }
                                        : schemaField;
                                      return (
                                        <div key={propKey}>
                                          <label className="block text-[10px] font-medium text-neutral-400 mb-0.5 truncate" title={schemaField?.label ?? propKey}>
                                            {schemaField?.label ?? propKey}
                                          </label>
                                          <PropInput
                                            field={inputField}
                                            value={rawValue}
                                            onChange={(value) => {
                                              if (routeCountryKey && value === otherRouteCountry) return;
                                              updateWidgetProp(sceneIdx, propKey, value);
                                            }}
                                          />
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
