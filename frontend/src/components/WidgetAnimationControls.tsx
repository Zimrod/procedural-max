"use client";

import type { WidgetKeyframeCapability, WidgetParentingCapability } from "../core/widgetRegistry";
import { VIDEO_FPS } from "../types/constants";

type Keyframe = Record<string, any> & { frame: number };
type ParentKeyframe = { frame: number; parentId: string };
type ParentOption = { id: string; label: string };

export function ColorInput({ value, onChange }: { value: unknown; onChange: (value: string | string[]) => void }) {
  const isPalette = Array.isArray(value);
  const colors = isPalette ? value : [value ?? ""];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {colors.map((color, index) => (
        <input
          key={`${String(color)}-${index}`}
          type="color"
          value={typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) ? color : "#000000"}
          onChange={(event) => onChange(isPalette ? colors.map((item, itemIndex) => itemIndex === index ? event.target.value : item) : event.target.value)}
          className="h-6 w-6 cursor-pointer rounded border border-neutral-700 bg-transparent p-0.5"
        />
      ))}
      <input
        type="text"
        value={isPalette ? colors.join(", ") : String(value ?? "")}
        onChange={(event) => onChange(isPalette ? event.target.value.split(",").map((color) => color.trim()).filter(Boolean) : event.target.value)}
        aria-label="Colour value"
        className={`${isPalette ? "basis-full" : "min-w-0 w-full"} rounded border border-neutral-800 bg-[#1e1e1e] px-2 py-1.5 text-[11px] font-mono text-neutral-200 focus:outline-none focus:ring-1 focus:ring-emerald-500`}
      />
    </div>
  );
}

export function WidgetKeyframeControls({
  capabilities,
  props,
  activeTab,
  startFrame,
  onChange,
}: {
  capabilities: WidgetKeyframeCapability[];
  props: Record<string, any>;
  activeTab: "properties" | "colors";
  startFrame: number;
  onChange: (key: string, keyframes: Keyframe[]) => void;
}) {
  return capabilities
    .filter((capability) => capability.tab === activeTab)
    .map((capability) => (
      <KeyframeEditor
        key={capability.key}
        capability={capability}
        keyframes={Array.isArray(props[capability.key]) ? props[capability.key] : []}
        props={props}
        startFrame={startFrame}
        onChange={(keyframes) => onChange(capability.key, keyframes)}
      />
    ));
}

function KeyframeEditor({
  capability,
  keyframes,
  props,
  startFrame,
  onChange,
}: {
  capability: WidgetKeyframeCapability;
  keyframes: Keyframe[];
  props: Record<string, any>;
  startFrame: number;
  onChange: (keyframes: Keyframe[]) => void;
}) {
  const addKeyframe = () => {
    const last = keyframes[keyframes.length - 1];
    const frame = last ? Math.max(startFrame, Number(last.frame) + 30) : startFrame;
    const defaults = Object.fromEntries(capability.fields.map((field) => [field.key, field.sourceKey ? props[field.sourceKey] : field.defaultValue]));
    onChange([...keyframes, last ? { ...last, frame } : { frame, ...defaults }].sort((a, b) => Number(a.frame) - Number(b.frame)));
  };

  const update = (index: number, key: string, value: unknown) => {
    const next = keyframes.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item);
    onChange(key === "frame" ? [...next].sort((a, b) => Number(a.frame) - Number(b.frame)) : next);
  };

  return (
    <div className="col-span-3 space-y-2 rounded-lg border border-violet-500/20 bg-violet-950/10 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-violet-300">{capability.label}</span>
          {capability.description && <span className="text-[9px] text-neutral-500">{capability.description}</span>}
        </div>
        <button type="button" onClick={addKeyframe} className="rounded bg-violet-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-violet-500">+ Add Keyframe</button>
      </div>
      {keyframes.map((keyframe, index) => (
        <div key={index} className="space-y-2 rounded border border-neutral-800 bg-[#111111] p-2">
          <div className="grid grid-cols-3 gap-1.5">
            <NumericKeyframeField label="Frame" value={keyframe.frame} min={0} step={1} onChange={(value) => update(index, "frame", value)} />
            {capability.showSeconds && <NumericKeyframeField label="Seconds" value={Number(keyframe.frame) / VIDEO_FPS} min={0} step={0.01} onChange={(value) => update(index, "frame", Math.max(0, Math.round(value * VIDEO_FPS)))} />}
            {capability.fields.filter((field) => field.kind !== "palette").map((field) => (
              <NumericKeyframeField
                key={field.key}
                label={field.label}
                value={Number(keyframe[field.key] ?? field.defaultValue ?? 0)}
                min={field.min}
                max={field.max}
                step={field.step ?? 0.1}
                range={field.kind === "range"}
                onChange={(value) => update(index, field.key, value)}
              />
            ))}
          </div>
          {capability.fields.filter((field) => field.kind === "palette").map((field) => (
            <div key={field.key}>
              <label className="mb-0.5 block text-[9px] font-medium text-neutral-400">{field.label}</label>
              <ColorInput value={keyframe[field.key] ?? props[field.sourceKey ?? ""]} onChange={(value) => update(index, field.key, value)} />
            </div>
          ))}
          <button type="button" onClick={() => onChange(keyframes.filter((_, itemIndex) => itemIndex !== index))} className="rounded border border-rose-500/40 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/10">Remove</button>
        </div>
      ))}
      {keyframes.length === 0 && <p className="text-[10px] text-neutral-500">Add a keyframe to animate this widget.</p>}
    </div>
  );
}

