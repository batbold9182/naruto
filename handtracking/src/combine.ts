import { SIGNS, type Sign } from "@naruto/shared";

export type Agreement = "both" | "single";

export interface CombinedPrediction {
  sign: Sign | null;
  confidence: number;
  agreement: Agreement;
}

function argmax(values: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) {
    if ((values[i] ?? -Infinity) > (values[best] ?? -Infinity)) best = i;
  }
  return best;
}

/**
 * Blend landmark-model and image-model probabilities (both indexed like SIGNS).
 * `mpTrackingQuality` (0..1) lowers trust in MediaPipe when hands are occluded.
 */
export function combine(
  mpProbs: readonly number[],
  imgProbs: readonly number[],
  mpTrackingQuality: number,
  threshold = 0.7,
): CombinedPrediction {
  const quality = Math.min(1, Math.max(0, mpTrackingQuality));
  const wMp = 0.5 * quality;
  const wImg = 1 - wMp;

  const scores = SIGNS.map((_, i) => wMp * (mpProbs[i] ?? 0) + wImg * (imgProbs[i] ?? 0));
  const best = argmax(scores);
  const confidence = scores[best] ?? 0;
  const agreement: Agreement = argmax(mpProbs) === argmax(imgProbs) ? "both" : "single";

  return {
    sign: confidence > threshold ? (SIGNS[best] ?? null) : null,
    confidence,
    agreement,
  };
}
