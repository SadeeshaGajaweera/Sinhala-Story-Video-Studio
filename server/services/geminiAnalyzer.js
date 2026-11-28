import axios from 'axios';

/**
 * Robust Sinhala Emotion & Dialogue Story Analyzer powered by Gemini API
 */

const GEMINI_SYSTEM_INSTRUCTION = `
You are an expert Sinhala literary audio director and voice actor specialist.
Your task is to analyze Sinhala stories (such as Adara katha / Romantic stories, Wal katha / Horror / Suspense stories, Keti katha / Short stories, Sad stories, Kids stories).

You must:
1. Segment the story into natural, expressive short segments (each segment should be a natural sentence, clause, or single dialogue line). Do not make segments overly long.
2. Distinguish between 'narration' and 'dialogue'.
3. For dialogue segments, identify who is speaking by looking at context, quotes (“...”, "..."), speaker tags (e.g. "කිව්වා", "කීවාය", "පැවසුවාය", "ඇසුවා", "මිමිනුවා"), character names, pronouns (ඔහු, ඇය), and relationship dynamics.
   Assign "speaker_gender": "male" | "female" | "narrator".
4. Determine the precise emotion of each segment:
   Choose strictly from: ["neutral", "happy", "sad", "romantic", "fearful", "angry", "excited", "tense", "whisper", "crying", "tender"]
5. Set emotional "intensity": integer from 1 (subtle) to 5 (extreme/dramatic).
6. Set "pause_after_ms": integer milliseconds between 200 and 1000 (e.g. 300ms for regular sentences, 500-800ms for dramatic pauses, tender moments, or scene shifts).

Return ONLY a valid JSON array of segment objects adhering to this schema:
[
  {
    "text": "Sinhala segment text",
    "type": "narration" | "dialogue",
    "speaker_gender": "male" | "female" | "narrator",
    "emotion": "neutral" | "happy" | "sad" | "romantic" | "fearful" | "angry" | "excited" | "tense" | "whisper" | "crying" | "tender",
    "intensity": 1,
    "pause_after_ms": 350
  }
]
`;

export async function testGeminiKey(apiKey) {
  if (!apiKey || apiKey.includes('your_gemini_api_key')) {
    return { valid: false, error: 'Key is empty or placeholder' };
  }
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
    const res = await axios.get(url, { timeout: 8000 });
    if (res.status === 200) {
      return { valid: true };
    }
    return { valid: false, error: `HTTP ${res.status}` };
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message;
    return { valid: false, error: msg };
  }
}

export async function analyzeWithGemini(storyText, storyType = 'Auto-detect', customKey = null) {
  const apiKey = customKey || process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.includes('your_gemini_api_key')) {
    console.warn('[Gemini] GEMINI_API_KEY missing or placeholder. Using intelligent fallback analyzer.');
    return fallbackAnalyze(storyText, storyType);
  }

  // Model hierarchy: gemini-2.5-flash -> gemini-2.0-flash -> gemini-1.5-flash
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
  let lastError = null;

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      
      const prompt = `Story genre/type preference: ${storyType}\n\nAnalyze this Sinhala text and segment it for expressive speech synthesis:\n\n${storyText}`;

      const requestBody = {
        contents: [
          {
            parts: [
              { text: GEMINI_SYSTEM_INSTRUCTION },
              { text: prompt }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json"
        }
      };

      const response = await axios.post(url, requestBody, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 30000
      });

      const candidate = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!candidate) {
        throw new Error('Empty response from Gemini API');
      }

      // Parse JSON from candidate (strip markdown fences if present)
      const cleanJson = candidate.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const segments = JSON.parse(cleanJson);

      if (Array.isArray(segments) && segments.length > 0) {
        return sanitizeSegments(segments);
      }
    } catch (err) {
      console.warn(`[Gemini] Model ${model} failed: ${err.message}`);
      lastError = err;
    }
  }

  console.warn(`[Gemini] All models failed (${lastError?.message}). Reverting to fallback Sinhala analyzer.`);
  return fallbackAnalyze(storyText, storyType);
}

/**
 * Ensures all segments have valid required fields and normalized values
 */
