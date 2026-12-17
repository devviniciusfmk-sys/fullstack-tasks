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

/**
 * Speech to text with the browser's own engine: no server, no API key.
 * `onFinal` gets the full sentence once the user stops talking.
 * In browsers without the API, `supported` is false and the mic button hides.
 */
export function useSpeech(onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const finalRef = useRef(onFinal);
  finalRef.current = onFinal;
  const supported = getRecognition() !== null;

  useEffect(() => () => recognition.current?.abort(), []);

  const stop = useCallback(() => recognition.current?.stop(), []);

  const start = useCallback(() => {
    const Ctor = getRecognition();
    if (!Ctor || recognition.current) return;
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
  }, []);

  return { supported, listening, interim, error, start, stop };
}
