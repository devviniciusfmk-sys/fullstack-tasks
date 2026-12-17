import {
  ArrowRight,
  CalendarRange,
  Command,
  Menu,
  Repeat,
  Sparkles,
  Timer,
  Undo2,
  X,
} from "lucide-react";
import { domAnimation, LazyMotion, MotionConfig, m, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import { LogoMark } from "../Logo";
import { HeroDemo } from "./HeroDemo";

/** GitHub's mark, drawn with the same 1.75 stroke as the other icons
 *  (Lucide 1.x dropped brand icons). */
function GithubMark() {
  return (
    <svg
      className="i i-sm ia-pop"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

const REPO = "https://github.com/devviniciusfmk-sys/fullstack-tasks";

interface LandingProps {
  onDemo: () => void;
  onSignIn: () => void;
  busy: boolean;
  error: string;
}

const RULES = [
  { n: "1", title: "Highest priority first", text: "A high task beats a medium one, every time." },
  { n: "2", title: "Then what you started", text: "Half-done work comes before something new." },
  {
    n: "3",
    title: "Then the oldest",
    text: "When it is a tie, the task that waited longest wins.",
  },
];

const ease = [0.22, 1, 0.36, 1] as const;

/** Fades a block in once, the first time it scrolls into view. */
function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  // With reduced motion the block is simply there on the first frame.
  const reduce = useReducedMotion();
  return (
    <m.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.4, delay, ease }}
    >
      {children}
    </m.div>
  );
}

