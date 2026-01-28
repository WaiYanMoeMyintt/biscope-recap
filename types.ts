
export enum AppState {
  IDLE = 'IDLE',
  GENERATING_CAPTION = 'GENERATING_CAPTION',
  CAPTION_READY = 'CAPTION_READY',
  GENERATING_BURMESE = 'GENERATING_BURMESE',
  SCRIPT_REVIEW = 'SCRIPT_REVIEW',
  GENERATING_AUDIO = 'GENERATING_AUDIO',
  GENERATING_THUMBNAIL = 'GENERATING_THUMBNAIL',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR'
}

export interface RecapResult {
  originalTranscript?: string;
  script: string;
  audioUrl?: string;
  thumbnailBase64?: string;
  generatedTitles?: string[];
}

export interface ProcessingError {
  message: string;
}

export type ActiveTab = 'video' | 'thumbnail';

export type ProcessingStage = 
  | 'idle'
  | 'uploading'
  | 'analyzing_video'
  | 'generating_english'
  | 'adapting_burmese'
  | 'generating_titles'
  | 'synthesizing_audio'
  | 'rendering_thumbnail';
