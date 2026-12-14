// k-nearest neighbours: the simplest classifier that works with a few dozen samples per sign and
// "trains" instantly (it just keeps the samples). Good enough to answer stage 0's question.
import { LABELS, type Label } from "./hands";

export interface Example {
  label: Label;
  features: readonly number[];
}

function distanceSq(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    sum += d * d;
  }
  return sum;
}

export class Knn {
  constructor(
    private readonly examples: readonly Example[],
    private readonly k = 5,
  ) {}

  get size(): number {
    return this.examples.length;
  }

  /** Probability per label (indexed like LABELS): the share of the k nearest examples with that label. */
  predict(features: readonly number[]): number[] {
    const probs = new Array<number>(LABELS.length).fill(0);
    if (this.examples.length === 0) return probs;
    const nearest = this.examples
      .map((e) => ({ label: e.label, d: distanceSq(features, e.features) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, this.k);
    for (const n of nearest) probs[LABELS.indexOf(n.label)]! += 1 / nearest.length;
    return probs;
  }

  /** The most likely label and its probability. */
  classify(features: readonly number[]): { label: Label; confidence: number } {
    const probs = this.predict(features);
    let best = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i]! > probs[best]!) best = i;
    return { label: LABELS[best]!, confidence: probs[best]! };
  }
}