function NumericKeyframeField({ label, value, min, max, step, range, onChange }: { label: string; value: number; min?: number; max?: number; step: number; range?: boolean; onChange: (value: number) => void }) {
  const clamp = (nextValue: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, nextValue));
  return (
    <label className="min-w-0 text-[9px] font-medium text-neutral-400">
      {label}
      {range ? (
        <div className="mt-1 flex items-center gap-2"><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(clamp(Number(event.target.value)))} className="h-1 min-w-0 flex-1 accent-violet-500" /><input type="number" min={min} max={max} step={step} value={value} onChange={(event) => onChange(clamp(Number(event.target.value)))} className="w-14 rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-1 text-[11px] text-neutral-200" /></div>
      ) : <input type="number" min={min} max={max} step={step} value={value} onChange={(event) => onChange(clamp(Number(event.target.value)))} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-1 text-[11px] text-neutral-200" />}
    </label>
  );
}

export function WidgetParentingControls({ capability, props, startFrame, options, onChange }: { capability?: WidgetParentingCapability; props: Record<string, any>; startFrame: number; options: ParentOption[]; onChange: (key: string, value: unknown) => void }) {
  if (!capability) return null;
  const keyframes: ParentKeyframe[] = Array.isArray(props[capability.parentKeyframesKey]) ? props[capability.parentKeyframesKey] : [];
  const updateKeyframes = (next: ParentKeyframe[]) => onChange(capability.parentKeyframesKey, next);
  const addKeyframe = () => {
    const last = keyframes[keyframes.length - 1];
    const frame = last ? Math.max(startFrame, Number(last.frame) + 30) : startFrame;
    updateKeyframes([...keyframes, { frame, parentId: last?.parentId ?? options[0]?.id ?? "" }].sort((a, b) => a.frame - b.frame));
  };
  return <div className="space-y-2 rounded-lg border border-amber-500/20 bg-amber-950/10 p-2.5">
    <label className="block text-[10px] font-bold uppercase tracking-wider text-amber-300">Parent Asset</label>
    <select value={props[capability.parentIdKey] ?? ""} onChange={(event) => onChange(capability.parentIdKey, event.target.value)} className="w-full rounded border border-neutral-800 bg-[#1e1e1e] px-2 py-1.5 text-xs text-neutral-200"><option value="">No parent</option>{options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select>
    <label className="block text-[10px] font-bold uppercase tracking-wider text-amber-300">Parent Transform Channels</label>
    <select value={props[capability.parentModeKey] ?? "all"} onChange={(event) => onChange(capability.parentModeKey, event.target.value)} className="w-full rounded border border-neutral-800 bg-[#1e1e1e] px-2 py-1.5 text-xs text-neutral-200"><option value="all">All transforms</option><option value="position">Position only</option><option value="scale">Scale only</option><option value="rotation">Rotation only</option><option value="opacity">Opacity only</option></select>
    <div className="space-y-2 rounded-lg border border-cyan-500/20 bg-cyan-950/10 p-2.5"><div className="flex items-center justify-between gap-2"><div><span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-300">Parent Keyframes</span><span className="text-[9px] text-neutral-500">Switch the active parent during the timeline.</span></div><button type="button" disabled={options.length === 0} onClick={addKeyframe} className="rounded bg-cyan-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40">+ Add Keyframe</button></div>{keyframes.map((keyframe, index) => <div key={index} className="grid grid-cols-[80px_1fr_auto] items-end gap-2 rounded border border-neutral-800 bg-[#111111] p-2"><label className="text-[9px] font-medium text-neutral-400">Frame<input type="number" min={0} value={keyframe.frame} onChange={(event) => updateKeyframes([...keyframes.map((item, itemIndex) => itemIndex === index ? { ...item, frame: Math.max(0, Number(event.target.value)) } : item)].sort((a, b) => a.frame - b.frame))} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-1 text-[11px] text-neutral-200" /></label><label className="text-[9px] font-medium text-neutral-400">Parent<select value={keyframe.parentId} onChange={(event) => updateKeyframes(keyframes.map((item, itemIndex) => itemIndex === index ? { ...item, parentId: event.target.value } : item))} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-1 text-[11px] text-neutral-200"><option value="">No parent</option>{options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label><button type="button" onClick={() => updateKeyframes(keyframes.filter((_, itemIndex) => itemIndex !== index))} className="rounded border border-rose-500/40 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/10">Remove</button></div>)}{keyframes.length === 0 && <p className="text-[10px] text-neutral-500">Add a keyframe to change this asset&apos;s parent.</p>}</div>
  </div>;
}
