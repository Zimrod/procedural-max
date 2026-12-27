"use client";

import type { WidgetKeyframeCapability } from "../../core/widgetRegistry";

export type ParentKeyframe = { frame: number; parentId: string };

type CapabilityKeyframeEditorProps = {
  capability: WidgetKeyframeCapability;
  keyframes: Array<Record<string, any> & { frame: number }>;
  startFrame: number;
  sourceProps: Record<string, any>;
  onChange: (keyframes: Array<Record<string, any> & { frame: number }>) => void;
  fps?: number;
};

const nextFrameAfter = (keyframes: Array<{ frame: number }>, startFrame: number) => {
  const last = keyframes[keyframes.length - 1];
  return last ? Math.max(startFrame, Number(last.frame) + 30) : startFrame;
};

const colorValue = (value: unknown) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : "#000000";

function PaletteValue({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const colors = Array.isArray(value) && value.length ? value : ["#FFB3BA", "#B5EAD7", "#FFDAC1", "#E2F0CB", "#B5E3FF", "#C7CEE6", "#FFC8DD", "#FDE2C4"];
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1">
        {colors.map((color, index) => (
          <input
            key={index}
            type="color"
            value={colorValue(color)}
            aria-label={`Palette colour ${index + 1}`}
            onChange={(event) => onChange(colors.map((item, itemIndex) => itemIndex === index ? event.target.value : item))}
            className="h-7 w-7 cursor-pointer rounded border border-neutral-700 bg-[#1e1e1e] p-0.5"
          />
        ))}
        <button type="button" onClick={() => onChange([...colors, "#FFB3BA"])} className="rounded border border-neutral-700 px-2 text-[10px] text-neutral-300">+ Colour</button>
        {colors.length > 1 && <button type="button" onClick={() => onChange(colors.slice(0, -1))} className="rounded border border-neutral-700 px-2 text-[10px] text-neutral-300">− Colour</button>}
      </div>
      <input
        type="text"
        value={colors.join(", ")}
        aria-label="Palette hex values"
        onChange={(event) => onChange(event.target.value.split(",").map((item) => item.trim()).filter(Boolean))}
        className="w-full rounded border border-neutral-800 bg-[#1e1e1e] px-2 py-1.5 text-[10px] font-mono text-neutral-200"
      />
    </div>
  );
}

/** Renders any registry-declared keyframe schema; it does not know widget names. */
export function CapabilityKeyframeEditor({ capability, keyframes, startFrame, sourceProps, onChange, fps = 30 }: CapabilityKeyframeEditorProps) {
  const addKeyframe = () => {
    const frame = nextFrameAfter(keyframes, startFrame);
    const last = keyframes[keyframes.length - 1];
    const initial: Record<string, any> & { frame: number } = last ? { ...last, frame } : { frame };
    for (const field of capability.fields) {
      if (initial[field.key] !== undefined) continue;
      if (field.kind === "palette") {
        const source = field.sourceKey ? sourceProps[field.sourceKey] : undefined;
        initial[field.key] = Array.isArray(source) && source.length ? [...source] : ["#FFB3BA", "#B5EAD7", "#FFDAC1", "#E2F0CB", "#B5E3FF", "#C7CEE6", "#FFC8DD", "#FDE2C4"];
      } else {
        initial[field.key] = field.defaultValue ?? field.min ?? 0;
      }
    }
    onChange([...keyframes, initial].sort((a, b) => Number(a.frame) - Number(b.frame)));
  };

  const update = (index: number, key: string, value: any) => {
    const next = keyframes.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item);
    onChange(key === "frame" ? next.sort((a, b) => Number(a.frame) - Number(b.frame)) : next);
  };

  return (
    <div className="col-span-3 space-y-2 rounded-lg border border-violet-500/20 bg-violet-950/10 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-violet-300">{capability.label}</span>
          {capability.description && <span className="text-[9px] text-neutral-500">{capability.description}</span>}
        </div>
        <button type="button" onClick={addKeyframe} className="shrink-0 rounded bg-violet-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-violet-500">+ Add Keyframe</button>
      </div>
      {keyframes.map((keyframe, index) => (
        <div key={`${capability.key}-${index}`} className="space-y-1.5 rounded border border-neutral-800 bg-[#111111] p-2">
          <div className="grid grid-cols-3 gap-1.5">
            <label className="min-w-0 text-[9px] font-medium text-neutral-400">
              Frame
              <input type="number" min={0} step={1} value={keyframe.frame ?? startFrame} onChange={(event) => update(index, "frame", Math.max(0, Number(event.target.value)))} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-1 text-[11px] text-neutral-200" />
            </label>
            {capability.showSeconds && <label className="min-w-0 text-[9px] font-medium text-neutral-400">
              Seconds
              <input type="number" min={0} step={0.01} value={(Number(keyframe.frame ?? startFrame) / fps).toFixed(2)} onChange={(event) => update(index, "frame", Math.max(0, Math.round(Number(event.target.value) * fps)))} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-1 text-[11px] text-neutral-200" />
            </label>}
            {capability.fields.map((field) => (
              <label key={field.key} className={`min-w-0 text-[9px] font-medium text-neutral-400 ${field.kind === "palette" ? "col-span-3" : field.kind === "range" ? "col-span-2" : ""}`}>
                {field.label}
                {field.kind === "palette" ? (
                  <div className="mt-1"><PaletteValue value={Array.isArray(keyframe[field.key]) ? keyframe[field.key] : []} onChange={(value) => update(index, field.key, value)} /></div>
                ) : field.kind === "range" ? (
                  <div className="mt-1 flex items-center gap-2">
                    <input type="range" min={field.min ?? 0} max={field.max ?? 100} step={field.step ?? 1} value={Number(keyframe[field.key] ?? field.defaultValue ?? field.min ?? 0)} onChange={(event) => update(index, field.key, Number(event.target.value))} className="min-w-0 flex-1 accent-violet-500" />
                    <span className="w-10 text-right font-mono text-[10px] text-neutral-300">{keyframe[field.key] ?? field.defaultValue ?? field.min ?? 0}</span>
                  </div>
                ) : (
                  <input type="number" step={field.step ?? 0.1} min={field.min} max={field.max} value={keyframe[field.key] ?? field.defaultValue ?? 0} onChange={(event) => update(index, field.key, Number(event.target.value))} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-1 text-[11px] text-neutral-200" />
                )}
              </label>
            ))}
          </div>
          <button type="button" onClick={() => onChange(keyframes.filter((_, itemIndex) => itemIndex !== index))} className="rounded border border-rose-500/40 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/10">Remove</button>
        </div>
      ))}
      {keyframes.length === 0 && <p className="text-[10px] text-neutral-500">Add a keyframe to animate this widget.</p>}
    </div>
  );
}

