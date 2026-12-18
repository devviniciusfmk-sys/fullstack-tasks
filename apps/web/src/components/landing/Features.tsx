import { Bot, Camera, Command, Mic, Repeat, Smartphone, Tag, Timer } from "lucide-react";
import { Reveal } from "./Reveal";
import { Shot } from "./Shot";

/** Everything NextUp does today, each card with a real screen when there is one. */
export function Features() {
  return (
    <section className="l-section" id="features" aria-labelledby="features-title">
      <Reveal>
        <p className="l-kicker">Features</p>
        <h2 id="features-title">Small on purpose. Fast where it counts.</h2>
      </Reveal>
      <div className="l-bento">
        <Reveal className="l-card l-card-wide l-card-shot">
          <Bot className="l-card-icon ia-pop" aria-hidden="true" />
          <h3>Connect an AI agent</h3>
          <p>
            Claude, Codex or any MCP client can read your list, ask what is next and add tasks. It
            uses a token for your account only, and you can revoke it.
          </p>
          <Shot
            name="agent-dialog"
            alt="The Connect an AI agent dialog with a token name field and a Create token button"
            width={560}
            height={268}
          />
        </Reveal>
        <Reveal className="l-card l-card-tall l-card-shot" delay={0.08}>
          <Smartphone className="l-card-icon ia-pop" aria-hidden="true" />
          <h3>Made for the phone too</h3>
          <p>Install it as an app from the browser. Light and dark theme.</p>
          <Shot
            className="l-shot-phone"
            name="phone-dark"
            alt="NextUp on a phone in dark theme, showing the Up next card and the Today list"
            width={360}
            height={780}
          />
        </Reveal>
        <Reveal className="l-card">
          <Mic className="l-card-icon ia-pop" aria-hidden="true" />
          <h3>Talk instead of typing</h3>
          <p>
            Say the task with a day and a time. If the browser cannot listen, NextUp records up to
            15 seconds and the server writes it down.
          </p>
        </Reveal>
        <Reveal className="l-card" delay={0.08}>
          <Camera className="l-card-icon ia-pop" aria-hidden="true" />
          <h3>Photo to tasks</h3>
          <p>
            Take a picture of a list or a whiteboard. You check every task it found before anything
            is saved.
          </p>
        </Reveal>
        <Reveal className="l-card l-card-wide l-card-shot">
          <Timer className="l-card-icon ia-spin" aria-hidden="true" />
          <h3>Focus timer with music</h3>
          <p>25/5 or 50/10 sessions on the suggested task. Paste a Spotify playlist to play.</p>
          <Shot
            name="focus-timer"
            alt="The focus timer at 25:00 on Plan the weekly grocery run, with a Spotify playlist field"
            width={560}
            height={229}
          />
        </Reveal>
        <Reveal className="l-card" delay={0.08}>
          <Tag className="l-card-icon ia-pop" aria-hidden="true" />
          <h3>Areas, suggested</h3>
          <p>
            Work, home, health, money. It guesses the area from the title and saves it only when you
            tap.
          </p>
        </Reveal>
        <Reveal className="l-card l-card-wide l-card-shot">
          <Command className="l-card-icon ia-pop" aria-hidden="true" />
          <h3>Command menu</h3>
          <p>Press ⌘K to search, jump to a view or add a task without the mouse.</p>
          <Shot
            name="command-menu"
            alt="The command menu searching for re, with matching tasks and actions"
            width={600}
            height={275}
          />
        </Reveal>
        <Reveal className="l-card" delay={0.08}>
          <Repeat className="l-card-icon ia-spin" aria-hidden="true" />
          <h3>Repeats, steps and undo</h3>
          <p>
            Daily, weekly or monthly tasks come back on their own. Big tasks split into steps.
            Deleted by mistake? Undo it.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
