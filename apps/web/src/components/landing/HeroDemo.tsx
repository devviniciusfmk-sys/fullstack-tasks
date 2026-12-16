import { Check, Inbox, Search, Sparkles, Sun } from "lucide-react";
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

/** What the Up next card says at each moment of the loop. */
const PICKS = [
  { title: "Prepare the client demo", why: "High priority and due today." },
  { title: "Review the pull request", why: "You already started it." },
];

/**
 * The hero picture: a small copy of the app that plays the main loop on
 * its own. NextUp suggests a task, the task gets done, the suggestion
 * moves on, a new task is typed in. It is drawn with HTML, not a video,
 * so it stays sharp and follows the light or dark theme.
 */
export function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState("");

  // Steps: 0 suggest · 1 check it off · 2 next suggestion · 3 type a task · 4 task added.
  useEffect(() => {
    if (!inView || reduce) return;
    const delays = [2200, 1400, 1800, 2400, 2600];
    const timer = window.setTimeout(() => setStep((s) => (s + 1) % 5), delays[step]);
    return () => window.clearTimeout(timer);
  }, [step, inView, reduce]);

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
    <div className="demo" ref={ref} aria-hidden="true">
      <div className="demo-bar">
        <span />
        <span />
        <span />
        <p>NextUp · Today</p>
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
                initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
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
                animate={{ width: `${(finished / total) * 100}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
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
  );
}