/** The page people see before they sign in: what NextUp does, shown working. */
export function Landing({ onDemo, onSignIn, busy, error }: LandingProps) {
  const reduce = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  // Following a page link changes the hash; the menu closes with it.
  useEffect(() => {
    const close = () => setMenuOpen(false);
    window.addEventListener("hashchange", close);
    return () => window.removeEventListener("hashchange", close);
  }, []);
  const pageLinks = (
    <>
      <a href="#how">How it picks</a>
      <a href="#features">Features</a>
      <a href={REPO}>
        <GithubMark />
        GitHub
      </a>
    </>
  );
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div className="landing">
          <header className="l-nav">
            <a className="brand" href="#top" aria-label="NextUp home">
              <LogoMark size={26} animate />
              <span className="brand-name">NextUp</span>
            </a>
            <nav className="l-links" aria-label="Page">
              {pageLinks}
            </nav>
            <div className="l-nav-cta">
              <button type="button" className="btn btn-ghost" onClick={onSignIn}>
                Sign in
              </button>
              <button type="button" className="btn btn-primary" onClick={onDemo} disabled={busy}>
                Try the demo
              </button>
            </div>
            <button
              type="button"
              className="icon-btn l-menu-btn"
              aria-label={menuOpen ? "Close menu" : "Menu"}
              aria-expanded={menuOpen}
              aria-controls="l-menu"
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X className="i" /> : <Menu className="i" />}
            </button>
            {menuOpen ? (
              <nav id="l-menu" className="l-menu" aria-label="Page">
                {pageLinks}
              </nav>
            ) : null}
          </header>

          <main id="top">
            <section className="l-hero">
              <m.div
                className="l-hero-copy"
                initial={reduce ? false : "hidden"}
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.08 } } }}
              >
                <m.p className="l-eyebrow" variants={fadeUp}>
                  <Sparkles className="i i-sm ia-twinkle" aria-hidden="true" />
                  Open source task manager
                </m.p>
                <m.h1 variants={fadeUp}>See the one task to do now.</m.h1>
                <m.p className="l-lead" variants={fadeUp}>
                  NextUp looks at priority, due dates and what you already started. Then it tells
                  you the one task to do now, and why.
                </m.p>
                <m.div className="l-cta" variants={fadeUp}>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={onDemo}
                    disabled={busy}
                  >
                    Try the demo
                    <ArrowRight className="i i-sm ia-nudge" aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-secondary btn-lg" onClick={onSignIn}>
                    Create an account
                  </button>
                </m.div>
                <m.p className="l-fine" variants={fadeUp}>
                  No account for the demo.
                </m.p>
                {busy ? (
                  <p role="status" className="auth-status">
                    Opening the demo…
                  </p>
                ) : null}
                {error ? (
                  <p role="alert" className="error">
                    {error}
                  </p>
                ) : null}
              </m.div>
              <m.div
                className="l-hero-art"
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.08, ease }}
              >
                <HeroDemo />
              </m.div>
            </section>

            <section className="l-section" id="how" aria-labelledby="how-title">
              <Reveal>
                <p className="l-kicker">How it picks</p>
                <h2 id="how-title">One rule you can read in five seconds.</h2>
                <p className="l-sub">
                  No black box. The Up next card always says which rule won, so you can trust the
                  pick or ignore it.
                </p>
              </Reveal>
              <ol className="l-rules">
                {RULES.map((rule, i) => (
                  <m.li
                    key={rule.n}
                    className="l-rule"
                    initial={reduce ? false : { opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.4, delay: i * 0.08, ease }}
                  >
                    <span className="l-rule-n num">{rule.n}</span>
                    <h3>{rule.title}</h3>
                    <p>{rule.text}</p>
                  </m.li>
                ))}
              </ol>
            </section>

            <section className="l-section" id="features" aria-labelledby="features-title">
              <Reveal>
                <p className="l-kicker">Features</p>
                <h2 id="features-title">Small on purpose. Fast where it counts.</h2>
              </Reveal>
              <div className="l-bento">
                <Reveal className="l-card l-card-wide">
                  <CalendarRange className="l-card-icon ia-flip" aria-hidden="true" />
                  <h3>Grouped by when it matters</h3>
                  <p>
                    Overdue, Today, Next 7 days, Later. The list reads top to bottom like a plan.
                  </p>
                  <div className="l-groups" aria-hidden="true">
                    {["Overdue", "Today", "Next 7 days", "Later"].map((g, i) => (
                      <m.span
                        key={g}
                        style={{ width: `${[38, 82, 64, 46][i]}%` }}
                        initial={reduce ? false : { scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: 0.1 + i * 0.06, ease }}
                        className={i === 0 ? "is-late" : i === 1 ? "is-today" : ""}
                      >
                        {g}
                      </m.span>
                    ))}
                  </div>
                </Reveal>
                <Reveal className="l-card" delay={0.08}>
                  <Command className="l-card-icon ia-pop" aria-hidden="true" />
                  <h3>Command menu</h3>
                  <p>Press ⌘K to search, jump to a view or add a task without the mouse.</p>
                  <div className="l-kbd" aria-hidden="true">
                    <kbd>⌘</kbd>
                    <kbd>K</kbd>
                  </div>
                </Reveal>
                <Reveal className="l-card" delay={0.08}>
                  <Timer className="l-card-icon ia-spin" aria-hidden="true" />
                  <h3>Focus timer</h3>
                  <p>
                    Start a 25 minute session on the suggested task. It counts how many you did.
                  </p>
                  <svg className="l-ring" viewBox="0 0 64 64" aria-hidden="true">
                    <circle cx="32" cy="32" r="26" />
                    {/* A still ring at 72%: it shows a timer, it does not need to move. */}
                    <circle cx="32" cy="32" r="26" pathLength={1} strokeDasharray="0.72 1" />
                  </svg>
                </Reveal>
                <Reveal className="l-card" delay={0.16}>
                  <Repeat className="l-card-icon ia-spin" aria-hidden="true" />
                  <h3>Repeats and subtasks</h3>
                  <p>
                    Daily, weekly or monthly tasks come back on their own. Big tasks split into
                    steps.
                  </p>
                </Reveal>
                <Reveal className="l-card" delay={0.16}>
                  <Undo2 className="l-card-icon ia-back" aria-hidden="true" />
                  <h3>Undo everything</h3>
                  <p>Deleted by mistake? Undo it, or restore it from the trash later.</p>
                </Reveal>
              </div>
            </section>

            <section className="l-final">
              <Reveal>
                <LogoMark size={44} />
                <h2>Stop sorting. Start the next thing.</h2>
                <div className="l-cta">
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={onDemo}
                    disabled={busy}
                  >
                    Try the demo
                    <ArrowRight className="i i-sm ia-nudge" aria-hidden="true" />
                  </button>
                  <a className="btn btn-secondary btn-lg" href={REPO}>
                    <GithubMark />
                    Read the code
                  </a>
                </div>
              </Reveal>
            </section>
          </main>

          <footer className="l-foot">
            <span>Built by Vinicius Fernandes · MIT license</span>
            <span className="l-stack">
              React 19 · Express 5 · PostgreSQL · Vitest · Playwright · axe · GitHub Actions
            </span>
            <a href={REPO}>Source on GitHub</a>
          </footer>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease } },
};
