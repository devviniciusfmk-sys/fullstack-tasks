import { Check } from "lucide-react";
import { Reveal } from "./Reveal";

const REPO = "https://github.com/devviniciusfmk-sys/fullstack-tasks";

/** Set to the photo's path in /public once Vinicius sends a real one. */
const PHOTO: string | null = null;

const PROOF = [
  "Unit, API and end-to-end tests run on every pull request",
  "An accessibility check (axe) runs inside the end-to-end tests",
  "Every decision is written down with its cost in docs/DECISIONS.md",
  "The same rule picks the next task in the app and for AI agents",
];

/** Who made this, and why you can check every claim on this page. */
export function BuiltBy() {
  return (
    <section className="l-section" id="built-by" aria-labelledby="built-title">
      <div className="l-built">
        <Reveal className="l-built-person">
          {PHOTO ? (
            <img
              className="l-built-photo"
              src={PHOTO}
              alt="Vinicius Fernandes"
              width={160}
              height={160}
              loading="lazy"
            />
          ) : (
            <span className="l-built-photo l-built-initials" aria-hidden="true">
              VF
            </span>
          )}
          <p className="l-kicker">Built by</p>
          <h2 id="built-title">Vinicius Fernandes</h2>
          <p className="l-sub">
            I'm a fullstack developer from Brazil. I built NextUp because my to-do list showed me
            everything except what to do next. It is open source, so you can read how every part
            works.
          </p>
          <div className="l-cta">
            <a className="btn btn-secondary" href={REPO}>
              Read the code
            </a>
            <a className="btn btn-ghost" href={`${REPO}#how-i-built-it`}>
              How I built it
            </a>
          </div>
        </Reveal>
        <Reveal className="l-built-proof" delay={0.08}>
          <ul>
            {PROOF.map((line) => (
              <li key={line}>
                <Check className="i i-sm" aria-hidden="true" />
                {line}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
