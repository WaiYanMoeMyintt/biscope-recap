import React, { useState, useEffect, useRef } from 'react';
import InputSection from './components/InputSection.tsx';
import ResultDisplay from './components/ResultDisplay.tsx';
import { generateEnglishRecap, convertTranscriptToBurmese, generateAudioFromScript, generateThumbnailFromScript, generateViralTitles } from './services/geminiService.ts';
import { AppState, RecapResult, ActiveTab, ProcessingStage } from './types.ts';

interface ErrorDetail {
  title: string;
  message: string;
  suggestion: string;
}

const STORAGE_KEY = 'biscopeRecapState_v3';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [activeTab, setActiveTab] = useState<ActiveTab>('video');
  const [result, setResult] = useState<RecapResult | null>(null);
  const [errorDetail, setErrorDetail] = useState<ErrorDetail | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  
  // Advanced Processing State
  const [processingStage, setProcessingStage] = useState<ProcessingStage>('idle');
  const [progress, setProgress] = useState<number>(0);
  const progressInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const savedState = localStorage.getItem(STORAGE_KEY);
    if (savedState) {
      try {
        const parsed = JSON.parse(savedState);
        if (parsed.result && parsed.result.script) {
          setResult(parsed.result);
          setVideoDuration(parsed.videoDuration || 0);
          setAppState(AppState.COMPLETE); 
        }
      } catch (e) {
        console.warn("Failed to restore state", e);
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  useEffect(() => {
    if (result) {
      try {
        const sanitizedResult = {
          originalTranscript: result.originalTranscript,
          script: result.script,
          generatedTitles: result.generatedTitles
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ 
          result: sanitizedResult, 
          videoDuration,
          timestamp: Date.now() 
        }));
      } catch (e) {
        console.error("Storage Error:", e);
      }
    }
  }, [result, videoDuration]);

  // Smooth Progress Simulation
  const simulateProgress = (target: number, durationMs: number) => {
    if (progressInterval.current) clearInterval(progressInterval.current);
    
    const start = progress;
    const steps = 20;
    const stepTime = durationMs / steps;
    const increment = (target - start) / steps;
    
    progressInterval.current = setInterval(() => {
      setProgress(prev => {
        const next = prev + increment;
        if ((increment > 0 && next >= target) || (increment < 0 && next <= target)) {
          clearInterval(progressInterval.current!);
          return target;
        }
        return next;
      });
    }, stepTime);
  };

  const handleSmartRecap = async (file: File, duration: number) => {
    setAppState(AppState.GENERATING_CAPTION); // Maps to general "processing" in UI for now
    setErrorDetail(null);
    setVideoDuration(duration);
    setResult(null);
    
    try {
      // 1. Analyze Video & Generate English Recap
      setProcessingStage('analyzing_video');
      simulateProgress(30, 15000); // Simulate ~15s
      const englishScript = await generateEnglishRecap(file);
      
      // 2. Adapt to Burmese
      setProcessingStage('generating_english'); // Transition phase
      setProgress(35);
      simulateProgress(50, 5000); // Quick transition
      
      // Actually calling burmese adaptation now
      setProcessingStage('adapting_burmese');
      simulateProgress(85, 12000);
      const burmeseScript = await convertTranscriptToBurmese(englishScript, duration);
      
      // 3. Generate Titles
      setProcessingStage('generating_titles');
      simulateProgress(95, 3000);
      const titles = await generateViralTitles(burmeseScript);
      
      // Complete
      setProgress(100);
      setResult({
        originalTranscript: englishScript,
        script: burmeseScript,
        generatedTitles: titles
      });
      
      setTimeout(() => {
        setAppState(AppState.SCRIPT_REVIEW);
        setProcessingStage('idle');
      }, 500);

    } catch (err: any) {
      handleError(err);
      setProcessingStage('idle');
    } finally {
      if (progressInterval.current) clearInterval(progressInterval.current);
    }
  };

  const handleGenerateAudio = async (scriptContent: string, voiceName: string) => {
    setAppState(AppState.GENERATING_AUDIO);
    setProcessingStage('synthesizing_audio');
    setProgress(0);
    simulateProgress(90, 20000); // Audio takes time
    
    try {
      const audioUrl = await generateAudioFromScript(scriptContent, voiceName);
      setResult(prev => prev ? ({ ...prev, audioUrl }) : null);
      setProgress(100);
      setTimeout(() => setAppState(AppState.COMPLETE), 500);
    } catch (audioErr: any) {
      handleError(audioErr);
    } finally {
      setProcessingStage('idle');
      if (progressInterval.current) clearInterval(progressInterval.current);
    }
  };

  const handleGenerateThumbnail = async () => {
    if (!result?.script) return;
    setAppState(AppState.GENERATING_THUMBNAIL);
    setProcessingStage('rendering_thumbnail');
    
    try {
      const thumbnailBase64 = await generateThumbnailFromScript(result.script);
      setResult(prev => prev ? ({ ...prev, thumbnailBase64 }) : null);
      setAppState(AppState.COMPLETE);
    } catch (thumbErr: any) {
      console.error(thumbErr);
      setAppState(AppState.COMPLETE);
    } finally {
      setProcessingStage('idle');
    }
  };

  const handleError = (err: any) => {
    const message = err.message || "An unexpected error occurred.";
    setErrorDetail({ 
      title: "Processing Failed", 
      message, 
      suggestion: "Please try again or use a shorter video." 
    });
    setAppState(AppState.ERROR);
    setProcessingStage('idle');
  };

  const handleReset = () => {
    if (window.confirm("Start a new project? This will clear current data.")) {
      setAppState(AppState.IDLE);
      setResult(null);
      setErrorDetail(null);
      setProcessingStage('idle');
      setProgress(0);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  // Determine if we are in the initial automated chain
  const isChainProcessing = appState === AppState.GENERATING_CAPTION || 
                            appState === AppState.GENERATING_BURMESE;

  return (
    <div className="min-h-screen bg-[#0b0c0f] text-white flex flex-col font-sans">
      <header className="h-20 glass-panel fixed top-0 w-full z-50 flex items-center px-6 md:px-12">
        <div className="max-w-7xl mx-auto w-full flex justify-between items-center">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => window.location.reload()}>
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg">🎞️</div>
            <span className="text-xl font-black">Biscope<span className="text-blue-500">Recap</span></span>
          </div>
          <button onClick={handleReset} className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm border border-white/10 transition-all">New Project</button>
        </div>
      </header>

      <main className="flex-1 pt-32 pb-20 px-4 md:px-12 max-w-7xl mx-auto w-full">
        {errorDetail ? (
          <div className="max-w-2xl mx-auto p-8 rounded-3xl bg-red-900/10 border border-red-500/20 text-center animate-slide-up">
            <h3 className="text-xl font-bold mb-2">{errorDetail.title}</h3>
            <p className="text-gray-400 mb-6">{errorDetail.message}</p>
            <button onClick={() => window.location.reload()} className="px-8 py-3 bg-blue-600 rounded-xl font-bold">Retry</button>
          </div>
        ) : (
          <div className="w-full animate-slide-up">
            {/* Show ResultDisplay if we have a script OR if we are generating AUDIO (since ResultDisplay handles audio UI) */}
            {result?.script ? (
              <ResultDisplay 
                script={result.script}
                audioBase64={result.audioUrl || null}
                generatedTitles={result.generatedTitles || []}
                onRetry={handleReset}
                onGenerateAudio={handleGenerateAudio}
                isAudioGenerating={appState === AppState.GENERATING_AUDIO}
                onScriptChange={(s) => setResult(prev => prev ? ({ ...prev, script: s }) : null)}
              />
            ) : (
              <InputSection 
                onSmartRecap={handleSmartRecap}
                onConvertToBurmese={() => {}} // Deprecated in favor of auto-chain
                isLoading={false} // Deprecated prop
                generatedCaption={null} // Deprecated prop
                isProcessing={isChainProcessing}
                progress={progress}
                stage={processingStage}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default App;