function sanitizeSegments(segments) {
  const validEmotions = new Set(['neutral', 'happy', 'sad', 'romantic', 'fearful', 'angry', 'excited', 'tense', 'whisper', 'crying', 'tender']);
  
  return segments.map((seg, idx) => {
    let emotion = (seg.emotion || 'neutral').toLowerCase().trim();
    if (!validEmotions.has(emotion)) emotion = 'neutral';

    let speaker_gender = (seg.speaker_gender || 'narrator').toLowerCase().trim();
    if (!['male', 'female', 'narrator'].includes(speaker_gender)) {
      speaker_gender = seg.type === 'dialogue' ? 'female' : 'narrator';
    }

    let type = (seg.type || 'narration').toLowerCase().trim();
    if (!['narration', 'dialogue'].includes(type)) {
      type = 'narration';
    }

    const intensity = Math.max(1, Math.min(5, Number(seg.intensity) || 3));
    const pause_after_ms = Math.max(100, Math.min(2000, Number(seg.pause_after_ms) || 350));

    return {
      id: `seg_${idx + 1}`,
      text: String(seg.text || '').trim(),
      type,
      speaker_gender,
      emotion,
      intensity,
      pause_after_ms
    };
  }).filter(s => s.text.length > 0);
}

/**
 * Intelligent Sinhala Rule-based Fallback Analyzer
 * Activates when offline, API quota is exceeded, or key is missing.
 */
export function fallbackAnalyze(storyText, storyType = 'Auto-detect') {
  const segments = [];
  // Normalize line breaks
  const rawParagraphs = storyText.split(/\r?\n+/).map(p => p.trim()).filter(Boolean);

  let segIndex = 1;

  for (const para of rawParagraphs) {
    // Regex to capture dialogue in quotes or split by sentence ends (. ! ? “ ” " ')
    const sentenceParts = para.match(/“[^”]+”|"[^"]+"|[^\.!\?]+[\.!\?]?/g) || [para];

    for (let part of sentenceParts) {
      part = part.trim();
      if (!part) continue;

      const isQuote = /^[“"'].*[”"']$/.test(part);
      const type = isQuote ? 'dialogue' : 'narration';

      let speaker_gender = 'narrator';
      if (isQuote) {
        // Look for gender hints
        if (/ඇය|කීවාය|පැවසුවාය|ඇසුවාය|කෙල්ල|තරුණිය|අම්මා|නංගි|අක්කා|දුවේ/i.test(para)) {
          speaker_gender = 'female';
        } else if (/ඔහු|කීවේය|පැවසුවේය|ඇසුවේය|කොල්ලා|තරුණයා|තාත්තා|මල්ලී|අයියා|පුතේ/i.test(para)) {
          speaker_gender = 'male';
        } else {
          // Default dialogue switch
          speaker_gender = (segIndex % 2 === 0) ? 'female' : 'male';
        }
      }

      // Keyword-based emotion detection
      let emotion = 'neutral';
      let intensity = 3;

      if (/ආදර|හදවත|සිප|තුරුලු|ප්‍රේම|ස්නේහ|සුන්දර|මුදු|ආදරෙයි|හිතවතී|රත්තරන්/i.test(part)) {
        emotion = 'romantic';
        intensity = 4;
      } else if (/කඳුළු|හැඬු|වේදනා|මිය|දුක|අහිමි|ශෝක|කම්පා|තනිවු/i.test(part)) {
        emotion = 'sad';
        intensity = 4;
      } else if (/බිය|භීෂණ|අඳුර|සෙවනැල්ල|කෑගැ|භය|තැති|ගැහෙ/i.test(part)) {
        emotion = 'fearful';
        intensity = 4;
      } else if (/තරහ|කෝප|වෛර|ගොරෝසු|කෑගසා|ගැහුවා/i.test(part)) {
        emotion = 'angry';
        intensity = 4;
      } else if (/හිනැහ|සතුට|ප්‍රීති|ජය|නැටු|සිනහ/i.test(part)) {
        emotion = 'happy';
        intensity = 3;
      } else if (/මිමිණ|හඬක් නැතිව|හෙමින්|රහසින්/i.test(part)) {
        emotion = 'whisper';
        intensity = 3;
      } else if (storyType?.toLowerCase().includes('romantic')) {
        emotion = isQuote ? 'romantic' : 'tender';
      } else if (storyType?.toLowerCase().includes('horror') || storyType?.toLowerCase().includes('wal')) {
        emotion = isQuote ? 'tense' : 'fearful';
      } else if (storyType?.toLowerCase().includes('sad')) {
        emotion = 'sad';
      } else if (storyType?.toLowerCase().includes('kids')) {
        emotion = 'happy';
      }

      segments.push({
        id: `seg_${segIndex++}`,
        text: part,
        type,
        speaker_gender,
        emotion,
        intensity,
        pause_after_ms: emotion === 'romantic' || emotion === 'sad' ? 500 : 350
      });
    }
  }

  return segments;
}
