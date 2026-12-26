import { STAGE_BY_ID } from "@naruto/shared";
import { LESSONS, type LessonId } from "../academy/lessons";
import { NOTES } from "../academy/notes";
import { backgroundCandidates } from "../arena/sprites";
import { commands, story } from "../services";
import { useGame } from "../store/gameStore";

/** Private art first, then public. A picture that doesn't exist just isn't drawn. */
const BANNER = backgroundCandidates("academy")
  .map((url) => `url("${url}")`)
  .join(", ");

/** Lessons for new players: read a short note, then try it in a practice fight. */
export function AcademyScreen({ lessonId }: { lessonId: LessonId }) {
  const cleared = useGame((s) => s.clearedStages);
  const index = LESSONS.findIndex((l) => l.id === lessonId);
  const lesson = LESSONS[index] ?? LESSONS[0];
  const next = LESSONS[index + 1];
  const Note = NOTES[lesson.id];
  const practice = lesson.practice ? STAGE_BY_ID.get(lesson.practice) : undefined;

  const startPractice = (stageId: string) => {
    commands.ensureCharacter();
    story.startStage(stageId);
  };

  return (
    <main className="screen academy">
      <div className="screen-bar">
        <button type="button" onClick={() => story.openMenu()}>
          ← Menu
        </button>
        <h2 className="screen-title">Academy</h2>
      </div>

      <div className="academy-banner" style={{ backgroundImage: BANNER }} />

      <nav className="lesson-tabs" aria-label="Lessons">
        {LESSONS.map((l, i) => (
          <button
            key={l.id}
            type="button"
            className={l === lesson ? "selected" : undefined}
            aria-current={l === lesson ? "page" : undefined}
            onClick={() => story.openAcademy(l.id)}
          >
            {i + 1}. {l.title}
            {l.practice && cleared.includes(l.practice) && " ✓"}
          </button>
        ))}
      </nav>

      <section className="panel lesson">
        <h3>{lesson.title}</h3>
        <Note />

        {practice && <p className="hint">{practice.description}</p>}
        <div className="lesson-actions">
          {practice && (
            <button type="button" className="primary" onClick={() => startPractice(practice.id)}>
              {practice.title}
            </button>
          )}
          {next ? (
            <button type="button" onClick={() => story.openAcademy(next.id)}>
              Next: {next.title} →
            </button>
          ) : (
            <button type="button" onClick={() => story.openStoryMap()}>
              Start the story →
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
