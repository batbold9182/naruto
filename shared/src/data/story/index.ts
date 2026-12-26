// Story registry. To add a chapter: create chapterN.ts next to this file and add it below.
import type { Chapter, Stage } from "../../types";
import { ACADEMY } from "./academy";
import { chapter1 } from "./chapter1";

export { ACADEMY };

export const CHAPTERS: readonly Chapter[] = [chapter1];

/** Every story stage, in order (without the Academy's practice fights). */
export const STAGES: readonly Stage[] = CHAPTERS.flatMap((c) => c.stages);

/** Everything you can fight in: story stages and the Academy's practice fights. */
export const STAGE_BY_ID: ReadonlyMap<string, Stage> = new Map([...ACADEMY.stages, ...STAGES].map((s) => [s.id, s]));
