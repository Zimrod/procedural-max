"use client";

import { ChangeEvent, useState } from "react";

type PipelineStage =
  | "idle"
  | "generating_audio"
  | "compiling_scenes"
  | "ready"
  | "animation"
  | "error";

interface ScriptSidebarProps {
  leftTab: "generate" | "custom-script" | "upload-voiceover";
  setLeftTab: (tab: "generate" | "custom-script" | "upload-voiceover") => void;
  prompt: string;
  setPrompt: (v: string) => void;
  aiScript: string;
  setAiScript: (v: string) => void;
  customScript: string;
  setCustomScript: (v: string) => void;
  uploadedScript: string;
  setUploadedScript: (v: string) => void;
  aiAudioUrl: string;
  aiAudioVersion: number;
  customAudioUrl: string;
  customAudioVersion: number;
  uploadedAudioUrl: string;
  uploadedAudioVersion: number;
  activeLoading: string | null;
  currentJobId: string | null;
  pipelineResult: any;
  currentActiveScript: string;
  handleGenerateScript: () => void;
  handleFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  handleGenerateVoiceover: () => void;
  handleRenderAnimation: () => void;
  onOpenDashboard?: () => void;
  pipelineStage: PipelineStage;
  pipelineError: string | null;
}

function Spinner({ colorClass = "text-white" }: { colorClass?: string }) {
  return (
    <svg className={`animate-spin h-4 w-4 ${colorClass}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  );
}

export function ScriptSidebar({
  leftTab, setLeftTab, prompt, setPrompt, aiScript, setAiScript,
  customScript, setCustomScript, uploadedScript, setUploadedScript,
  aiAudioUrl, aiAudioVersion, customAudioUrl, customAudioVersion,
  uploadedAudioUrl, uploadedAudioVersion, activeLoading, currentJobId,
  pipelineResult, currentActiveScript, handleGenerateScript, handleFileUpload,
  handleGenerateVoiceover, handleRenderAnimation, onOpenDashboard, pipelineStage, pipelineError,
}: ScriptSidebarProps) {
  // Sub-tab states
  const [aiPromptSubTab, setAiPromptSubTab] = useState<"without-bg" | "with-bg">("without-bg");
  const [includeWidgetsInAiBg, setIncludeWidgetsInAiBg] = useState(true);
  const [aiVideoPrompt, setAiVideoPrompt] = useState("");

  const [customScriptSubTab, setCustomScriptSubTab] = useState<"without-bg" | "with-bg">("without-bg");
  const [hasCustomVideoVoiceover, setHasCustomVideoVoiceover] = useState(false);

  const [uploadAudioSubTab, setUploadAudioSubTab] = useState<"without-bg" | "with-ai-video" | "with-custom-video">("without-bg");

  const isScriptLoading = activeLoading === "script";
  const isVoiceoverLoading = activeLoading === "generating_audio" || activeLoading === "assembling_scenes" || activeLoading === "voiceover";
  const isUploadLoading = activeLoading === "uploading_audio" || activeLoading === "transcribing";
  const isAnimationLoading = activeLoading === "animation" || activeLoading === "rendering";

  const getStatusBannerText = () => {
    switch (activeLoading) {
      case "script":
        return "Generating AI script from prompt...";
      case "generating_audio":
        return "Step 1/2: Synthesizing voiceover audio track...";
      case "assembling_scenes":
        return "Step 2/2: Backend compiling scene layouts & matching widgets...";
      case "uploading_audio":
      case "transcribing":
        return "Transcribing audio track and building timeline...";
      case "animation":
      case "rendering":
        return "Rendering video animation elements...";
      default:
        return null;
    }
  };

  const statusText = getStatusBannerText();

  return (
    <div className="w-full bg-[#1e1e1e] rounded-lg border border-neutral-800 p-4 shadow-2xl shadow-black/60">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-3">
        {onOpenDashboard && (
          <button
            onClick={onOpenDashboard}
            disabled={activeLoading !== null}
            title="Open Dashboard"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#141414] hover:bg-neutral-800 border border-neutral-800 rounded-lg text-xs font-semibold text-neutral-300 hover:text-white transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            <span>Dashboard</span>
          </button>
        )}
      </div>

      {/* Main Tabs */}
      <div className="flex border border-neutral-800 mb-3 p-1 bg-[#141414] rounded-md text-center">
        {(["generate", "custom-script", "upload-voiceover"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setLeftTab(tab)}
            disabled={activeLoading !== null}
            className={`flex-1 py-1 px-1 text-[10px] font-semibold tracking-tight rounded-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
              leftTab === tab ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/30" : "text-neutral-400 hover:text-neutral-200"
            }`}
          >
            {tab === "generate" ? "AI Prompt" : tab === "custom-script" ? "Custom Script" : "Upload Audio"}
          </button>
        ))}
      </div>

      {/* AI Prompt Tab */}
      {leftTab === "generate" && (
        <div className="space-y-3">
          <div className="flex border border-neutral-800 p-0.5 bg-[#141414] rounded-md text-center">
            <button
              onClick={() => setAiPromptSubTab("without-bg")}
              className={`flex-1 py-1 text-[9px] font-bold uppercase tracking-wider rounded transition-all ${aiPromptSubTab === "without-bg" ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-200"}`}
            >
              Without Background Video
            </button>
            <button
              onClick={() => setAiPromptSubTab("with-bg")}
              className={`flex-1 py-1 text-[9px] font-bold uppercase tracking-wider rounded transition-all ${aiPromptSubTab === "with-bg" ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-200"}`}
            >
              With Background Video
            </button>
          </div>

          {aiPromptSubTab === "with-bg" && (
            <div className="rounded-xl border border-neutral-800 bg-[#141414] p-3 space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">AI Background Video Prompt</label>
              <input
                type="text"
                value={aiVideoPrompt}
                onChange={(e) => setAiVideoPrompt(e.target.value)}
                placeholder="e.g., Cinematic drone flight over lithium mines..."
                className="w-full p-2.5 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-neutral-100 placeholder:text-neutral-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeWidgetsInAiBg}
                  onChange={(e) => setIncludeWidgetsInAiBg(e.target.checked)}
                  className="rounded border-neutral-700 bg-neutral-900 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-[10px] font-medium text-neutral-300">Include Widgets over Video</span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">Conceptual Prompt Idea</label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={activeLoading !== null}
              placeholder="Describe the type of script you want created..."
              className="w-full min-h-[70px] p-3 bg-[#141414] border border-neutral-800 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/50 text-neutral-100 placeholder:text-neutral-600 resize-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>
          <button
            onClick={handleGenerateScript}
            disabled={activeLoading !== null || !prompt.trim()}
            className="w-full py-2.5 bg-neutral-800 hover:bg-neutral-700 disabled:bg-neutral-900/50 disabled:text-neutral-600 disabled:cursor-not-allowed text-white rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all shadow-sm flex items-center justify-center gap-2 border border-neutral-700/50"
          >
            {isScriptLoading && <Spinner colorClass="text-emerald-400" />}
            <span>{isScriptLoading ? "Processing Narrative..." : "Step 1: Generate Script"}</span>
          </button>

          {aiScript && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-1.5">Editable Generated Script</label>
              <textarea
                value={aiScript}
                onChange={(e) => setAiScript(e.target.value)}
                disabled={activeLoading !== null}
                className="w-full min-h-[100px] p-3 bg-[#141414] border border-emerald-900/60 rounded-xl text-xs font-mono focus:outline-none text-neutral-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
          )}
          {aiAudioUrl && (
            <div className="rounded-xl border border-neutral-800 bg-[#141414] p-3 mt-2">
              <h3 className="text-[10px] font-bold uppercase text-neutral-400">Co-Pilot Voiceover Preview</h3>
              <audio controls src={`${aiAudioUrl}?v=${aiAudioVersion}`} className="mt-1.5 w-full h-7 accent-emerald-500" />
            </div>
          )}
        </div>
      )}

      {/* Custom Script Tab */}
      {leftTab === "custom-script" && (
        <div className="space-y-3">
          <div className="flex border border-neutral-800 p-0.5 bg-[#141414] rounded-md text-center">
            <button
              onClick={() => setCustomScriptSubTab("without-bg")}
              className={`flex-1 py-1 text-[9px] font-bold uppercase tracking-wider rounded transition-all ${customScriptSubTab === "without-bg" ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-200"}`}
            >
              Without Background Video
            </button>
            <button
              onClick={() => setCustomScriptSubTab("with-bg")}
              className={`flex-1 py-1 text-[9px] font-bold uppercase tracking-wider rounded transition-all ${customScriptSubTab === "with-bg" ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-200"}`}
            >
              With Background Video
            </button>
          </div>

          {customScriptSubTab === "with-bg" && (
            <div className="rounded-xl border border-neutral-800 bg-[#141414] p-3 space-y-2.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">Upload Custom Video</label>
              <input
                type="file"
                accept="video/*"
                className="w-full text-xs text-neutral-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-neutral-800 file:text-neutral-200 hover:file:bg-neutral-700 cursor-pointer"
              />
              <label className="flex items-center gap-2 pt-1 cursor-pointer border-t border-neutral-800/80 pt-2">
                <input
                  type="checkbox"
                  checked={hasCustomVideoVoiceover}
                  onChange={(e) => setHasCustomVideoVoiceover(e.target.checked)}
                  className="rounded border-neutral-700 bg-neutral-900 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-[10px] font-medium text-neutral-300">Video has Voiceover (Skip Generate Voiceover stage)</span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">Custom Script Track</label>
            <textarea
              value={customScript}
              onChange={(e) => setCustomScript(e.target.value)}
              disabled={activeLoading !== null}
              placeholder="Paste your script directly here..."
              className="w-full min-h-[140px] p-3 bg-[#141414] border border-neutral-800 rounded-xl text-xs font-mono text-neutral-100 focus:outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>
          {customAudioUrl && (
            <div className="rounded-xl border border-neutral-800 bg-[#141414] p-3 mt-2">
              <h3 className="text-[10px] font-bold uppercase text-neutral-400">Expert Voiceover Preview</h3>
              <audio controls src={`${customAudioUrl}?v=${customAudioVersion}`} className="mt-1.5 w-full h-7 accent-emerald-500" />
            </div>
          )}
        </div>
      )}

      {/* Upload Voiceover Tab */}
      {leftTab === "upload-voiceover" && (
        <div className="space-y-3">
          <div className="flex border border-neutral-800 p-0.5 bg-[#141414] rounded-md text-center">
            <button
              onClick={() => setUploadAudioSubTab("without-bg")}
              className={`flex-1 py-1 text-[8.5px] font-bold uppercase tracking-tight rounded transition-all ${uploadAudioSubTab === "without-bg" ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-200"}`}
            >
              Without Video
            </button>
            <button
              onClick={() => setUploadAudioSubTab("with-ai-video")}
              className={`flex-1 py-1 text-[8.5px] font-bold uppercase tracking-tight rounded transition-all ${uploadAudioSubTab === "with-ai-video" ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-200"}`}
            >
              AI Video BG
            </button>
            <button
              onClick={() => setUploadAudioSubTab("with-custom-video")}
              className={`flex-1 py-1 text-[8.5px] font-bold uppercase tracking-tight rounded transition-all ${uploadAudioSubTab === "with-custom-video" ? "bg-neutral-800 text-white" : "text-neutral-400 hover:text-neutral-200"}`}
            >
              Custom Video BG
            </button>
          </div>

          {uploadAudioSubTab === "with-ai-video" && (
            <div className="rounded-xl border border-neutral-800 bg-[#141414] p-2.5">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-1">AI Video Prompt</span>
              <input type="text" placeholder="Prompt for AI background video..." className="w-full p-2 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-neutral-100" />
              <p className="text-[9px] text-neutral-500 mt-1">Any embedded video audio/voiceover will be muted.</p>
            </div>
          )}

          {uploadAudioSubTab === "with-custom-video" && (
            <div className="rounded-xl border border-neutral-800 bg-[#141414] p-2.5 space-y-1">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">Upload Background Video</span>
              <input type="file" accept="video/*" className="w-full text-xs text-neutral-400 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:bg-neutral-800 file:text-neutral-200" />
              <p className="text-[9px] text-neutral-500">Any embedded video audio/voiceover will be muted.</p>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">Upload Audio File (.mp3, .wav, .m4a)</label>
            <label
              className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-3 bg-[#141414] transition-all ${
                activeLoading !== null
                  ? "border-neutral-800 opacity-50 cursor-not-allowed"
                  : "border-neutral-800 hover:border-emerald-500/50 cursor-pointer"
              }`}
            >
              {isUploadLoading ? (
                <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
                  <Spinner colorClass="text-emerald-400" />
                  <span>Transcribing Audio...</span>
                </div>
              ) : (
                <span className="text-xs text-neutral-400 font-medium">Click to select audio file</span>
              )}
              <input
                type="file"
                accept="audio/*"
                onChange={handleFileUpload}
                className="hidden"
                disabled={activeLoading !== null}
              />
            </label>
          </div>
          {uploadedAudioUrl && (
            <div className="rounded-xl border border-neutral-800 bg-[#141414] p-3">
              <h3 className="text-[10px] font-bold uppercase text-neutral-400">Uploaded Voiceover Track</h3>
              <audio controls src={`${uploadedAudioUrl}?v=${uploadedAudioVersion}`} className="mt-1.5 w-full h-7 accent-emerald-500" />
            </div>
          )}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-1.5">Editable Auto-Transcript</label>
            <textarea
              value={uploadedScript}
              onChange={(e) => setUploadedScript(e.target.value)}
              disabled={activeLoading !== null}
              className="w-full min-h-[100px] p-3 bg-[#141414] border border-emerald-900/60 rounded-xl text-xs font-mono text-neutral-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>
        </div>
      )}

      {/* Action Area & Status Banner */}
      <div className="mt-4 pt-3 border-t border-neutral-800 space-y-2">
        {pipelineStage === "generating_audio" && (
          <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Spinner colorClass="text-blue-400 shrink-0" />
              <span className="text-[11px] font-bold text-blue-300">Generating voiceover...</span>
            </div>
          </div>
        )}

        {pipelineStage === "compiling_scenes" && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Spinner colorClass="text-amber-400 shrink-0" />
              <span className="text-[11px] font-bold text-amber-300">Compiling scenes...</span>
            </div>
          </div>
        )}

        {pipelineStage === "ready" && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
              <span className="text-[11px] font-bold text-emerald-300">Animation preparation complete</span>
            </div>
          </div>
        )}

        {pipelineStage === "error" && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3">
            <div className="text-[11px] font-bold text-red-300">Animation preparation failed</div>
            <p className="mt-1 text-[10px] text-neutral-400">{pipelineError || "Something went wrong."}</p>
          </div>
        )}

        {statusText && !["generating_audio", "compiling_scenes", "ready", "error"].includes(pipelineStage) && (
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 animate-pulse">
            <Spinner colorClass="text-amber-400 shrink-0" />
            <p className="text-[11px] font-medium leading-tight">{statusText}</p>
          </div>
        )}

        {leftTab !== "upload-voiceover" && (
          <button
            onClick={handleGenerateVoiceover}
            disabled={activeLoading !== null || pipelineStage === "generating_audio" || pipelineStage === "compiling_scenes" || !currentActiveScript.trim()}
            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-neutral-800/50 disabled:text-neutral-600 disabled:cursor-not-allowed text-white rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2"
          >
            {isVoiceoverLoading && <Spinner colorClass="text-amber-300" />}
            <span>{currentJobId ? "Step 2: Update Voiceover & Script" : "Step 2: Generate Voiceover"}</span>
          </button>
        )}

        <button
          onClick={handleRenderAnimation}
          disabled={activeLoading !== null || pipelineStage !== "ready" || !pipelineResult}
          className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 disabled:bg-neutral-800/50 disabled:text-neutral-600 disabled:cursor-not-allowed text-white rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2"
        >
          {isAnimationLoading && <Spinner colorClass="text-rose-200" />}
          <span>{leftTab === "upload-voiceover" ? "Step 2: Render Animation" : "Step 3: Generate Animation"}</span>
        </button>
      </div>
    </div>
  );
}