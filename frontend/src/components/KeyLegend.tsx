import { SIGN_KEYS, SIGN_ROMAJI, SIGNS } from "@naruto/shared";

// Listed in sign order (rat → boar). Object.entries would put "0" first, since JS sorts number-like keys.
const KEY_BY_SIGN = new Map(Object.entries(SIGN_KEYS).map(([key, sign]) => [sign, key]));

export function KeyLegend() {
  return (
    <ul className="keys">
      {SIGNS.map((sign) => (
        <li key={sign}>
          <kbd>{KEY_BY_SIGN.get(sign)}</kbd>
          <span>{sign}</span> <i>{SIGN_ROMAJI[sign]}</i>
        </li>
      ))}
    </ul>
  );
}
