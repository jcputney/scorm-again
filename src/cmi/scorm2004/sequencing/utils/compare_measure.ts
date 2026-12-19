/** Ignore rollup error below SCORM's seven decimal places without rounding stored measures. */
export function compareMeasure(measure: number, threshold: number): number {
  const difference = measure - threshold;
  return Math.abs(difference) <= 1e-9 ? 0 : Math.sign(difference);
}
