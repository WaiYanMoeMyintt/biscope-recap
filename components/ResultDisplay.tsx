import React, { useEffect, useState, useRef, useMemo } from 'react';
import { base64ToUint8Array, pcmToWavBlob } from '../utils/audioHelper.ts';
import { generateSRT } from '../utils/exportHelper.ts';

interface ResultDisplayProps {
  script: string;
  audioBase64: string | null;
  generatedTitles: string[];
  onRetry: () => void;
  onGenerateAudio: (script: string, voiceName: string) => void;
  isAudioGenerating: boolean;
  onScriptChange: (newScript: string) => void;
}

interface ScriptSegment {
  time: number;
  text: string;
}

interface VoiceOption {
  id: string;
  label: string;
  desc: string;
}

const VOICES: Record<'male' | 'female', VoiceOption[]> = {
  male: [
    { id: 'Fenrir', label: 'Epic', desc: 'Deep & Cinematic' },
    { id: 'Puck', label: 'Energetic', desc: 'Fast Paced' },
    { id: 'Charon', label: 'Narrator', desc: 'Steady & Calm' }
  ],
  female: [
    { id: 'Kore', label: 'Classic', desc: 'Balanced Tone' },
    { id: 'Zephyr', label: 'Soft', desc: 'Gentle & Smooth' }
  ]
};

const Avatar: React.FC<{ gender: 'male' | 'female'; isPlaying: boolean; accent: string }> = ({ gender, isPlaying, accent }) => {
  const color = gender === 'male' ? 'from-blue-600 to-blue-400' : 'from-cyan-600 to-cyan-400';
  const glow = gender === 'male' ? 'shadow-blue-500/50' : 'shadow-cyan-500/50';

  return (
    <div className={`relative w-28 h-28 md:w-36 md:h-36 rounded-full border-4 border-[#1a1a20] shadow-2xl flex items-center justify-center bg-gray-900 transition-all duration-500 ${isPlaying ? `shadow-[0_0_30px_rgba(0,0,0,0)] ${glow} scale-105` : ''}`}>
      {isPlaying && (
        <div className={`absolute inset-0 rounded-full bg-gradient-to-r ${color} opacity-20 animate-ping`}></div>
      )}
      
      <div className={`w-full h-full rounded-full bg-gradient-to-br ${color} opacity-90 flex items-center justify-center overflow-hidden relative p-4`}>
        {gender === 'male' ? (
          <svg viewBox="0 0 24 24" className="w-full h-full text-white/90 drop-shadow-md" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/>
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="w-full h-full text-white/90 drop-shadow-md" fill="currentColor">
            <path d="M12 2c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm9 7h-6v13h-2v-6h-2v6H9V9H3V7h18v2z"/>
            <circle cx="12" cy="4" r="2"/>
            <path d="M12 6c-1.1 0-2 .9-2 2v7h2v5h2v-5h2V8c0-1.1-.9-2-2-2z"/>
          </svg>
        )}
        
        {isPlaying && (
            <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1">
                {[1, 2, 3, 4].map(i => (
                    <div key={i} className="w-1 h-3 bg-white/50 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.1}s` }}></div>
                ))}
            </div>
        )}
        
        <div className="absolute top-2 text-[7px] font-black text-white/40 uppercase tracking-[0.3em] text-center w-full">
           {accent}
        </div>
      </div>
    </div>
  );
};

