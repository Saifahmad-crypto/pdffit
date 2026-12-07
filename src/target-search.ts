/**
 * Target-size search for the raster compressor.
 *
 * The search is deliberately independent from PDF rendering: callers supply an
 * `estimate` callback for cheap size guesses and a `render` callback for real
 * encodes. That keeps the DPI ladder, quality binary search and colour
 * fallback in one small module that can be tested on its own.
 */

export interface FittingQualityOptions<Mode> {
  dpi: number;
  mode: Mode;
  budget: number;
  minQuality: number;
  maxQuality: number;
  /** Returns the estimated size in bytes for a candidate setting. */
  estimate: (dpi: number, quality: number, mode: Mode) => Promise<number>;
  /** Yield to the event loop between estimates. */
  pause: () => Promise<void>;
}

/**
 * Binary search for the highest JPEG quality whose estimated size fits the
 * budget. Returns `null` when even the minimum quality is too large.
 */
export async function findFittingQuality<Mode>({
  dpi,
  mode,
  budget,
  minQuality,
  maxQuality,
  estimate,
  pause,
}: FittingQualityOptions<Mode>): Promise<number | null> {
  let low = minQuality;
  let high = maxQuality;
  let fitting: number | null = null;

  for (let step = 0; step < 4; step++) {
    const quality = Math.round(((low + high) / 2) * 100) / 100;
    const estimated = await estimate(dpi, quality, mode);
    if (estimated <= budget) {
      fitting = quality;
      low = quality; // Spend the remaining budget on quality.
    } else {
      high = quality;
    }
    await pause();
  }

  if (fitting === null) {
    const estimated = await estimate(dpi, minQuality, mode);
    if (estimated <= budget) fitting = minQuality;
  }
  return fitting;
}

export interface TargetSearchOptions<Mode, Candidate> {
  budget: number;
  startDpi: number;
  minDpi: number;
  minQuality: number;
  maxQuality: number;
  /** Colour mode tried on the initial DPI ladder. */
  baseMode: Mode;
  /** Modes tried, in order, when the base mode cannot reach the target. */
  fallbackModes: Mode[];
  /** Mode used for the one real encode that reports the smallest possible size. */
  lastResortMode: Mode;
  estimate: (dpi: number, quality: number, mode: Mode) => Promise<number>;
  render: (dpi: number, quality: number, mode: Mode, percent: number) => Promise<Candidate>;
  sizeOf: (candidate: Candidate) => number;
  hasCandidate: () => boolean;
  pause: () => Promise<void>;
}

export interface TargetSearchMatch<Mode, Candidate> {
  candidate: Candidate;
  dpi: number;
  quality: number;
  mode: Mode;
}

/**
 * Find the best raster setting that fits `budget`. Returns `null` when no
 * candidate made it under the target; the caller still owns the recorded
 * smallest candidate.
 */
export async function searchTarget<Mode, Candidate>({
  budget,
  startDpi,
  minDpi,
  minQuality,
  maxQuality,
  baseMode,
  fallbackModes,
  lastResortMode,
  estimate,
  render,
  sizeOf,
  hasCandidate,
  pause,
}: TargetSearchOptions<Mode, Candidate>): Promise<TargetSearchMatch<Mode, Candidate> | null> {
  const fittingQuality = (dpi: number, mode: Mode) =>
    findFittingQuality({
      dpi,
      mode,
      budget,
      minQuality,
      maxQuality,
      estimate,
      pause,
    });

  let dpi = startDpi;
  let lastDpi = dpi;

  // Quick 1-sample probe: if even minQuality at startDpi exceeds budget, jump
  // directly near the DPI where pixel area scales down to fit.
  const probe = await estimate(dpi, minQuality, baseMode);
  if (probe > budget && dpi > minDpi) {
    const ratio = Math.sqrt(budget / probe) * 1.08;
    const jumped = Math.max(minDpi, Math.min(dpi, Math.round(dpi * ratio)));
    if (jumped < dpi) dpi = jumped;
  }

  for (let attempt = 0; attempt < 5 && dpi >= minDpi; attempt++) {
    const quality = await fittingQuality(dpi, baseMode);
    if (quality !== null) {
      const candidate = await render(dpi, quality, baseMode, 0.9);
      if (sizeOf(candidate) <= budget) {
        return { candidate, dpi, quality, mode: baseMode };
      }
    }

    lastDpi = dpi;
    dpi = Math.floor(dpi * 0.78);
  }

  // Automatic colour fallback: if the target still cannot be reached, try
  // grayscale and then black & white at the smallest resolution found.
  if (lastDpi >= minDpi) {
    const fallbackDpi = Math.max(minDpi, lastDpi);

    for (const mode of fallbackModes) {
      const fitting = await fittingQuality(fallbackDpi, mode);
      const qualities = fitting === null ? [minQuality] : [fitting];
      for (const quality of qualities) {
        const candidate = await render(fallbackDpi, quality, mode, 0.95);
        if (sizeOf(candidate) <= budget) {
          return { candidate, dpi: fallbackDpi, quality, mode };
        }
      }

      // The sample may have been optimistic; one low-quality full pass still
      // gives an honest smallest result for this mode.
      if (fitting !== null && fitting > minQuality) {
        const candidate = await render(fallbackDpi, minQuality, mode, 0.95);
        if (sizeOf(candidate) <= budget) {
          return { candidate, dpi: fallbackDpi, quality: minQuality, mode };
        }
      }
      await pause();
    }
  }

  // Impossible targets still need one real full-document encode so the
  // reported "smallest possible" size and settings are accurate.
  if (!hasCandidate()) {
    await render(minDpi, minQuality, lastResortMode, 0.95);
  }
  return null;
}
