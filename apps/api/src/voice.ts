/**
 * Voice → text on the server, for browsers without their own speech engine
 * (Firefox, some installed PWAs). The app records a short clip, the API
 * sends it to Groq's Whisper model and returns the text. The app then
 * parses the sentence the same way as browser speech, and the user still
 * checks the draft before saving. Nothing is stored: not the audio, not
 * the text.
 */

export interface Transcriber {
  transcribe(audio: Buffer, type: AudioType, language: string | null): Promise<string>;
}

export class TranscriberError extends Error {}

export const MAX_AUDIO_BYTES = 2_000_000; // about 60 s of Opus, far more than one task needs
const MIN_AUDIO_BYTES = 16;

export const AUDIO_TYPES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/wav"] as const;
export type AudioType = (typeof AUDIO_TYPES)[number];

const EXTENSIONS: Record<AudioType, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
};

/** "audio/webm;codecs=opus" → "audio/webm", or null if it is not a type we take. */
export function audioType(header: string | undefined): AudioType | null {
  const base = (header ?? "").split(";")[0].trim().toLowerCase();
  return (AUDIO_TYPES as readonly string[]).includes(base) ? (base as AudioType) : null;
}

/** The first bytes of each format, so a file with a fake Content-Type is caught. */
export function isAudio(type: AudioType, bytes: Buffer): boolean {
  if (bytes.length < MIN_AUDIO_BYTES || bytes.length > MAX_AUDIO_BYTES) return false;
  if (type === "audio/webm") return bytes.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex"));
  if (type === "audio/ogg") return bytes.toString("latin1", 0, 4) === "OggS";
  if (type === "audio/mp4") return bytes.toString("latin1", 4, 8) === "ftyp";
  return bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WAVE";
}

/** "pt-BR" → "pt". Whisper takes ISO 639-1 codes; anything else means "detect it". */
export function whisperLanguage(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toLowerCase().slice(0, 2);
  return /^[a-z]{2}$/.test(code) ? code : null;
}

const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

export class GroqTranscriber implements Transcriber {
  constructor(
    private apiKey: string,
    private model: string,
    private fetchFn: typeof fetch = fetch,
  ) {}

  async transcribe(audio: Buffer, type: AudioType, language: string | null): Promise<string> {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)], { type }), `voice.${EXTENSIONS[type]}`);
    form.append("model", this.model);
    form.append("response_format", "json");
    form.append("temperature", "0");
    if (language) form.append("language", language);

    let res: Response;
    try {
      res = await this.fetchFn(GROQ_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new TranscriberError("The speech service did not answer. Try again.");
    }
    if (res.status === 429) {
      throw new TranscriberError("The speech service is busy right now. Try again in a minute.");
    }
    if (!res.ok) throw new TranscriberError("The speech service could not read this clip.");
    const body = (await res.json().catch(() => null)) as { text?: unknown } | null;
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    // A title is at most a sentence; cut a runaway transcript.
    return text.slice(0, 500);
  }
}

/** Null when the server has no Groq key: the app then keeps the mic hidden where the browser has no speech. */
export function createTranscriber(env: NodeJS.ProcessEnv = process.env): Transcriber | null {
  const key = env.GROQ_API_KEY?.trim();
  if (!key) return null;
  return new GroqTranscriber(key, env.VOICE_MODEL?.trim() || "whisper-large-v3-turbo");
}
