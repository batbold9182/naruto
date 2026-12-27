// The text of each Academy lesson. Numbers and tables come from the game data (facts.ts).
import {
  CHARACTERS,
  CHARACTER_BY_ID,
  COUNTER_MULTIPLIER,
  FUSION_WINDOW_MS,
  HIT_DELAY_MS,
  JUTSU_BY_ID,
  SEQUENCE_TIMEOUT_MS,
  STARTER_CHARACTER_IDS,
  computeDamage,
  signatureJutsusOf,
  stageUnlockingCharacter,
  type Element,
  type Jutsu,
} from "@naruto/shared";
import { Suspense, lazy, useState, type ComponentType, type ReactNode } from "react";
import { KeyLegend } from "../components/KeyLegend";
import { SignPicture } from "../components/SignPicture";
import { handSigns } from "../services";
import { elementRows, fusionRows, fusionShare, guardRows, signKeys } from "./facts";
import type { LessonId } from "./lessons";

/** Brings MediaPipe along, so it's loaded only when opened. */
const HandPractice = lazy(() => import("./HandPractice"));

const seconds = (ms: number) => `${ms / 1000} s`;

function ElementName({ element }: { element: Element }) {
  return <span className={`element ${element}`}>{element}</span>;
}

/** A jutsu's signs with their keys (Tiger 3 → Boar =), or with their pictures for the webcam. */
function Signs({ jutsu, webcam = false }: { jutsu: Jutsu; webcam?: boolean }) {
  return (
    <span className="sign-keys">
      {signKeys(jutsu).map(({ sign, key }, i) => (
        <span key={i}>
          {i > 0 && " → "}
          {webcam && <SignPicture sign={sign} />}
          {sign} {!webcam && <kbd>{key}</kbd>}
        </span>
      ))}
    </span>
  );
}

