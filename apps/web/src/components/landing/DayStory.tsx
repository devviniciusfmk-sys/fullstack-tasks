import { Reveal } from "./Reveal";
import { type PhoneShot, Scene, Shot } from "./Shot";

interface StoryScene {
  time: string;
  title: string;
  text: string;
  scene: string;
  shot: { name: string; alt: string; width: number; height: number; phone?: PhoneShot };
}

const SCENES: StoryScene[] = [
  {
    time: "Morning",
    title: "Say it on the way",
    text: "Tap the mic and talk. “Pay the electricity bill tomorrow at 8am” becomes a task with a date and a time.",
    scene: "scene-morning",
    shot: {
      name: "composer",
      alt: "The add-task box with a date, a time of 8:15 AM and a suggested Money area",
      width: 760,
      height: 156,
      phone: { name: "composer-phone", width: 328, height: 306 },
    },
  },
  {
    time: "Afternoon",
    title: "Do the one it picks",
    text: "Up next shows one task and the rule that picked it. Press Focus and the timer starts on that task.",
    scene: "scene-afternoon",
    shot: {
      name: "up-next",
      alt: "The Up next card: Plan the weekly grocery run, already in progress, with Focus and Done buttons",
      width: 279,
      height: 148,
    },
  },
  {
    time: "Evening",
    title: "See the week",
    text: "The next seven days, one block per day. Tasks with a time come first, in clock order.",
    scene: "scene-evening",
    shot: {
      name: "week-grid",
      alt: "The week grid: seven day columns with a dentist appointment at 9:30 AM on Friday",
      width: 792,
      height: 203,
      phone: { name: "week-grid-phone", width: 328, height: 279 },
    },
  },
];

/** Three moments of a normal day, each with a real screen from the app. */
export function DayStory() {
  return (
    <section className="l-section" id="day" aria-labelledby="day-title">
      <Reveal>
        <p className="l-kicker">A day with NextUp</p>
        <h2 id="day-title">Less time sorting. More time doing.</h2>
        <p className="l-sub">
          The photos set the scene. The screens on top are real captures of the app.
        </p>
      </Reveal>
      <ol className="l-day">
        {SCENES.map((s, i) => (
          <li key={s.time}>
            <Reveal className="l-day-item" delay={i * 0.08}>
              <div className="l-day-media">
                <Scene name={s.scene} />
                <Shot className={`l-day-shot l-day-shot-${s.shot.name}`} {...s.shot} />
              </div>
              <div>
                <p className="l-day-time">{s.time}</p>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}
