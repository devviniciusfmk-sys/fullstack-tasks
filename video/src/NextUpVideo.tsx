import { loadFont } from "@remotion/fonts";
import type { CSSProperties, ReactNode } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

// Same colors and fonts as the app (apps/web/src/styles/tokens.css).
const C = {
  bg: "#fbfbfa",
  ink: "#1d1d1b",
  ink2: "#4b4b47",
  muted: "#67675f",
  border: "#e7e7e3",
  accent: "#17795e",
  accentSoft: "#e7f3ee",
  accentText: "#146b53",
};

// Remotion waits for these before it renders the first frame.
loadFont({ family: "Geist", url: staticFile("geist.woff2"), weight: "100 900" });
loadFont({ family: "Geist Mono", url: staticFile("geist-mono.woff2"), weight: "100 900" });

const SCENES = { intro: 75, problem: 90, product: 210, features: 150, outro: 75 };
export const TOTAL_FRAMES = Object.values(SCENES).reduce((a, b) => a + b, 0);

const out = Easing.bezier(0.22, 1, 0.36, 1);

function fade(frame: number, start: number, length = 15) {
  return interpolate(frame, [start, start + length], [0, 1], {
    easing: out,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

/** Fades the whole scene out in its last frames, so cuts feel soft. */
function SceneFade({ children, length }: { children: ReactNode; length: number }) {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [length - 10, length], [1, 0], { extrapolateLeft: "clamp" });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
}

function Logo({ size, draw = 0 }: { size: number; draw?: number }) {
  // `draw` goes 0 → 1: the check draws first, then the arrow head.
  const check = Math.min(1, draw * 1.6);
  const head = Math.max(0, Math.min(1, (draw - 0.6) / 0.4));
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="9" fill={C.accent} />
      <g fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8.5 16.5l5 5L23.5 10.5" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - check} />
        <path d="M17.75 10.5h5.75v5.75" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - head} />
      </g>
    </svg>
  );
}

function Intro() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 14 } });
  const draw = interpolate(frame, [6, 36], [0, 1], { easing: out, extrapolateRight: "clamp" });
  const word = fade(frame, 22, 18);
  return (
    <SceneFade length={SCENES.intro}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 36 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 32, transform: `scale(${0.8 + pop * 0.2})` }}>
          <Logo size={150} draw={draw} />
          <span
            style={{
              fontSize: 128,
              fontWeight: 650,
              letterSpacing: "-0.04em",
              color: C.ink,
              opacity: word,
              transform: `translateX(${(1 - word) * -30}px)`,
            }}
          >
            NextUp
          </span>
        </div>
        <p style={{ margin: 0, fontSize: 44, color: C.muted, opacity: fade(frame, 38, 18) }}>
          The task manager that tells you what to do next.
        </p>
      </AbsoluteFill>
    </SceneFade>
  );
}

function Problem() {
  const frame = useCurrentFrame();
  const strike = interpolate(frame, [30, 48], [0, 100], { easing: out, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const second = fade(frame, 46, 16);
  const big: CSSProperties = { margin: 0, fontSize: 104, fontWeight: 650, letterSpacing: "-0.045em", lineHeight: 1.05 };
  return (
    <SceneFade length={SCENES.problem}>
      <AbsoluteFill style={{ justifyContent: "center", padding: "0 220px", gap: 24 }}>
        <p style={{ ...big, color: C.ink2, opacity: fade(frame, 0), position: "relative", width: "fit-content" }}>
          Stop sorting your list.
          <span
            style={{
              position: "absolute",
              left: 0,
              top: "54%",
              height: 8,
              width: `${strike}%`,
              background: C.accent,
              borderRadius: 4,
            }}
          />
        </p>
        <p
          style={{
            ...big,
            color: C.accentText,
            opacity: second,
            transform: `translateY(${(1 - second) * 30}px)`,
          }}
        >
          Start the next thing.
        </p>
      </AbsoluteFill>
    </SceneFade>
  );
}

function BrowserFrame({ src, style }: { src: string; style?: CSSProperties }) {
  return (
    <div
      style={{
        borderRadius: 20,
        overflow: "hidden",
        border: `1px solid ${C.border}`,
        background: "#fff",
        boxShadow: "0 40px 100px -30px rgba(20,40,30,0.35), 0 12px 30px -16px rgba(20,20,18,0.25)",
        ...style,
      }}
    >
      <div style={{ display: "flex", gap: 10, padding: "16px 20px", background: "#f4f4f2", borderBottom: `1px solid ${C.border}` }}>
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ width: 14, height: 14, borderRadius: 7, background: "#d7d7d1" }} />
        ))}
      </div>
      <Img src={staticFile(src)} style={{ display: "block", width: "100%" }} />
    </div>
  );
}

