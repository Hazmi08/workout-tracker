import type {
  AchievableWeight,
  DumbbellMode,
  EquipmentConfig,
  PlateGroup,
  PlateSolution,
} from '../types/models';

const GRAMS_PER_KG = 1000;

export function toGrams(kg: number): number {
  if (!Number.isFinite(kg)) return 0;
  return Math.round(kg * GRAMS_PER_KG);
}

export function fromGrams(grams: number): number {
  return grams / GRAMS_PER_KG;
}

/** Formats kg nicely without ugly trailing zeros (e.g. 10 -> "10", 9.5 -> "9.5", 1.25 -> "1.25"). */
export function formatWeightKg(kg: number): string {
  const rounded = Math.round(kg * 1000) / 1000;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

interface PerSideCandidate {
  /** Sorted descending (heaviest inside -> lightest outside). */
  platesPerSideGrams: number[];
  totalPlates: number;
  distinctTypes: number;
}

/**
 * Canonical 3-tier tie-breaker (locked in #12 Fix 2):
 * 1. Fewest total plates per side (fastest to load/unload)
 * 2. Fewest distinct plate denominations (simpler to grab, e.g. 2x2.0 over 2.5+1.5 for 8.0 kg 1-DB)
 * 3. Heaviest-plate-first lexicographically (heavier plates closer to handle)
 */
function isBetterCandidate(candidate: PerSideCandidate, existing: PerSideCandidate): boolean {
  if (candidate.totalPlates !== existing.totalPlates) {
    return candidate.totalPlates < existing.totalPlates;
  }
  if (candidate.distinctTypes !== existing.distinctTypes) {
    return candidate.distinctTypes < existing.distinctTypes;
  }
  const len = Math.min(candidate.platesPerSideGrams.length, existing.platesPerSideGrams.length);
  for (let i = 0; i < len; i++) {
    if (candidate.platesPerSideGrams[i] !== existing.platesPerSideGrams[i]) {
      return candidate.platesPerSideGrams[i] > existing.platesPerSideGrams[i];
    }
  }
  return false;
}

function groupPlatesDescending(platesPerSideGrams: number[]): PlateGroup[] {
  const groups: PlateGroup[] = [];
  for (const grams of platesPerSideGrams) {
    const kg = fromGrams(grams);
    const last = groups[groups.length - 1];
    if (last && last.weightKg === kg) {
      last.count += 1;
    } else {
      groups.push({ weightKg: kg, count: 1 });
    }
  }
  return groups;
}

/**
 * Generates ALL symmetrically achievable weights for the given plate inventory & dumbbell mode.
 * Uses integer-gram bounded DP for exact arithmetic and optimal substructure across all 3 tie-break tiers.
 */
export function generateAchievableWeights(
  equipment: EquipmentConfig,
  mode: DumbbellMode
): AchievableWeight[] {
  const ends = mode === 'pair' ? 4 : 2;
  const maxPlates =
    equipment.maxPlatesPerSide !== null && Number.isFinite(equipment.maxPlatesPerSide)
      ? Math.max(0, Math.floor(equipment.maxPlatesPerSide))
      : null;

  // Merge duplicate plate weights safely and ignore non-positive / invalid entries.
  const mergedCounts = new Map<number, number>();
  for (const plate of equipment.plates) {
    if (!Number.isFinite(plate.weightKg) || !Number.isFinite(plate.count)) continue;
    const weightGrams = toGrams(plate.weightKg);
    const count = Math.floor(plate.count);
    if (weightGrams <= 0 || count <= 0) continue;
    mergedCounts.set(weightGrams, (mergedCounts.get(weightGrams) ?? 0) + count);
  }

  // Compute max usable per single side for each denomination, sorted descending.
  const activeDenoms: Array<{ weightGrams: number; kMax: number }> = [];
  for (const [weightGrams, totalCount] of mergedCounts.entries()) {
    const kMax = Math.floor(totalCount / ends);
    if (kMax >= 1) {
      activeDenoms.push({ weightGrams, kMax });
    }
  }
  activeDenoms.sort((a, b) => b.weightGrams - a.weightGrams);

  let dp = new Map<number, PerSideCandidate>();
  dp.set(0, {
    platesPerSideGrams: [],
    totalPlates: 0,
    distinctTypes: 0,
  });

  if (maxPlates === null || maxPlates > 0) {
    for (const { weightGrams, kMax } of activeDenoms) {
      const nextDp = new Map<number, PerSideCandidate>(dp);

      for (const [sumGrams, cand] of dp.entries()) {
        for (let q = 1; q <= kMax; q++) {
          const newTotalPlates = cand.totalPlates + q;
          if (maxPlates !== null && newTotalPlates > maxPlates) {
            break;
          }
          const newSumGrams = sumGrams + q * weightGrams;
          const platesPerSideGrams = cand.platesPerSideGrams.slice();
          for (let i = 0; i < q; i++) {
            platesPerSideGrams.push(weightGrams);
          }

          const nextCand: PerSideCandidate = {
            platesPerSideGrams,
            totalPlates: newTotalPlates,
            distinctTypes: cand.distinctTypes + 1,
          };

          const existing = nextDp.get(newSumGrams);
          if (!existing || isBetterCandidate(nextCand, existing)) {
            nextDp.set(newSumGrams, nextCand);
          }
        }
      }

      dp = nextDp;
    }
  }

  const rodGrams =
    equipment.includeRodWeight && Number.isFinite(equipment.rodWeightKg) && equipment.rodWeightKg > 0
      ? toGrams(equipment.rodWeightKg)
      : 0;

  const results: AchievableWeight[] = [];

  for (const [perSideGrams, cand] of dp.entries()) {
    // Exclude 0 kg bare-air loads when rod weight is OFF (or rod weight is 0).
    if (perSideGrams === 0 && rodGrams <= 0) {
      continue;
    }

    const plateWeightPerDumbbellGrams = perSideGrams * 2;
    const totalWeightGrams = plateWeightPerDumbbellGrams + rodGrams;

    results.push({
      totalWeightKg: fromGrams(totalWeightGrams),
      plateWeightPerDumbbellKg: fromGrams(plateWeightPerDumbbellGrams),
      rodWeightKg: fromGrams(rodGrams),
      perSideWeightKg: fromGrams(perSideGrams),
      platesPerSide: cand.platesPerSideGrams.map(fromGrams),
      plateGroupsPerSide: groupPlatesDescending(cand.platesPerSideGrams),
      platesCountPerSide: cand.totalPlates,
      totalPlatesUsed: cand.totalPlates * ends,
      distinctPlateTypes: cand.distinctTypes,
      mode,
      isBareRod: cand.totalPlates === 0,
    });
  }

  results.sort((a, b) => toGrams(a.totalWeightKg) - toGrams(b.totalWeightKg));
  return results;
}

/**
 * Looks up a target weight (per dumbbell) in the sorted achievable list.
 * Returns exact match if possible, otherwise returns the nearest lower and higher achievable weights.
 */
export function solveWeight(
  targetKg: number,
  equipment: EquipmentConfig,
  mode: DumbbellMode,
  precomputed?: AchievableWeight[]
): PlateSolution {
  const list = precomputed ?? generateAchievableWeights(equipment, mode);
  const targetGrams = toGrams(targetKg);

  if (list.length === 0) {
    return {
      targetKg,
      mode,
      exact: false,
      match: null,
      lower: null,
      higher: null,
    };
  }

  // Binary search for first item with weightGrams >= targetGrams
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (toGrams(list[mid].totalWeightKg) < targetGrams) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  if (lo < list.length && toGrams(list[lo].totalWeightKg) === targetGrams) {
    return {
      targetKg,
      mode,
      exact: true,
      match: list[lo],
      lower: lo > 0 ? list[lo - 1] : null,
      higher: lo + 1 < list.length ? list[lo + 1] : null,
    };
  }

  return {
    targetKg,
    mode,
    exact: false,
    match: null,
    lower: lo > 0 ? list[lo - 1] : null,
    higher: lo < list.length ? list[lo] : null,
  };
}

/** Returns the smallest achievable weight strictly greater than currentKg, or null if maxed out. */
export function getNextAchievableWeight(
  currentKg: number,
  equipment: EquipmentConfig,
  mode: DumbbellMode,
  precomputed?: AchievableWeight[]
): AchievableWeight | null {
  const list = precomputed ?? generateAchievableWeights(equipment, mode);
  const currentGrams = toGrams(currentKg);

  for (const item of list) {
    if (toGrams(item.totalWeightKg) > currentGrams) {
      return item;
    }
  }
  return null;
}

/** Returns the largest achievable weight strictly less than currentKg, or null if at minimum. */
export function getPrevAchievableWeight(
  currentKg: number,
  equipment: EquipmentConfig,
  mode: DumbbellMode,
  precomputed?: AchievableWeight[]
): AchievableWeight | null {
  const list = precomputed ?? generateAchievableWeights(equipment, mode);
  const currentGrams = toGrams(currentKg);

  for (let i = list.length - 1; i >= 0; i--) {
    if (toGrams(list[i].totalWeightKg) < currentGrams) {
      return list[i];
    }
  }
  return null;
}

/**
 * Snaps an arbitrary weight to the nearest achievable weight.
 * On an exact distance tie between lower and higher, picks the lower weight (safe/conservative default).
 */
export function snapToNearestAchievable(
  targetKg: number,
  equipment: EquipmentConfig,
  mode: DumbbellMode,
  precomputed?: AchievableWeight[]
): AchievableWeight | null {
  const sol = solveWeight(targetKg, equipment, mode, precomputed);
  if (sol.exact && sol.match) return sol.match;
  if (!sol.lower && !sol.higher) return null;
  if (!sol.lower) return sol.higher;
  if (!sol.higher) return sol.lower;

  const targetGrams = toGrams(targetKg);
  const diffLower = Math.abs(targetGrams - toGrams(sol.lower.totalWeightKg));
  const diffHigher = Math.abs(toGrams(sol.higher.totalWeightKg) - targetGrams);
  return diffLower <= diffHigher ? sol.lower : sol.higher;
}

/** Formats the per-side plate loading recipe for display (e.g. "2×2.5 + 1×1.5 kg / side"). */
export function formatPlatesPerSide(weight: AchievableWeight): string {
  if (weight.isBareRod) {
    return `0 plates · Rod only (${formatWeightKg(weight.rodWeightKg)} kg)`;
  }
  const parts = weight.plateGroupsPerSide.map(
    (g) => `${g.count}×${formatWeightKg(g.weightKg)}`
  );
  return `${parts.join(' + ')} kg / side`;
}
