import type { Sign } from "@naruto/shared";
import { useState } from "react";
import { signCandidates } from "../arena/sprites";

/** How to hold your hands for a sign. Shows nothing if there's no picture of it. */
export function SignPicture({ sign }: { sign: Sign }) {
  const [tried, setTried] = useState(0);
  const url = signCandidates(sign)[tried];
  if (!url) return null;
  // key: a fresh <img> per candidate, so the next one's error counts too
  return <img key={url} className="sign-picture" src={url} alt="" onError={() => setTried((n) => n + 1)} />;
}
