import { JUTSU_BY_ID, type Goal } from "@naruto/shared";
import { useSyncExternalStore } from "react";
import { JutsuSigns } from "../components/JutsuSigns";
import { handSigns } from "../services";

/** A practice fight's goals and how to do them. With `done` (during the fight) it also counts them. */
export function GoalList({ goals, done }: { goals: readonly Goal[]; done?: readonly number[] }) {
  const webcam =
    useSyncExternalStore(
      (cb) => handSigns.subscribe(cb),
      () => handSigns.current.status,
    ) === "on";

  return (
    <ul className="goals">
      {goals.map(({ text, times, show }, i) => {
        const count = done?.[i] ?? 0;
        const complete = count >= times;
        return (
          <li key={text} className={complete ? "done" : undefined}>
            <div className="goal-text">
              <span>
                {complete && "✓ "}
                {text}
              </span>
              <span>{done ? `${count} / ${times}` : `${times}×`}</span>
            </div>
            {show
              .flatMap((id) => JUTSU_BY_ID.get(id) ?? [])
              .map((jutsu) => (
                <small key={jutsu.id}>
                  {jutsu.name}: <JutsuSigns jutsu={jutsu} webcam={webcam} />
                </small>
              ))}
          </li>
        );
      })}
    </ul>
  );
}