function Table({ head, children }: { head: readonly string[]; children: ReactNode }) {
  return (
    <div className="table-scroll">
      <table className="facts">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function SignsNote() {
  // Back from a fight played with hand signs? Then open on the webcam side again.
  const [webcam, setWebcam] = useState(() => handSigns.current.status === "on");
  const first = ["kunai_throw", "shuriken_barrage"].flatMap((id) => JUTSU_BY_ID.get(id) ?? []);
  return (
    <>
      <p>
        Every jutsu is a short list of hand signs, made in the right order. The jutsu is cast on its last sign. If you
        wait longer than {seconds(SEQUENCE_TIMEOUT_MS)} between two signs, you start again.
      </p>
      <div className="lesson-tabs" role="group" aria-label="How do you play?">
        <button type="button" className={webcam ? undefined : "selected"} onClick={() => setWebcam(false)}>
          Keyboard
        </button>
        <button type="button" className={webcam ? "selected" : undefined} onClick={() => setWebcam(true)}>
          Webcam
        </button>
      </div>
      {webcam ? (
        <Suspense fallback={<p className="hint">Loading…</p>}>
          <HandPractice />
        </Suspense>
      ) : (
        <>
          <p>Each sign has a key:</p>
          <KeyLegend />
        </>
      )}
      <p>Every ninja knows these two:</p>
      <Table head={["Jutsu", "Signs", "Damage"]}>
        {first.map((j) => (
          <tr key={j.id}>
            <td>{j.name}</td>
            <td>
              <Signs jutsu={j} webcam={webcam} />
            </td>
            <td>{j.power}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function EnergyNote() {
  const starter = CHARACTER_BY_ID.get(STARTER_CHARACTER_IDS[0] ?? "");
  const kunai = JUTSU_BY_ID.get("kunai_throw");
  return (
    <ul>
      <li>
        <strong>HP</strong> is your health. At 0 you lose the fight. It comes back very slowly, so don&apos;t count on
        it.
      </li>
      <li>
        <strong>Chakra</strong> pays for jutsus. It refills on its own
        {starter && ` (the ${starter.name} has ${starter.maxChakra} and gets ${starter.chakraRegenPerSec} a second)`}.
        Without enough of it, the cast fails.
      </li>
      <li>
        <strong>Cooldown</strong>: after a cast, that jutsu needs a rest
        {kunai && ` (${seconds(kunai.cooldownMs)} for ${kunai.name})`}. Use another one meanwhile.
      </li>
      <li>
        <strong>Attacks take {seconds(HIT_DELAY_MS)} to land.</strong> That is the last chance to put up a guard, for
        you and for your opponent.
      </li>
    </ul>
  );
}

function GuardsNote() {
  return (
    <>
      <p>
        The signs your opponent makes appear above them. Learn to read them: when you see an attack coming, put up a
        guard before it lands.
      </p>
      <Table head={["Guard", "Signs", "Stops", "Lasts", "Who"]}>
        {guardRows().map(({ jutsu, stops, seconds: lasts }) => (
          <tr key={jutsu.id}>
            <td>{jutsu.name}</td>
            <td>
              <Signs jutsu={jutsu} />
            </td>
            <td>{stops}</td>
            <td>{lasts} s</td>
            <td>
              {jutsu.element === "none" ? (
                "Everyone"
              ) : (
                <>
                  <ElementName element={jutsu.element} /> users
                </>
              )}
            </td>
          </tr>
        ))}
      </Table>
      <p>Substitution is short: use it at the last moment. A wall can go up early.</p>
    </>
  );
}

function ElementsNote() {
  const attack = JUTSU_BY_ID.get("wind_blade");
  const target = JUTSU_BY_ID.get("lightning_spear");
  return (
    <>
      <p>
        Each element beats one other. An attack that beats the element of your opponent&apos;s{" "}
        <strong>last attack</strong> does {COUNTER_MULTIPLIER}× damage.
      </p>
      <p className="wheel">
        {elementRows().map(({ element }) => (
          <span key={element}>
            <ElementName element={element} /> →{" "}
          </span>
        ))}
        <ElementName element={elementRows()[0]!.element} />
      </p>
      <Table head={["Element", "Beats", "Loses to"]}>
        {elementRows().map(({ element, beats, losesTo }) => (
          <tr key={element}>
            <td>
              <ElementName element={element} />
            </td>
            <td>
              <ElementName element={beats} />
            </td>
            <td>
              <ElementName element={losesTo} />
            </td>
          </tr>
        ))}
      </Table>
      {attack && target && (
        <p>
          Example: they cast {target.name}, you answer with {attack.name}. It does{" "}
          {computeDamage(attack, target.element).damage} damage, not {attack.power}.
        </p>
      )}
      <p>
        It works against you too. An attack without an element, like Kunai, can&apos;t be countered. Guards don&apos;t
        change your last element, and fusions never get the bonus.
      </p>
    </>
  );
}

function FusionNote() {
  const { min, max } = fusionShare();
  return (
    <>
      <p>
        Cast one jutsu, then start another with the right element within {seconds(FUSION_WINDOW_MS)}. The two become one
        much stronger jutsu. Guards count too: Earth Wall and Water Wall make Mud Flow.
      </p>
      <Table head={["Elements", "Fusion", "Damage", "Who can do it"]}>
        {fusionRows().map(({ a, b, name, power, who }) => (
          <tr key={name}>
            <td>
              <ElementName element={a} /> + <ElementName element={b} />
            </td>
            <td>{name}</td>
            <td>{power > 0 ? power : "None: it fails"}</td>
            <td>{who.map((c) => c.name.split(" ")[0]).join(", ")}</td>
          </tr>
        ))}
      </Table>
      <p>
        A fusion takes {min}–{max}% of your full chakra, so save up first. Without enough, the second jutsu is cast
        normally.
      </p>
    </>
  );
}

function CharactersNote() {
  return (
    <>
      <p>
        Your character decides which elements you can use, and has signature jutsus nobody else knows. Beat a character
        in the story to unlock them.
      </p>
      <Table head={["Character", "Elements", "HP", "Chakra", "Signature jutsus", "Unlocked by"]}>
        {CHARACTERS.map((c) => (
          <tr key={c.id}>
            <td>{c.name}</td>
            <td>
              {c.natures.length === 0
                ? "None"
                : c.natures.map((n, i) => (
                    <span key={n}>
                      {i > 0 && ", "}
                      <ElementName element={n} />
                    </span>
                  ))}
            </td>
            <td>{c.maxHp}</td>
            <td>{c.maxChakra}</td>
            <td>
              {signatureJutsusOf(c)
                .map((j) => j.name)
                .join(", ") || "None"}
            </td>
            <td>{stageUnlockingCharacter(c.id)?.title ?? "From the start"}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

export const NOTES: Readonly<Record<LessonId, ComponentType>> = {
  signs: SignsNote,
  energy: EnergyNote,
  guards: GuardsNote,
  elements: ElementsNote,
  fusion: FusionNote,
  characters: CharactersNote,
};
