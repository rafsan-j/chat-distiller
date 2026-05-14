"use client";

import { useState, useCallback, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { Copy, Trash2, Zap, UploadCloud, FileText, Cpu, Layers, Moon, Sun, Download, Sparkles, AlertTriangle, AlignLeft } from "lucide-react";
import { useDropzone } from "react-dropzone";
import mermaid from "mermaid";

const Mermaid = ({ chart }: { chart: string }) => {
  useEffect(() => { mermaid.contentLoaded(); }, [chart]);
  return <div className="mermaid bg-zinc-100 dark:bg-white/5 p-4 rounded-xl my-4 overflow-x-auto border border-zinc-200 dark:border-white/10">{chart}</div>;
};

export default function ChatDistillerPro() {
  const [transcript, setTranscript] = useState("");
  const [distilledText, setDistilledText] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  
  // Advanced Settings
  const [mode, setMode] = useState("Quick Clean");
  const [modelPref, setModelPref] = useState("gemini-1.5-flash"); // Now defaults to the 1-Million Token model
  const [lengthPref, setLengthPref] = useState("Default");
  const [errorMsg, setErrorMsg] = useState("");

  // Persistence: Load from LocalStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("last-distillation");
    if (saved) setDistilledText(saved);
  }, []);

  // Theme Sync & Mermaid Initialization
  useEffect(() => {
    mermaid.initialize({ startOnLoad: true, theme: isDarkMode ? "dark" : "default", securityLevel: "loose" });
    const root = window.document.documentElement;
    root.classList.toggle("dark", isDarkMode);
  }, [isDarkMode]);

  // Drag and Drop Logic
  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof e.target?.result === "string") setTranscript(e.target.result);
    };
    reader.readAsText(file);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, maxFiles: 1 });

  // Execution Engine
  const handleDistill = async () => {
    if (!transcript) return;
    setIsThinking(true);
    setDistilledText(""); 
    setErrorMsg("");
    setIsStreaming(true);

    try {
      const response = await fetch("/api/distill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Passing the transcript, mode, selected model, AND the new length preference
        body: JSON.stringify({ transcript, mode, modelPref, lengthPref }), 
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText);
      }
      if (!response.body) throw new Error("No stream body received.");

      setIsThinking(false); 
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunkText = decoder.decode(value);
        fullText += chunkText;
        setDistilledText(fullText); 
      }

      localStorage.setItem("last-distillation", fullText);
    } catch (error: any) {
      setErrorMsg(error.message);
    } finally {
      setIsThinking(false);
      setIsStreaming(false);
    }
  };

  // Upgraded Export Function: Handles Markdown AND Anki CSVs
  const downloadAsFile = () => {
    const isCSV = mode.includes("Flashcard");
    const mimeType = isCSV ? 'text/csv' : 'text/markdown';
    const extension = isCSV ? 'csv' : 'md';
    
    const blob = new Blob([distilledText], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Distilled_${mode.replace(/\s+/g, "_")}.${extension}`;
    a.click();
  };

  return (
    <main className="min-h-screen transition-colors duration-500 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <header className="flex justify-between items-center border-b border-zinc-200 dark:border-white/10 pb-8">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-600 rounded-2xl shadow-xl"><Zap className="text-white w-7 h-7" /></div>
            <div>
              <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Chat Distiller <span className="text-xs font-mono text-blue-500 bg-blue-500/10 px-2 py-1 rounded ml-2">PRO</span></h1>
              <p className="text-zinc-500 dark:text-zinc-400 text-sm mt-1">Multi-Engine Knowledge Pipeline</p>
            </div>
          </div>
          <div className="flex p-1 bg-zinc-200 dark:bg-white/10 rounded-xl">
            <button onClick={() => setIsDarkMode(true)} className={`p-2.5 rounded-lg transition ${isDarkMode ? "bg-zinc-800 text-white shadow" : "text-zinc-400"}`}><Moon size={18} /></button>
            <button onClick={() => setIsDarkMode(false)} className={`p-2.5 rounded-lg transition ${!isDarkMode ? "bg-white text-zinc-900 shadow" : "text-zinc-500"}`}><Sun size={18} /></button>
          </div>
        </header>

        {/* Control Panel */}
        <div className="flex flex-wrap gap-4 p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-3xl shadow-xl">
          
          {/* Modes */}
          <div className="flex items-center gap-3 px-4 border-r border-zinc-200 dark:border-white/10">
            <Layers className="text-blue-500 w-5 h-5 shrink-0" />
            <select value={mode} onChange={(e) => setMode(e.target.value)} className="bg-transparent border-none text-sm font-bold outline-none cursor-pointer text-black dark:text-white min-w-[180px]">
              <optgroup label="Core" className="text-black bg-white dark:bg-zinc-800 dark:text-white">
                <option value="Quick Clean">Quick Clean</option>
                <option value="Executive Summary">Executive Summary</option>
              </optgroup>
              <optgroup label="Technical" className="text-black bg-white dark:bg-zinc-800 dark:text-white">
                <option value="Code & Web Architecture">Code & Web Architecture</option>
                <option value="Hardware & Sensor Logic">Hardware & Sensor Logic</option>
              </optgroup>
              <optgroup label="Academic & Life" className="text-black bg-white dark:bg-zinc-800 dark:text-white">
                <option value="Quick Revision (Study)">⚡ Quick Revision (Cheat Sheet)</option>
                <option value="Multi-Track Study Notes">Multi-Track Study Notes</option>
                <option value="Flashcard Generator (Anki CSV)">Flashcard Generator (CSV)</option>
              </optgroup>
            </select>
          </div>
          
          {/* Length Modifier */}
          <div className="flex items-center gap-3 px-4 border-r border-zinc-200 dark:border-white/10">
            <AlignLeft className="text-blue-500 w-5 h-5 shrink-0" />
            <select value={lengthPref} onChange={(e) => setLengthPref(e.target.value)} className="bg-transparent border-none text-sm font-bold outline-none cursor-pointer text-black dark:text-white min-w-[120px]">
              <option className="text-black bg-white dark:bg-zinc-800 dark:text-white" value="Short">Short</option>
              <option className="text-black bg-white dark:bg-zinc-800 dark:text-white" value="Default">Default Length</option>
              <option className="text-black bg-white dark:bg-zinc-800 dark:text-white" value="Detailed">Detailed</option>
            </select>
          </div>

          {/* Models */}
          <div className="flex items-center gap-3 px-4">
            <Cpu className="text-blue-500 w-5 h-5 shrink-0" />
            <select value={modelPref} onChange={(e) => setModelPref(e.target.value)} className="bg-transparent border-none text-sm font-bold outline-none cursor-pointer text-black dark:text-white min-w-[180px]">
              <optgroup label="Google Primary Engines (Massive Context)" className="text-black bg-white dark:bg-zinc-800 dark:text-white">
                <option value="gemini-1.5-flash">Gemini 1.5 Flash (1M Tokens)</option>
                <option value="gemini-2.0-flash">Gemini 2.0 Flash (Fast)</option>
                <option value="gemini-1.5-pro">Gemini 1.5 Pro (Deep Logic)</option>
              </optgroup>
              <optgroup label="OpenRouter Backup Engines" className="text-black bg-white dark:bg-zinc-800 dark:text-white">
                <option value="auto">✨ Auto-Router</option>
                <option value="meta-llama/llama-3.3-70b-instruct:free">Llama 3.3 70B (Free)</option>
                <option value="google/gemini-2.0-flash-lite-preview-02-05:free">Gemini 2.0 Lite (Free)</option>
              </optgroup>
            </select>
          </div>

          <button onClick={handleDistill} disabled={isThinking || isStreaming || !transcript} className="ml-auto bg-blue-600 hover:bg-blue-700 text-white px-8 py-2.5 rounded-2xl font-bold transition-all flex items-center gap-2 disabled:opacity-50">
            {(isThinking || isStreaming) ? <span className="animate-pulse">Processing...</span> : <><Sparkles size={18}/> EXECUTE</>}
          </button>
        </div>

        {/* Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-[65vh]">
          
          {/* Input Area */}
          <div className="flex flex-col bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-white/10 rounded-[2rem] shadow-lg">
            <div className="px-6 py-4 border-b border-zinc-100 dark:border-white/5 flex justify-between">
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-red-400"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                <div className="w-3 h-3 rounded-full bg-green-400"></div>
              </div>
              <button onClick={() => setTranscript("")} className="text-zinc-400 hover:text-red-500 transition" title="Clear">
                <Trash2 size={18} />
              </button>
            </div>
            <div className="p-6 flex-1 flex flex-col gap-6">
              <div {...getRootProps()} className={`border-2 border-dashed rounded-3xl p-6 flex flex-col items-center justify-center transition-all cursor-pointer ${isDragActive ? "border-blue-500 bg-blue-500/5 text-blue-500" : "border-zinc-200 dark:border-white/10 hover:bg-zinc-50 dark:hover:bg-white/5 text-zinc-400"}`}>
                <input {...getInputProps()} />
                <UploadCloud className="mb-2 w-8 h-8" />
                <p className="text-xs font-bold uppercase tracking-widest">Drag Transcript Here</p>
              </div>
              <textarea className="flex-1 w-full bg-transparent border-none resize-none outline-none text-zinc-800 dark:text-zinc-200 font-mono text-[13px] leading-relaxed" placeholder="...or paste raw logs here." value={transcript} onChange={(e) => setTranscript(e.target.value)} />
            </div>
          </div>

          {/* Output Area */}
          <div className="flex flex-col bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-white/10 rounded-[2rem] shadow-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-100 dark:border-white/5 flex justify-between items-center bg-zinc-50 dark:bg-white/5">
              <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">Output Stream</span>
              <div className="flex gap-4">
                <button onClick={() => navigator.clipboard.writeText(distilledText)} className="text-zinc-400 hover:text-blue-500 transition" title="Copy"><Copy size={18} /></button>
                <button onClick={downloadAsFile} className="text-zinc-400 hover:text-green-500 transition" title="Download Asset"><Download size={18} /></button>
              </div>
            </div>
            
            {errorMsg && (
              <div className="bg-red-500/10 border-b border-red-500/20 p-4 flex items-start gap-3 text-red-500 text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div className="font-mono">{errorMsg}</div>
              </div>
            )}

            <div className="flex-1 p-8 overflow-y-auto prose prose-zinc dark:prose-invert prose-blue max-w-none">
              
              {isThinking && (
                <div className="space-y-4 animate-pulse">
                  <div className="h-6 bg-zinc-200 dark:bg-zinc-800 rounded w-1/3"></div>
                  <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-full"></div>
                  <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-5/6"></div>
                  <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-4/6"></div>
                </div>
              )}

              {!isThinking && distilledText ? (
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm, remarkMath]} 
                  rehypePlugins={[rehypeKatex]}
                  components={{
                    code({ inline, className, children, ...props }: any) {
                      const match = /language-mermaid/.exec(className || "");
                      return !inline && match ? <Mermaid chart={String(children)} /> : <code className={className} {...props}>{children}</code>;
                    },
                  }}
                >
                  {distilledText}
                </ReactMarkdown>
              ) : !isThinking && !errorMsg && (
                <div className="h-full flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-700 gap-4 mt-20 opacity-40">
                  <FileText size={60} strokeWidth={1} />
                  <p>Ready to process</p>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}