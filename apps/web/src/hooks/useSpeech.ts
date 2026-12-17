import { useCallback, useEffect, useRef, useState } from "react";

// The Web Speech API is not in TypeScript's DOM types yet, so this is the
// small part of it the app uses.
interface RecognitionResult {
  readonly isFinal: boolean;
  readonly 0: { transcript: string };
}
interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionConstructor = new () => Recognition;

function getRecognition(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORS: Record<string, string> = {
  "not-allowed": "Microphone blocked. Allow it in the browser to add tasks by voice.",
  "service-not-allowed": "Microphone blocked. Allow it in the browser to add tasks by voice.",
  "no-speech": "I did not hear anything. Try again.",
  network: "Voice needs an internet connection in this browser.",
};

/** Longest clip sent to the server. One task fits in a few seconds. */
export const MAX_CLIP_MS = 15_000;

function canRecord(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.MediaRecorder !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}

/**
 * Speech to text. First choice is the browser's own engine: no server, no
 * API key, and the words show while you talk. Where the browser has none
 * (Firefox, some installed PWAs) and the server can transcribe, the hook
 * records a short clip instead and `transcribe` sends it to the server.
 * `onFinal` gets the full sentence either way. With neither, `supported`
 * is false and the mic button hides.
 */
export function useSpeech(
  onFinal: (text: string) => void,
  transcribe?: (clip: Blob) => Promise<string>,
) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const finalRef = useRef(onFinal);
  finalRef.current = onFinal;
  const transcribeRef = useRef(transcribe);
  transcribeRef.current = transcribe;
  const native = getRecognition() !== null;
  const supported = native || (transcribe !== undefined && canRecord());

  useEffect(
    () => () => {
      recognition.current?.abort();
      const rec = recorder.current;
      recorder.current = null;
      if (rec && rec.state !== "inactive") rec.stop();
    },
    [],
  );

  const stop = useCallback(() => {
    recognition.current?.stop();
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const record = useCallback(async () => {
    const send = transcribeRef.current;
    if (!send || recorder.current) return;
    setError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError(ERRORS["not-allowed"]);
      return;
    }
    const rec = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    const timer = window.setTimeout(() => {
      if (rec.state === "recording") rec.stop();
    }, MAX_CLIP_MS);
    rec.onstop = async () => {
      window.clearTimeout(timer);
      for (const track of stream.getTracks()) track.stop();
      // Unmounted while recording: drop the clip.
      if (recorder.current !== rec) return;
      recorder.current = null;
      const clip = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      if (clip.size === 0) {
        setListening(false);
        setInterim("");
        setError(ERRORS["no-speech"]);
        return;
      }
      setInterim("Reading what you said…");
      try {
        const text = (await send(clip)).trim();
        if (text) finalRef.current(text);
        else setError(ERRORS["no-speech"]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Voice input stopped. Try again.");
      } finally {
        setListening(false);
        setInterim("");
      }
    };
    recorder.current = rec;
    setInterim(
      "Listening… tap the mic again to stop. The clip goes to Groq, a speech service, to turn it into text.",
    );
    setListening(true);
    rec.start();
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognition();
    if (!Ctor) {
      void record();
      return;
    }
    if (recognition.current) return;
    const r = new Ctor();
    r.lang = navigator.language || "en-US";
    r.interimResults = true;
    r.continuous = false;
    // Only final results count. An interim guess is shown while the user
    // talks, but if the session ends with an error the guess is dropped,
    // so a cut-off sentence never replaces the draft.
    let finalText = "";
    let failed = false;
    r.onresult = (event) => {
      let done = "";
      let guess = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) done += piece;
        else guess += piece;
      }
      finalText = done;
      setInterim(done + guess);
    };
    r.onerror = (event) => {
      failed = true;
      if (event.error !== "aborted")
        setError(ERRORS[event.error] ?? "Voice input stopped. Try again.");
    };
    r.onend = () => {
      recognition.current = null;
      setListening(false);
      setInterim("");
      if (!failed && finalText.trim()) finalRef.current(finalText.trim());
    };
    recognition.current = r;
    setError("");
    setInterim("");
    setListening(true);
    try {
      r.start();
    } catch {
      // start() can throw at once (for example, a second session). Reset so
      // the mic can be tried again.
      recognition.current = null;
      setListening(false);
      setError("Voice input could not start. Try again.");
    }
  }, [record]);

  return { supported, listening, interim, error, start, stop };
}
