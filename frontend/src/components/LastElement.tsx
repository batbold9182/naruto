import { beatenBy, type Element } from "@naruto/shared";
import { ElementName } from "./ElementName";

/** The element a fighter attacked with last, and what beats it: that is what counters go by. */
export function LastElement({ element }: { element: Element | null | undefined }) {
  if (!element) return null;
  const weakTo = beatenBy(element);
  return (
    <p className="last-element">
      Last attack:{" "}
      {weakTo ? (
        <>
          <ElementName element={element} />, weak to <ElementName element={weakTo} />
        </>
      ) : (
        "no element, no weakness"
      )}
    </p>
  );
}
