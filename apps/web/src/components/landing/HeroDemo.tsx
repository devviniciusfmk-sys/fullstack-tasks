import { Check, Inbox, RotateCcw, Search, Sparkles, Sun } from "lucide-react";
import { AnimatePresence, m, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

interface DemoTask {
  id: number;
  title: string;
  meta: string;
  priority: "high" | "medium" | "low";
  late?: boolean;
}

const START: DemoTask[] = [
  { id: 1, title: "Prepare the client demo", meta: "Today", priority: "high" },
  { id: 2, title: "Review the pull request", meta: "In progress", priority: "medium" },
  { id: 3, title: "Renew the domain", meta: "Yesterday", priority: "medium", late: true },
  { id: 4, title: "30 minutes of English", meta: "Repeats daily", priority: "low" },
];

const TYPED = "Call the bank tomorrow";
const LAST_STEP = 4;

/** What the Up next card says at each moment of the loop. */
const PICKS = [
  { title: "Prepare the client demo", why: "High priority and due today." },
  { title: "Review the pull request", why: "You already started it." },
];

/**
 * The hero picture: a small copy of the app that plays the main loop once.
 * NextUp suggests a task, the task gets done, the suggestion moves on, a
 * new task is typed in. Then it stops on the last frame; "Replay" plays it
 * again. It never loops, so it does not pull the eye forever. With reduced
 * motion it shows the last frame and does not play. It is drawn with HTML,
 * not a video, so it stays sharp and follows the light or dark theme.
 */
export function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce ? LAST_STEP : 0);
  const [typed, setTyped] = useState("");

  // Steps: 0 suggest · 1 check it off · 2 next suggestion · 3 type a task · 4 task added.
  // Plays once while on screen and stops on the last step.
  useEffect(() => {
    if (!inView || reduce || step >= LAST_STEP) return;
    const delays = [1800, 1200, 1500, 2000];
    const timer = window.setTimeout(() => setStep((s) => s + 1), delays[step]);
    return () => window.clearTimeout(timer);
  }, [step, inView, reduce]);

  useEffect(() => {
    if (reduce) setStep(LAST_STEP);
  }, [reduce]);

  useEffect(() => {
    if (step !== 3) {
      if (step === 0) setTyped("");
      return;
    }
    let i = 0;
    const timer = window.setInterval(() => {
      i += 1;
      setTyped(TYPED.slice(0, i));
      if (i >= TYPED.length) window.clearInterval(timer);
    }, 55);
    return () => window.clearInterval(timer);
  }, [step]);

  const done = step >= 1;
  const pick = step >= 2 ? PICKS[1] : PICKS[0];
  const open = START.filter((t) => !(done && t.id === 1));
  const tasks: DemoTask[] =
    step === 4 ? [...open, { id: 5, title: TYPED, meta: "Tomorrow", priority: "medium" }] : open;
  const total = 6;
  const finished = done ? 3 : 2;

  return (
    <div className="demo-wrap">
      <div className="demo" ref={ref} aria-hidden="true">
        <div className="demo-bar">
          <span />
          <span />
          <span />
          <p>Animated example · NextUp</p>
        </div>
        <div className="demo-body">
          <div className="demo-side">
            <span className="demo-nav">
              <Inbox /> All tasks
            </span>
            <span className="demo-nav is-on">
              <Sun /> Today
            </span>
            <span className="demo-nav demo-search">
              <Search /> Search <kbd>⌘K</kbd>
            </span>
          </div>

          <div className="demo-main">
            <p className="demo-title">Today</p>
            <div className={`demo-composer${step === 3 ? " is-typing" : ""}`}>
              <span className="demo-plus">+</span>
              {step === 3 ? (
                <span>
                  {typed}
                  <span className="demo-caret" />
                </span>
              ) : (
                <span className="demo-placeholder">Add a task</span>
              )}
            </div>
            <ul className="demo-list">
              <AnimatePresence initial={false} mode="popLayout">
                {done ? null : (
                  <m.li
                    key="t1"
                    layout
                    exit={{ opacity: 0, x: 24, transition: { duration: 0.35 } }}
                    className="demo-task"
                  >
                    <span className="demo-check p-high" />
                    <span>
                      {START[0].title}
                      <small className="is-today">{START[0].meta}</small>
                    </span>
                  </m.li>
                )}
                {tasks
                  .filter((t) => t.id !== 1)
                  .map((t) => (
                    <m.li
                      key={t.id}
                      layout
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className="demo-task"
                    >
                      <span className={`demo-check p-${t.priority}`} />
                      <span>
                        {t.title}
                        <small className={t.late ? "is-late" : ""}>{t.meta}</small>
                      </span>
                    </m.li>
                  ))}
              </AnimatePresence>
            </ul>
            <AnimatePresence>
              {done ? (
                <m.p
                  className="demo-done"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <span className="demo-check is-done">
                    <Check />
                  </span>
                  Prepare the client demo
                </m.p>
              ) : null}
            </AnimatePresence>
          </div>

          <div className="demo-rail">
            <div className="demo-next">
              <span className="demo-label">
                <Sparkles /> Up next
              </span>
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={pick.title}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <strong>{pick.title}</strong>
                  <span>{pick.why}</span>
                </m.div>
              </AnimatePresence>
              <span className={`demo-start${step === 1 ? " is-pressed" : ""}`}>Done</span>
            </div>
            <div className="demo-progress">
              <span className="demo-label">Progress</span>
              <p>
                <b>{finished}</b> of {total} done
              </p>
              <div className="demo-meter">
                <m.span
                  initial={false}
                  animate={{ scaleX: finished / total }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <div className="demo-bars">
                {[2, 4, 3, 5, 1, 4, finished + 3].map((h, i) => (
                  <m.span
                    key={i}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: inView || reduce ? 1 : 0 }}
                    transition={{ delay: 0.3 + i * 0.06, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    style={{ height: `${h * 8}px` }}
                    className={i === 6 ? "is-today" : ""}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      {reduce ? null : (
        <button
          type="button"
          className="btn btn-secondary demo-replay"
          onClick={() => setStep(0)}
          disabled={step < LAST_STEP}
        >
          <RotateCcw className="i i-sm" aria-hidden="true" />
          Replay
        </button>
      )}
    </div>
  );
}
