// The Academy's lessons, in order. What each one says is in notes.tsx; practice fights are in shared (ACADEMY).

export type LessonId = "signs" | "energy" | "guards" | "elements" | "fusion" | "characters";

export interface Lesson {
  id: LessonId;
  title: string;
  /** Stage id of the lesson's practice fight, if it has one. */
  practice?: string;
}

export const LESSONS: readonly [Lesson, ...Lesson[]] = [
  { id: "signs", title: "Hand signs", practice: "academy-signs" },
  { id: "energy", title: "HP and chakra" },
  { id: "guards", title: "Dodge and block", practice: "academy-guards" },
  { id: "elements", title: "Elements", practice: "academy-elements" },
  { id: "fusion", title: "Fusion", practice: "academy-fusion" },
  { id: "characters", title: "Characters" },
];

/** Whether a lesson gets its ✓: its practice fight is won or, if it has none, it has been read. */
export function isLessonDone(lesson: Lesson, cleared: readonly string[], read: readonly LessonId[]): boolean {
  return lesson.practice ? cleared.includes(lesson.practice) : read.includes(lesson.id);
}

/** The lesson a practice fight belongs to. */
export function lessonOf(stageId: string): Lesson | undefined {
  return LESSONS.find((l) => l.practice === stageId);
}
