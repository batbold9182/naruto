import { useGame } from "../store/gameStore";

export function EventLog() {
  const log = useGame((s) => s.log);
  return (
    <ul className="log">
      {log.map((entry) => (
        <li key={entry.id} className={entry.kind === "info" ? undefined : entry.kind}>
          {entry.text}
        </li>
      ))}
    </ul>
  );
}
