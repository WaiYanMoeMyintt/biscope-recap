import React, { useState, useRef, useEffect } from 'react';
import { ProcessingStage } from '../types.ts';

interface InputSectionProps {
  onSmartRecap: (file: File, duration: number) => void;
  isProcessing: boolean;
  progress: number;
  stage: ProcessingStage;
}

const MAX_SIZE_MB = 600;

const STAGE_LABELS: Record<string, string> = {
  'analyzing_video': 'Analyzing Visuals & Narrative Context...',
  'generating_english': 'Drafting English Recap Script...',
  'adapting_burmese': 'Adapting Cinematic Burmese Script...',
  'generating_titles': 'Optimizing Viral Headlines...',
  'uploading': 'Uploading Media...',
  'idle': 'Ready'
};

const STAGE_TIMES: Record<string, string> = {
  'analyzing_video': '~20s',
  'generating_english': '~15s',
  'adapting_burmese': '~15s',
  'generating_titles': '~5s'
};

const InputSection: React.FC<InputSectionProps> = ({ 
  onSmartRecap, 
  isProcessing,
  progress,
  stage
}) => {
  const [fileInput, setFileInput] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [mediaDuration, setMediaDuration] = useState<number>(0);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => { if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl); };
  }, [filePreviewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const sizeMB = file.size / (1024 * 1024);
      if (sizeMB > MAX_SIZE_MB) {
        setValidationError(`File too large (${sizeMB.toFixed(1)}MB). Max 600MB.`);
        return;
      }
      setFileInput(file);
      setFilePreviewUrl(URL.createObjectURL(file));
      setValidationError(null);
    }
  };

  const handleMetadataLoaded = (e: React.SyntheticEvent<HTMLVideoElement | HTMLAudioElement>) => {
    setMediaDuration(e.currentTarget.duration);
  };

  const isAudio = fileInput?.type.includes('audio') || fileInput?.name.toLowerCase().endsWith('.mp3');

  return (
    <div className="w-full glass-panel rounded-3xl p-6 md:p-10 shadow-2xl relative overflow-hidden animate-slide-up transition-all duration-300">
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/10 rounded-full blur-[80px] pointer-events-none transform translate-x-1/2 -translate-y-1/2"></div>

      {isProcessing ? (
        <div className="flex flex-col items-center justify-center min-h-[350px] md:min-h-[400px] animate-fade-in w-full max-w-2xl mx-auto py-8">
           <div className="relative w-24 h-24 md:w-32 md:h-32 mb-8 transition-all duration-300">
              {/* Added viewBox to ensure SVG scales correctly via CSS classes */}
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 112 112">
                 <circle cx="56" cy="56" r="50" stroke="currentColor" strokeWidth="6" fill="transparent" className="text-gray-700" />
                 <circle cx="56" cy="56" r="50" stroke="currentColor" strokeWidth="6" fill="transparent" className="text-blue-500 transition-all duration-300" strokeDasharray="314" strokeDashoffset={314 - (314 * progress) / 100} strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-xl md:text-2xl font-black text-white">
                {Math.round(progress)}%
              </div>
           </div>

           <h3 className="text-lg md:text-2xl font-bold text-white mb-2 text-center animate-pulse px-4">
             {STAGE_LABELS[stage] || 'Processing...'}
           </h3>
           <p className="text-gray-400 mb-8 text-xs md:text-sm font-mono bg-black/30 px-3 py-1 rounded-full">
              Estimated wait: {STAGE_TIMES[stage] || 'Calculating...'}
           </p>

           <div className="w-full bg-black/30 rounded-xl p-4 border border-white/5 space-y-3">
              <div className={`flex items-center gap-3 ${['analyzing_video', 'generating_english', 'adapting_burmese', 'generating_titles'].includes(stage) ? 'text-white' : 'text-gray-600'}`}>
                 <div className={`w-2.5 h-2.5 md:w-3 md:h-3 flex-shrink-0 rounded-full ${['analyzing_video'].includes(stage) ? 'bg-blue-500 animate-ping' : progress > 20 ? 'bg-green-500' : 'bg-gray-700'}`}></div>
                 <span className="text-xs md:text-sm font-medium">1. Analyzing Video & Context</span>
              </div>
              <div className={`flex items-center gap-3 ${['generating_english', 'adapting_burmese', 'generating_titles'].includes(stage) ? 'text-white' : 'text-gray-600'}`}>
                 <div className={`w-2.5 h-2.5 md:w-3 md:h-3 flex-shrink-0 rounded-full ${['generating_english'].includes(stage) ? 'bg-blue-500 animate-ping' : progress > 50 ? 'bg-green-500' : 'bg-gray-700'}`}></div>
                 <span className="text-xs md:text-sm font-medium">2. Drafting English Story Arc</span>
              </div>
              <div className={`flex items-center gap-3 ${['adapting_burmese', 'generating_titles'].includes(stage) ? 'text-white' : 'text-gray-600'}`}>
                 <div className={`w-2.5 h-2.5 md:w-3 md:h-3 flex-shrink-0 rounded-full ${['adapting_burmese'].includes(stage) ? 'bg-blue-500 animate-ping' : progress > 80 ? 'bg-green-500' : 'bg-gray-700'}`}></div>
                 <span className="text-xs md:text-sm font-medium">3. Producing Burmese Recap</span>
              </div>
              <div className={`flex items-center gap-3 ${['generating_titles'].includes(stage) ? 'text-white' : 'text-gray-600'}`}>
                 <div className={`w-2.5 h-2.5 md:w-3 md:h-3 flex-shrink-0 rounded-full ${['generating_titles'].includes(stage) ? 'bg-blue-500 animate-ping' : progress >= 95 ? 'bg-green-500' : 'bg-gray-700'}`}></div>
                 <span className="text-xs md:text-sm font-medium">4. Optimizing Viral Metadata</span>
              </div>
           </div>
        </div>
      ) : (
        <div className="w-full">
          {!fileInput ? (
            <div 
              className="w-full h-64 md:h-80 rounded-2xl border-2 border-dashed border-white/10 hover:border-blue-500/50 hover:bg-white/5 transition-all cursor-pointer flex flex-col items-center justify-center group/upload"
              onClick={() => fileInputRef.current?.click()}
            >
              <input type="file" accept=".mp4,.mov,.mp3" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
              <div className="text-center transition-transform group-hover/upload:scale-105">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4 mx-auto text-gray-400 group-hover/upload:text-white">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                </div>
                <p className="text-lg font-bold text-white mb-2">Tap to Upload Media</p>
                <p className="text-sm text-gray-500">MP4, MOV, or MP3 (Max 600MB, &lt; 10 mins)</p>
                {validationError && <p className="text-red-400 mt-2 text-sm font-bold">{validationError}</p>}
              </div>
            </div>
          ) : (
            <div className="w-full">
              <div className={`relative rounded-2xl overflow-hidden bg-black/50 border border-white/10 mb-6 ${isAudio ? 'p-10' : 'aspect-video'}`}>
                {isAudio ? (
                  <div className="text-center">
                    <div className="text-4xl mb-4">🎵</div>
                    <audio src={filePreviewUrl!} controls className="w-full" onLoadedMetadata={handleMetadataLoaded} />
                  </div>
                ) : (
                  <video src={filePreviewUrl!} controls className="w-full h-full object-contain" onLoadedMetadata={handleMetadataLoaded} />
                )}
                <button onClick={() => setFileInput(null)} className="absolute top-4 right-4 bg-black/60 p-2 rounded-full hover:bg-red-600 transition-colors">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <button
                onClick={() => onSmartRecap(fileInput, mediaDuration)}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 py-4 rounded-xl font-black text-lg shadow-lg transition-all transform hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-3"
              >
                <span>✨</span> Generate Smart Recap
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default InputSection;