type ParentKeyframeEditorProps = {
  parentId: string;
  parentMode: string;
  keyframes: ParentKeyframe[];
  startFrame: number;
  options: Array<{ id: string; label: string }>;
  onParentIdChange: (value: string) => void;
  onParentModeChange: (value: string) => void;
  onChange: (keyframes: ParentKeyframe[]) => void;
};

export function ParentKeyframeEditor({ parentId, parentMode, keyframes, startFrame, options, onParentIdChange, onParentModeChange, onChange }: ParentKeyframeEditorProps) {
  const addKeyframe = () => {
    const frame = nextFrameAfter(keyframes, startFrame);
    onChange([...keyframes, { frame, parentId: parentId || options[0]?.id || "" }].sort((a, b) => a.frame - b.frame));
  };
  return (
    <div className="space-y-2 rounded-lg border border-cyan-500/20 bg-cyan-950/10 p-2.5">
      <div className="space-y-2">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-300">Parenting</span>
        <div className="flex gap-2">
          <label className="min-w-0 flex-1 text-[10px] font-medium text-neutral-400">Parent Asset
            <select value={parentId} onChange={(event) => onParentIdChange(event.target.value)} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-2 py-1.5 text-xs text-neutral-200">
              <option value="">No parent</option>{options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <label className="min-w-0 flex-1 text-[10px] font-medium text-neutral-400">Parent Transform Channels
            <select value={parentMode || "all"} onChange={(event) => onParentModeChange(event.target.value)} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-2 py-1.5 text-xs text-neutral-200">
              <option value="all">All transforms</option><option value="position">Position only</option><option value="scale">Scale only</option><option value="rotation">Rotation only</option><option value="opacity">Opacity only</option>
            </select>
          </label>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div><span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-300">Parent Keyframes</span><span className="text-[9px] text-neutral-500">Switch the active parent during the timeline.</span></div>
        <button type="button" disabled={options.length === 0} onClick={addKeyframe} className="rounded bg-cyan-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40">+ Add Keyframe</button>
      </div>
      {keyframes.map((keyframe, index) => (
        <div key={index} className="grid grid-cols-[80px_1fr_auto] items-end gap-2 rounded border border-neutral-800 bg-[#111111] p-2">
          <label className="text-[9px] font-medium text-neutral-400">Frame<input type="number" min={0} value={keyframe.frame} onChange={(event) => onChange(keyframes.map((item, itemIndex) => itemIndex === index ? { ...item, frame: Math.max(0, Number(event.target.value)) } : item).sort((a, b) => a.frame - b.frame))} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-1 text-[11px] text-neutral-200" /></label>
          <label className="text-[9px] font-medium text-neutral-400">Parent<select value={keyframe.parentId} onChange={(event) => onChange(keyframes.map((item, itemIndex) => itemIndex === index ? { ...item, parentId: event.target.value } : item))} className="mt-0.5 w-full rounded border border-neutral-800 bg-[#1e1e1e] px-1.5 py-1 text-[11px] text-neutral-200"><option value="">No parent</option>{options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
          <button type="button" onClick={() => onChange(keyframes.filter((_, itemIndex) => itemIndex !== index))} className="rounded border border-rose-500/40 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/10">Remove</button>
        </div>
      ))}
      {keyframes.length === 0 && <p className="text-[10px] text-neutral-500">Add a keyframe to change this asset&apos;s parent.</p>}
    </div>
  );
}
