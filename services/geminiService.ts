import { GoogleGenAI, Modality, Type } from "@google/genai";
import { fileToGenerativePart } from "../utils/audioHelper.ts";

const MODEL_NAME = "gemini-3-flash-preview"; 
const TTS_MODEL_NAME = "gemini-2.5-flash-preview-tts";
const IMAGE_MODEL_NAME = "gemini-2.5-flash-image";

function chunkText(text: string, maxLength: number = 300): string[] {
  const chunks: string[] = [];
  const sentences = text.split(/([။!?\n])/); 
  let currentChunk = "";
  for (const part of sentences) {
    if ((currentChunk + part).length > maxLength) {
      if (currentChunk.trim()) chunks.push(currentChunk.trim());
      currentChunk = part;
    } else {
      currentChunk += part;
    }
  }
  if (currentChunk.trim()) chunks.push(currentChunk.trim());
  return chunks;
}

function concatenateArrayBuffers(buffers: ArrayBuffer[]): ArrayBuffer {
    let totalLength = 0;
    for (const buffer of buffers) totalLength += buffer.byteLength;
    const result = new Uint8Array(totalLength);
    let offset = 0;
    for (const buffer of buffers) {
        result.set(new Uint8Array(buffer), offset);
        offset += buffer.byteLength;
    }
    return result.buffer;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
}

/**
 * Generates a comprehensive English recap script from video.
 * Handles both videos with existing narration (transcription) 
 * and raw videos (visual analysis).
 */
export const generateEnglishRecap = async (file: File): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key is missing.");
  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = `You are an expert Video Content Analyst and Storyteller. 
  Your task is to watch the video and generate a comprehensive English Recap Script.

  SCENARIO HANDLING:
  1. IF SPEECH EXISTS: Transcribe the dialogue/narration accurately.
  2. IF RAW FOOTAGE (NO SPEECH): You MUST analyze the visual action, identifying characters, plot points, and emotional beats. Write a compelling narration script describing the story unfolding on screen.
  
  OUTPUT REQUIREMENTS:
  - Create a cohesive, story-driven narrative (not just a list of shots).
  - Include [MM:SS] timestamps at every scene transition or major plot point.
  - Capture the mood and tone of the video.
  - If mixing dialogue and visual description, distinguish them clearly.
  `;

  try {
    const mediaPart = await fileToGenerativePart(file);
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [
          mediaPart,
          { text: "Generate a detailed English movie recap script for this video. Focus on the narrative arc." }
        ]
      },
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.4 
      }
    });
    return response.text || "";
  } catch (error) {
    console.error("English Generation Error:", error);
    throw error;
  }
};

/**
 * Legacy export for compatibility, redirects to new robust function
 */
export const generateVideoCaption = generateEnglishRecap;

export const convertTranscriptToBurmese = async (englishScript: string, videoDuration: number): Promise<string> => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) throw new Error("API Key is missing.");
    const ai = new GoogleGenAI({ apiKey });

    const systemInstruction = `You are a Professional Burmese Movie Recap Narrator.
    
    Task: Adapt the provided English script into a high-quality, cinematic Burmese Recap Script.
    
    CRITICAL RULES:
    1. NO LITERAL TRANSLATION: Do not translate sentence-by-sentence. Read the English scene, understand the context, and retell it in natural, dramatic Burmese (Narrative Style).
    2. ENGAGEMENT: Use hook phrases like 'ဒီလိုနဲ့...' (And so...), 'မထင်မှတ်ထားတဲ့အခြေအနေမှာ...' (In an unexpected turn...), 'နောက်ဆုံးတော့...' (Finally...).
    3. FLOW: The script must sound like a professional YouTuber narrating a movie. Smooth, fast-paced, and exciting.
    4. SYNC: Retain the [MM:SS] timestamps from the English script, placing them accurately to match the Burmese narration flow.
    5. CLARITY: Use clear, spoken-style Burmese (not overly formal literary style).

    Input: English Recap Script.
    Output: Burmese Cinematic Recap Script with timestamps.`;

    try {
        const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: { parts: [{ text: `Adapt this English story into Burmese:\n\n${englishScript}` }] },
            config: { systemInstruction, temperature: 0.7 }
        });
        return response.text || "";
    } catch (error) {
        console.error("Burmese Conversion Error:", error);
        throw error;
    }
};

export const generateViralTitles = async (script: string): Promise<string[]> => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) throw new Error("API Key is missing.");
    const ai = new GoogleGenAI({ apiKey });
    try {
      // Fixed: Interpolated the actual script into the prompt
      const prompt = `Analyze the following Burmese movie recap script and generate 6 viral, click-bait style Burmese YouTube titles strictly based on the story provided.
      
      Script Context:
      ${script.substring(0, 5000)}... (truncated for context)

      Requirements:
      1. MUST be in Burmese.
      2. Must relate directly to the plot twists in the script.
      3. High emotion, curiosity gap.
      4. Output JSON array of strings.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts: [{ text: prompt }] },
        config: {
            responseMimeType: "application/json",
            responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } }
        }
      });
      return JSON.parse(response.text || "[]");
    } catch (error) {
      return ["သည်းထိတ်ရင်ဖို ဇာတ်လမ်းကောင်း", "မထင်မှတ်ထားတဲ့ အဆုံးသတ်", "ကြည့်ပြီးရင် မမေ့နိုင်တဲ့ ဇာတ်ကား"];
    }
};

export const generateAudioFromScript = async (script: string, voiceName: string): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key is missing.");
  const ai = new GoogleGenAI({ apiKey });
  
  // Ensure we have a valid voice name, defaulting to Fenrir if something goes wrong
  const selectedVoice = voiceName || 'Fenrir';

  try {
    const cleanScript = script.replace(/\[\d{1,2}:\d{2}\]/g, '').trim();
    const chunks = chunkText(cleanScript, 400); 
    const audioBuffers: ArrayBuffer[] = [];

    for (const chunk of chunks) {
        if (!chunk.trim()) continue;
        const response = await ai.models.generateContent({
            model: TTS_MODEL_NAME,
            contents: { parts: [{ text: chunk }] },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } }
                }
            }
        });
        const base64Data = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Data) {
            const binaryString = atob(base64Data);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
            audioBuffers.push(bytes.buffer);
        }
    }
    return arrayBufferToBase64(concatenateArrayBuffers(audioBuffers));
  } catch (error) {
    throw error;
  }
};

export const generateThumbnailFromScript = async (script: string): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key is missing.");
  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await ai.models.generateContent({
      model: IMAGE_MODEL_NAME,
      contents: { parts: [{ text: `Cinematic YouTube thumbnail for a movie recap. Based on this story context: ${script.substring(0, 300)}. High contrast, emotional face, 4k, hyper-realistic.` }] }
    });
    
    for (const candidate of response.candidates || []) {
      for (const part of candidate.content.parts || []) {
        if (part.inlineData) return part.inlineData.data;
      }
    }
    throw new Error("No image generated.");
  } catch (error) {
    console.error(error);
    throw error;
  }
};