"use client";

import { CompositionTheme, COMPOSITION_THEME_FIELDS, COMPOSITION_THEME_PRESETS } from "../types/theme";

interface ThemeEditorProps {
  themePresetId: string;
  themeConfig: CompositionTheme;
  selectThemePreset: (id: string) => void;
  updateThemeProp: <K extends keyof CompositionTheme>(key: K, value: CompositionTheme[K]) => void;
}

export function ThemeEditor({ themePresetId, themeConfig, selectThemePreset, updateThemeProp }: ThemeEditorProps) {
  return (
    <div className="flex-1 overflow-y-auto pr-1">
      <div className="mb-3 flex flex-wrap gap-2">
        {COMPOSITION_THEME_PRESETS.map((preset) => (
          <button
            key={preset.id}
            onClick={() => selectThemePreset(preset.id)}
            className={`rounded-md border px-3 py-1 text-[10px] font-bold uppercase transition-all ${
              themePresetId === preset.id ? "border-emerald-500 bg-emerald-600 text-white" : "border-neutral-800 bg-[#141414] text-neutral-400"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {COMPOSITION_THEME_FIELDS.map((field) => (
          <div key={field.key} className="min-w-0 space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">{field.label}</label>
            {field.kind === "color" ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={String(themeConfig[field.key])}
                  onChange={(e) => updateThemeProp(field.key, e.target.value as any)}
                  className="h-7 w-7 shrink-0 cursor-pointer rounded border border-neutral-800 bg-[#141414] p-0.5"
                />
                <input
                  type="text"
                  value={String(themeConfig[field.key])}
                  onChange={(e) => updateThemeProp(field.key, e.target.value as any)}
                  className="h-[22px] w-2/3 min-w-0 rounded border border-neutral-800 bg-[#141414] px-2 text-[10px] font-mono text-neutral-200"
                />
              </div>
            ) : (
              <input
                type={field.kind === "number" ? "number" : "text"}
                value={String(themeConfig[field.key])}
                onChange={(e) => updateThemeProp(field.key, (field.kind === "number" ? Number(e.target.value) : e.target.value) as any)}
                className="h-[22px] w-2/3 rounded border border-neutral-800 bg-[#141414] px-2 text-[10px] text-neutral-200"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
