import type { Jutsu } from "@naruto/shared";
import { signKeys } from "../academy/facts";
import { SignPicture } from "./SignPicture";

/** A jutsu's signs with their keys (Tiger 3 → Boar =), or with their pictures for the webcam. */
export function JutsuSigns({ jutsu, webcam = false }: { jutsu: Jutsu; webcam?: boolean }) {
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
