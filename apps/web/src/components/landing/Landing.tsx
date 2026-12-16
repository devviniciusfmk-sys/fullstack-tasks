import { ArrowRight, CalendarRange, Command, Repeat, Sparkles, Timer, Undo2 } from "lucide-react";
import { domAnimation, LazyMotion, MotionConfig, m } from "motion/react";
import type { ReactNode } from "react";
import { LogoMark } from "../Logo";
import { HeroDemo } from "./HeroDemo";

/** GitHub's mark (Lucide 1.x dropped brand icons). */
function GithubMark() {
  return (
    <svg className="i i-sm ia-pop" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.71 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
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
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.6, delay, ease }}
    >
      {children}
    </m.div>
  );
}

/** The page people see before they sign in: what NextUp does, shown working. */
export function Landing({ onDemo, onSignIn, busy, error }: LandingProps) {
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
              <a href="#how">How it picks</a>
              <a href="#features">Features</a>
              <a href={REPO}>
                <GithubMark />
                GitHub
              </a>
            </nav>
            <div className="l-nav-cta">
              <button type="button" className="btn btn-ghost" onClick={onSignIn}>
                Sign in
              </button>
              <button type="button" className="btn btn-primary" onClick={onDemo} disabled={busy}>
                Try the demo
              </button>
            </div>
          </header>

          <main id="top">
            <section className="l-hero">
              <m.div
                className="l-hero-copy"
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.08 } } }}
              >
                <m.p className="l-eyebrow" variants={fadeUp}>
                  <Sparkles className="i i-sm ia-twinkle" aria-hidden="true" />
                  Open source task manager
                </m.p>
                <m.h1 variants={fadeUp}>
                  Your list, <span className="l-grad">minus the guessing.</span>
                </m.h1>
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
                  No sign-up for the demo. The free server can take a minute to wake up.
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
                initial={{ opacity: 0, y: 32, rotateX: 8 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 0.9, delay: 0.25, ease }}
              >
                <HeroDemo />
              </m.div>
            </section>

            <p className="l-stack">
              React 19 · Express 5 · PostgreSQL · Vitest · Playwright · axe · GitHub Actions
            </p>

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
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.6, delay: i * 0.12, ease }}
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
                        initial={{ width: 0 }}
                        whileInView={{ width: `${[38, 82, 64, 46][i]}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.8, delay: 0.2 + i * 0.1, ease }}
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
                    <m.circle
                      cx="32"
                      cy="32"
                      r="26"
                      initial={{ pathLength: 0 }}
                      whileInView={{ pathLength: 0.72 }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.4, ease }}
                    />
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
            <a href={REPO}>Source on GitHub</a>
          </footer>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease } },
};
