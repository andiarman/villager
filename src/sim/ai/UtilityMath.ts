export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function curveLinear(x: number, slope = 1, intercept = 0): number {
  return clamp01(slope * x + intercept);
}

export function curvePolynomial(x: number, exp: number, invert = false): number {
  const n = clamp01(invert ? 1 - x : x);
  return Math.pow(n, exp);
}

export function curveLogistic(x: number, steepness = 10, midpoint = 0.5): number {
  return clamp01(1 / (1 + Math.exp(-steepness * (x - midpoint))));
}

/**
 * Dave Mark's IAUS Compensation Factor:
 * Prevents multi-axis multiplication from unfairly penalizing actions with more considerations
 * while preserving the hard-veto property when any consideration is 0.
 */
export function combineConsiderations(scores: readonly number[]): number {
  const n = scores.length;
  if (n === 0) return 0;
  let product = 1;
  for (let i = 0; i < n; i++) {
    const s = scores[i];
    if (s <= 0) return 0;
    product *= s >= 1 ? 1 : s;
  }
  if (n === 1) return product;
  const modFactor = 1 - 1 / n;
  return product + (1 - product) * modFactor * product;
}
