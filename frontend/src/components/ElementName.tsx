import type { Element } from "@naruto/shared";

/** An element's name in its color. */
export function ElementName({ element }: { element: Element }) {
  return <span className={`element ${element}`}>{element}</span>;
}
