
/**
 * parses a script containing [MM:SS] timestamps and converts it to SRT format.
 */
export const generateSRT = (script: string): string => {
  // Regex to find timestamps like [MM:SS] or [M:SS]
  // Captures the timestamp and the text following it until the next timestamp or end of string
  const regex = /\[(\d{1,2}:\d{2})\]/g;
  
  let match;
  const parts: { time: string; text: string }[] = [];
  let lastIndex = 0;

  while ((match = regex.exec(script)) !== null) {
    const timeStr = match[1]; // "00:15"
    const index = match.index;
    
    // If there was text before this timestamp (and after the previous one), push it
    if (parts.length > 0) {
       const prevPart = parts[parts.length - 1];
       // The text for the previous timestamp ends where this one begins
       // We can refine this by grabbing the substring from lastIndex to index
    }
    
    // Actually, a safer way is to split the string by the regex
    // But we need to keep the delimiters.
    lastIndex = regex.lastIndex;
  }

  // Simpler approach: Split and map
  // Split by timestamp but keep the timestamp
  const rawParts = script.split(/(\[\d{1,2}:\d{2}\])/);
  
  const entries: { start: string; text: string }[] = [];
  
  for (let i = 1; i < rawParts.length; i += 2) {
    const timeTag = rawParts[i]; // [MM:SS]
    const content = rawParts[i + 1] || ""; // Text following it
    
    const cleanTime = timeTag.replace('[', '').replace(']', '');
    entries.push({
      start: cleanTime,
      text: content.trim()
    });
  }

  if (entries.length === 0) {
    // Fallback if no timestamps found: create one big subtitle
    return `1\n00:00:00,000 --> 00:00:10,000\n${script.substring(0, 50)}... (No timestamps found)`;
  }

  let srtOutput = "";
  
  entries.forEach((entry, idx) => {
    const index = idx + 1;
    const startTime = formatSRTTime(entry.start);
    
    // Calculate end time based on next entry or arbitrary duration
    let endTime;
    if (idx < entries.length - 1) {
       endTime = formatSRTTime(entries[idx + 1].start);
    } else {
       // Last entry, add 5 seconds
       endTime = addSecondsToSRTTime(startTime, 5);
    }

    // Clean text: remove newlines that might break SRT or just keep them
    const text = entry.text.replace(/\n+/g, ' ');

    if (text.length > 0) {
        srtOutput += `${index}\n${startTime} --> ${endTime}\n${text}\n\n`;
    }
  });

  return srtOutput;
};

// Converts "MM:SS" to "HH:MM:SS,ms"
const formatSRTTime = (mm_ss: string): string => {
  const parts = mm_ss.split(':');
  let mins = parseInt(parts[0], 10);
  let secs = parseInt(parts[1], 10);
  
  let hours = 0;
  if (mins >= 60) {
    hours = Math.floor(mins / 60);
    mins = mins % 60;
  }

  const hh = hours.toString().padStart(2, '0');
  const mm = mins.toString().padStart(2, '0');
  const ss = secs.toString().padStart(2, '0');
  
  return `${hh}:${mm}:${ss},000`;
};

const addSecondsToSRTTime = (srtTime: string, secondsToAdd: number): string => {
   // srtTime format: 00:00:00,000
   const [time, ms] = srtTime.split(',');
   const [h, m, s] = time.split(':').map(Number);
   
   let totalSeconds = h * 3600 + m * 60 + s + secondsToAdd;
   
   const newH = Math.floor(totalSeconds / 3600);
   totalSeconds %= 3600;
   const newM = Math.floor(totalSeconds / 60);
   const newS = totalSeconds % 60;

   const hh = newH.toString().padStart(2, '0');
   const mm = newM.toString().padStart(2, '0');
   const ss = newS.toString().padStart(2, '0');

   return `${hh}:${mm}:${ss},${ms}`;
};