function Product() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = spring({ frame, fps, config: { damping: 18, mass: 0.9 } });
  // After a beat, push in on the Up next card (top right of the screenshot).
  const zoom = interpolate(frame, [70, 130], [1, 1.9], { easing: out, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const label = fade(frame, 120, 16);
  return (
    <SceneFade length={SCENES.product}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            width: 1500,
            transform: `translateY(${(1 - rise) * 500}px) scale(${zoom})`,
            transformOrigin: "88% 14%",
          }}
        >
          <BrowserFrame src="today-light.png" />
        </div>
        <div
          style={{
            position: "absolute",
            left: 150,
            bottom: 120,
            maxWidth: 760,
            padding: "28px 36px",
            borderRadius: 20,
            background: C.ink,
            color: "#fff",
            opacity: label,
            transform: `translateY(${(1 - label) * 24}px)`,
            boxShadow: "0 30px 60px -20px rgba(0,0,0,0.4)",
          }}
        >
          <p style={{ margin: 0, fontSize: 28, color: "#8fd9bb", fontFamily: "Geist Mono", letterSpacing: "0.06em" }}>
            UP NEXT
          </p>
          <p style={{ margin: "10px 0 0", fontSize: 52, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
            One task to do now, and the reason why.
          </p>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
}

const FEATURES = [
  { src: "command-menu.png", title: "⌘K command menu" },
  { src: "focus-timer.png", title: "Focus timer" },
  { src: "today-dark.png", title: "Dark mode" },
];

function Features() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <SceneFade length={SCENES.features}>
      <AbsoluteFill style={{ padding: "0 100px", gap: 64, justifyContent: "center" }}>
        <p style={{ margin: 0, fontSize: 80, fontWeight: 650, letterSpacing: "-0.04em", color: C.ink, opacity: fade(frame, 0) }}>
          Small on purpose. Fast where it counts.
        </p>
        <div style={{ display: "flex", gap: 40 }}>
          {FEATURES.map((f, i) => {
            const s = spring({ frame: frame - 10 - i * 8, fps, config: { damping: 16 } });
            return (
              <div key={f.src} style={{ flex: 1, opacity: s, transform: `translateY(${(1 - s) * 80}px)` }}>
                <BrowserFrame src={f.src} />
                <p style={{ margin: "24px 4px 0", fontSize: 40, fontWeight: 600, color: C.ink }}>{f.title}</p>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
}

function Outro() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 40 }}>
      <div style={{ transform: `scale(${pop})` }}>
        <Logo size={140} draw={1} />
      </div>
      <p style={{ margin: 0, fontSize: 96, fontWeight: 650, letterSpacing: "-0.045em", color: C.ink, opacity: fade(frame, 6) }}>
        Try the demo
      </p>
      <p
        style={{
          margin: 0,
          padding: "18px 36px",
          borderRadius: 999,
          background: C.accentSoft,
          color: C.accentText,
          fontFamily: "Geist Mono",
          fontSize: 40,
          opacity: fade(frame, 14),
        }}
      >
        fullstack-tasks-lilac.vercel.app
      </p>
      <p style={{ margin: 0, fontSize: 32, color: C.muted, opacity: fade(frame, 22) }}>
        Open source · React 19 · Express 5 · PostgreSQL
      </p>
    </AbsoluteFill>
  );
}

/** The 20 second product video. Every screen in it is a real screenshot of the app. */
export function NextUpVideo() {
  let at = 0;
  const next = (length: number) => {
    const from = at;
    at += length;
    return { from, durationInFrames: length };
  };
  return (
    <AbsoluteFill
      style={{
        fontFamily: "Geist, sans-serif",
        background: `radial-gradient(60% 60% at 85% 0%, ${C.accentSoft}, transparent 70%), ${C.bg}`,
      }}
    >
      <Sequence {...next(SCENES.intro)}>
        <Intro />
      </Sequence>
      <Sequence {...next(SCENES.problem)}>
        <Problem />
      </Sequence>
      <Sequence {...next(SCENES.product)}>
        <Product />
      </Sequence>
      <Sequence {...next(SCENES.features)}>
        <Features />
      </Sequence>
      <Sequence {...next(SCENES.outro)}>
        <Outro />
      </Sequence>
    </AbsoluteFill>
  );
}