const AudioGenerationVisualizer: React.FC<{ progress: number; message: string }> = ({ progress, message }) => {
  return (
    <div className="w-full h-48 flex flex-col items-center justify-center relative overflow-hidden rounded-2xl bg-[#0f1014] border border-blue-500/20">
      <div className="absolute inset-0 bg-blue-900/5"></div>
      
      {/* Waveform Animation */}
      <div className="flex items-center gap-1 h-12 mb-6">
        {[...Array(20)].map((_, i) => (
          <div 
            key={i} 
            className="w-1.5 bg-blue-500 rounded-full animate-pulse" 
            style={{ 
              height: `${Math.random() * 100}%`,
              animationDelay: `${i * 0.05}s`,
              animationDuration: '0.8s',
              opacity: progress > 5 ? 1 : 0.2
            }}
          ></div>
        ))}
      </div>

      <div className="w-3/4 max-w-sm relative z-10">
        <div className="flex justify-between text-xs font-mono text-blue-400 mb-2 font-bold uppercase tracking-wider">
           <span>{message}</span>
           <span>{Math.round(progress)}%</span>
        </div>
        <div className="w-full bg-gray-800 rounded-full h-1.5 overflow-hidden shadow-inner border border-white/5 relative">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent w-full animate-shimmer"></div>
            <div 
              className="bg-gradient-to-r from-blue-600 to-cyan-400 h-full rounded-full transition-all duration-300 shadow-[0_0_10px_rgba(59,130,246,0.5)]" 
              style={{ width: `${progress}%` }}
            ></div>
        </div>
      </div>

      <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer {
          animation: shimmer 2s infinite linear;
        }
      `}</style>
    </div>
  );
};

const ResultDisplay: React.FC<ResultDisplayProps> = ({ 
  script, 
  audioBase64, 
  generatedTitles,
  onRetry, 
  onGenerateAudio, 
  isAudioGenerating,
  onScriptChange 
}) => {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [editableScript, setEditableScript] = useState(script);
  const [selectedGender, setSelectedGender] = useState<'male' | 'female'>('male');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('Fenrir');
  
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("Initializing...");

  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [copiedTitleIndex, setCopiedTitleIndex] = useState<number | null>(null);

  const activeSegmentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Reset voice selection when gender changes
    const defaultVoice = VOICES[selectedGender][0].id;
    setSelectedVoiceId(defaultVoice);
  }, [selectedGender]);

  useEffect(() => {
    setEditableScript(script);
  }, [script]);

  useEffect(() => {
    const timer = setTimeout(() => {
        if (editableScript !== script) {
            onScriptChange(editableScript);
        }
    }, 1000);
    return () => clearTimeout(timer);
  }, [editableScript, script, onScriptChange]);

  const scriptSegments: ScriptSegment[] = useMemo(() => {
    const regex = /\[(\d{1,2}:\d{2})\]/g;
    const parts = editableScript.split(/(\[\d{1,2}:\d{2}\])/);
    const segments: ScriptSegment[] = [];
    
    let currentTs = 0;
    
    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (regex.test(part)) {
            const timeStr = part.replace('[', '').replace(']', '');
            const [m, s] = timeStr.split(':').map(Number);
            currentTs = m * 60 + s;
        } else if (part.trim().length > 0) {
            segments.push({
                time: currentTs,
                text: part.trim()
            });
        }
    }
    return segments;
  }, [editableScript]);

  const activeSegmentIndex = useMemo(() => {
     let index = 0;
     for (let i = 0; i < scriptSegments.length; i++) {
         if (currentTime >= scriptSegments[i].time) {
             index = i;
         } else {
             break;
         }
     }
     return index;
  }, [currentTime, scriptSegments]);

  useEffect(() => {
      if (isPlaying && activeSegmentRef.current) {
          activeSegmentRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
  }, [activeSegmentIndex, isPlaying]);


  useEffect(() => {
    if (audioBase64) {
      const pcmData = base64ToUint8Array(audioBase64);
      const wavBlob = pcmToWavBlob(pcmData, 24000);
      const url = URL.createObjectURL(wavBlob);
      setAudioUrl(url);
      setIsPlaying(false);
      setCurrentTime(0);
      return () => URL.revokeObjectURL(url);
    } else {
      setAudioUrl(null);
    }
  }, [audioBase64]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isAudioGenerating) {
      setProgress(0);
      const messages = ["Calibrating Voice Model...", "Synthesizing Speech...", "Applying Audio Filters...", "Mastering Output..."];
      let msgIndex = 0;
      setProgressMessage(messages[0]);
      
      interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 98) return prev;
          const remaining = 100 - prev;
          const increment = Math.max(0.1, remaining * 0.03); 
          if (prev > 20 && msgIndex === 0) { msgIndex = 1; setProgressMessage(messages[1]); }
          if (prev > 55 && msgIndex === 1) { msgIndex = 2; setProgressMessage(messages[2]); }
          if (prev > 80 && msgIndex === 2) { msgIndex = 3; setProgressMessage(messages[3]); }
          return prev + increment;
        });
      }, 100);
    } else {
      setProgress(100);
    }
    return () => clearInterval(interval);
  }, [isAudioGenerating]);

  const handleDownloadScript = () => {
    const blob = new Blob([editableScript], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'biscope_script.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSRT = () => {
    const srtContent = generateSRT(editableScript);
    const blob = new Blob([srtContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'biscope_subtitles.srt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAudio = () => {
    if (!audioBase64) return;
    const pcmData = base64ToUint8Array(audioBase64);
    const wavBlob = pcmToWavBlob(pcmData, 24000);
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `biscope_${selectedGender}_${selectedVoiceId}.wav`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyTitle = (title: string, index: number) => {
      navigator.clipboard.writeText(title);
      setCopiedTitleIndex(index);
      setTimeout(() => setCopiedTitleIndex(null), 2000);
  };

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const handleSpeedChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const speed = parseFloat(e.target.value);
    setPlaybackRate(speed);
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vol = parseFloat(e.target.value);
    setVolume(vol);
    if (audioRef.current) {
      audioRef.current.volume = vol;
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const selectedVoiceLabel = VOICES[selectedGender].find(v => v.id === selectedVoiceId)?.label || 'Classic';

  return (
    <div className="w-full flex flex-col gap-8 animate-slide-up pb-10">
      
      <div className="flex flex-col lg:grid lg:grid-cols-2 gap-8">
        {/* Editor Panel */}
        <div className="glass-panel rounded-3xl p-1 flex flex-col h-[500px] lg:h-[650px] shadow-2xl relative">
            <div className="bg-black/20 rounded-t-[22px] px-4 md:px-6 py-4 flex justify-between items-center border-b border-white/5">
                <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-blue-500 animate-pulse' : 'bg-gray-600'}`}></div>
                    <h3 className="text-xs md:text-sm font-bold text-gray-300 uppercase tracking-widest">
                        {isPlaying ? 'Biscope Live View' : 'Script Editor'}
                    </h3>
                </div>
                <div className="flex gap-2">
                    <button onClick={handleDownloadSRT} className="text-xs font-bold text-gray-400 hover:text-white flex items-center gap-1 transition-colors bg-white/5 px-3 py-1.5 rounded-full border border-white/10">SRT</button>
                    <button onClick={handleDownloadScript} className="text-xs font-bold text-gray-400 hover:text-white flex items-center gap-1 transition-colors bg-white/5 px-3 py-1.5 rounded-full border border-white/10">TXT</button>
                </div>
            </div>
            
            <div className="flex-1 relative bg-[#15151a] overflow-hidden">
                {isPlaying ? (
                    <div className="w-full h-full overflow-y-auto p-6 md:p-8 custom-scrollbar">
                        {scriptSegments.length > 0 ? (
                           scriptSegments.map((seg, idx) => (
                            <div 
                                key={idx} 
                                ref={idx === activeSegmentIndex ? activeSegmentRef : null}
                                className={`mb-4 transition-all duration-300 font-burmese text-lg md:text-xl leading-loose ${
                                    idx === activeSegmentIndex 
                                        ? 'text-white opacity-100 font-medium' 
                                        : 'text-gray-500 opacity-30 scale-95'
                                }`}
                            >
                                <span className="text-[10px] font-mono text-blue-500 mr-2 opacity-50 block md:inline mb-1 md:mb-0">[{formatTime(seg.time)}]</span>
                                {seg.text}
                            </div>
                           ))
                        ) : (
                          <div className="text-gray-500 text-center mt-20">Syncing with media...</div>
                        )}
                        <div className="h-32"></div>
                    </div>
                ) : (
                    <textarea 
                        value={editableScript}
                        onChange={(e) => setEditableScript(e.target.value)}
                        className="w-full h-full bg-transparent text-gray-300 font-burmese text-base md:text-lg leading-loose p-4 md:p-6 border-none focus:ring-0 resize-none custom-scrollbar outline-none"
                        placeholder="Narration script will appear here..."
                    />
                )}
                
                <div className="absolute bottom-4 right-6 flex items-center gap-4 bg-black/50 px-2 py-1 rounded-md backdrop-blur-sm pointer-events-none">
                    <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">
                    BiscopeRecap Narrative • {editableScript.length} chars
                    </span>
                </div>
            </div>
        </div>

        {/* Audio Studio Panel */}
        <div className="glass-panel rounded-3xl p-6 md:p-8 flex flex-col justify-between relative overflow-hidden h-auto min-h-[500px] lg:h-[650px] shadow-2xl">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full blur-[60px] transform translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
            
            <div className="relative z-10 w-full">
                <div className="flex items-center gap-2 mb-4">
                    <span className="text-xl">🎙️</span>
                    <h3 className="text-xl font-bold text-white">Biscope Voice Studio</h3>
                </div>
                
                {/* Gender Toggle */}
                <div className="flex bg-black/40 p-1 rounded-xl mb-3 border border-white/5 w-full">
                    <button 
                        onClick={() => setSelectedGender('male')}
                        disabled={isAudioGenerating || isPlaying}
                        className={`flex-1 py-2 md:py-3 px-2 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center justify-center gap-2 ${selectedGender === 'male' ? 'bg-blue-600/20 text-blue-400 shadow-lg border border-blue-500/20' : 'text-gray-500 hover:text-gray-300'} disabled:opacity-50`}
                    >
                        <span>👨</span> Male
                    </button>
                    <button 
                        onClick={() => setSelectedGender('female')}
                        disabled={isAudioGenerating || isPlaying}
                        className={`flex-1 py-2 md:py-3 px-2 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center justify-center gap-2 ${selectedGender === 'female' ? 'bg-cyan-600/20 text-cyan-400 shadow-lg border border-cyan-500/20' : 'text-gray-500 hover:text-gray-300'} disabled:opacity-50`}
                    >
                        <span>👩</span> Female
                    </button>
                </div>

                {/* Accent/Voice Selector */}
                <div className="flex gap-2 mb-4 overflow-x-auto pb-2 custom-scrollbar">
                   {VOICES[selectedGender].map(voice => (
                      <button
                        key={voice.id}
                        onClick={() => setSelectedVoiceId(voice.id)}
                        disabled={isAudioGenerating || isPlaying}
                        className={`flex-shrink-0 px-4 py-2 rounded-lg border text-xs font-bold transition-all flex flex-col items-start min-w-[100px] ${
                           selectedVoiceId === voice.id 
                           ? `bg-white/10 border-${selectedGender === 'male' ? 'blue' : 'cyan'}-500/50 text-white`
                           : 'bg-transparent border-white/10 text-gray-500 hover:bg-white/5'
                        } disabled:opacity-50`}
                      >
                         <span>{voice.label}</span>
                         <span className="text-[9px] font-normal opacity-70">{voice.desc}</span>
                      </button>
                   ))}
                </div>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center relative z-10 w-full py-4">
                <Avatar gender={selectedGender} isPlaying={isPlaying} accent={selectedVoiceLabel} />

                <div className="mt-6 mb-6 h-6 w-full text-center">
                    {isAudioGenerating ? (
                        null // Visualizer handles message
                    ) : isPlaying ? (
                        <p className="text-xs font-mono text-blue-400">Broadcasting • {playbackRate}x</p>
                    ) : audioUrl ? (
                         <p className="text-xs font-mono text-gray-500">Audio Prepared</p>
                    ) : null}
                </div>
            
                {audioUrl && !isAudioGenerating ? (
                    <div className="w-full mt-2 space-y-4 animate-fade-in relative z-10 bg-black/20 p-4 rounded-2xl border border-white/5">
                    <audio ref={audioRef} src={audioUrl} onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoadedMetadata} onEnded={handleEnded} />

                    <div className="flex items-center gap-3 text-xs font-mono text-gray-400">
                        <span className="w-8 text-right">{formatTime(currentTime)}</span>
                        <input type="range" min="0" max={duration || 0} step="0.1" value={currentTime} onChange={handleSeek} className="flex-1 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:rounded-full" />
                        <span className="w-8">{formatTime(duration)}</span>
                    </div>

                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                            <div className="flex flex-col gap-1 w-full sm:w-28 group/speed">
                                <div className="flex justify-between text-[9px] text-gray-500 font-bold uppercase">
                                    <span>Pace</span>
                                    <span>{playbackRate.toFixed(1)}x</span>
                                </div>
                                <input type="range" min="0.5" max="2.0" step="0.1" value={playbackRate} onChange={handleSpeedChange} className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer" />
                            </div>

                            <button onClick={togglePlay} className="w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center hover:bg-blue-500 transition-all shadow-xl shadow-blue-900/20">
                            {isPlaying ? (
                                <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/></svg>
                            ) : (
                                <svg className="w-6 h-6 fill-current translate-x-0.5" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                            )}
                            </button>

                            <div className="flex items-center gap-2 w-full sm:w-28 group/vol justify-center sm:justify-end">
                                <svg className="w-4 h-4 text-gray-400" fill="currentColor" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>
                                <input type="range" min="0" max="1" step="0.1" value={volume} onChange={handleVolumeChange} className="w-20 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer" />
                            </div>
                        </div>
                        
                        <div className="flex justify-center gap-3 border-t border-white/5 pt-4">
                            <button onClick={handleDownloadAudio} className="text-xs font-bold text-white bg-white/5 hover:bg-white/10 px-4 py-2 rounded-full transition-all flex items-center gap-2">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                                Download Audio
                            </button>
                            <button onClick={() => onGenerateAudio(editableScript, selectedVoiceId)} className="text-xs font-bold text-blue-400 hover:text-blue-300 px-4 py-2 rounded-full border border-blue-500/20 hover:border-blue-500/50 transition-all flex items-center gap-2">
                                Regenerate
                            </button>
                        </div>
                    </div>
                </div>
                ) : (
                    <div className="mt-8 text-center relative z-10 w-full max-w-sm mx-auto">
                    {isAudioGenerating ? (
                        <AudioGenerationVisualizer progress={progress} message={progressMessage} />
                    ) : (
                        <button 
                            onClick={() => onGenerateAudio(editableScript, selectedVoiceId)}
                            className="bg-blue-600 text-white hover:bg-blue-500 font-bold py-3 px-10 rounded-full shadow-[0_0_20px_rgba(59,130,246,0.3)] transition-all transform hover:scale-105 active:scale-95"
                        >
                            Synthesize Narration
                        </button>
                    )}
                    </div>
                )}
            </div>
        </div>
      </div>

      {generatedTitles && generatedTitles.length > 0 && (
         <div className="glass-panel rounded-3xl p-6 md:p-8 animate-slide-up shadow-2xl bg-gradient-to-b from-[#15151a] to-[#0b0c0f]">
            <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-xl shadow-lg">⚡</div>
                <div>
                   <h3 className="text-xl font-bold text-white">Viral Headlines Engine</h3>
                   <p className="text-sm text-gray-400">Optimized for BiscopeRecap broadcasting.</p>
                </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {generatedTitles.map((title, idx) => (
                    <div 
                        key={idx} 
                        onClick={() => handleCopyTitle(title, idx)}
                        className="group relative bg-[#1e1e24] border border-white/5 hover:border-blue-500/50 rounded-2xl p-6 cursor-pointer transition-all duration-300 hover:-translate-y-1 shadow-lg"
                    >
                        <div className="flex justify-between items-start mb-2">
                            <span className="text-[9px] font-bold text-gray-600 uppercase tracking-widest group-hover:text-blue-500">Option #{idx + 1}</span>
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                <span className="text-[9px] font-bold text-white bg-blue-600 px-2 py-0.5 rounded-full">COPY</span>
                            </div>
                        </div>
                        <p className="font-burmese text-lg font-medium leading-relaxed text-gray-200 group-hover:text-white transition-colors">{title}</p>
                        {copiedTitleIndex === idx && (
                             <div className="absolute inset-0 bg-blue-600/90 rounded-2xl flex items-center justify-center animate-fade-in z-20 backdrop-blur-sm">
                                <span className="font-extrabold text-white text-lg flex items-center gap-2">✅ COPIED</span>
                             </div>
                        )}
                    </div>
                ))}
            </div>
         </div>
      )}
    </div>
  );
};

export default ResultDisplay;