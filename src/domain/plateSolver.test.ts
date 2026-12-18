import { describe, expect, it } from 'vitest';
import { createDefaultEquipment } from './defaultData';
import {
  formatPlatesPerSide,
  generateAchievableWeights,
  getNextAchievableWeight,
  getPrevAchievableWeight,
  snapToNearestAchievable,
  solveWeight,
} from './plateSolver';
import type { EquipmentConfig } from '../types/models';

describe('plateSolver — 2-Dumbbell (pair) mode', () => {
  const equipment = createDefaultEquipment();

  it('generates the exact 15 non-zero weights from 2.5 kg to 14.5 kg', () => {
    const weights = generateAchievableWeights(equipment, 'pair');
    expect(weights.map((w) => w.totalWeightKg)).toEqual([
      2.5, 3, 4, 5, 5.5, 6.5, 7, 7.5, 8, 9, 9.5, 10.5, 11.5, 12, 14.5,
    ]);
    expect(weights).toHaveLength(15);
  });

  it('produces exact recipes sorted heaviest-inside to lightest-outside', () => {
    const weights = generateAchievableWeights(equipment, 'pair');
    const byWeight = new Map(weights.map((w) => [w.totalWeightKg, w.platesPerSide]));

    expect(byWeight.get(2.5)).toEqual([1.25]);
    expect(byWeight.get(5)).toEqual([2.5]);
    expect(byWeight.get(7.5)).toEqual([2.5, 1.25]);
    expect(byWeight.get(9.5)).toEqual([2, 1.5, 1.25]);
    expect(byWeight.get(10.5)).toEqual([2.5, 1.5, 1.25]);
    expect(byWeight.get(12)).toEqual([2.5, 2, 1.5]);
    expect(byWeight.get(14.5)).toEqual([2.5, 2, 1.5, 1.25]);
  });

  it('flags all 10 gaps on the 0.5 kg grid and returns exact nearest lower/higher', () => {
    const gaps = [3.5, 4.5, 6, 8.5, 10, 11, 12.5, 13, 13.5, 14];
    for (const gap of gaps) {
      const sol = solveWeight(gap, equipment, 'pair');
      expect(sol.exact).toBe(false);
      expect(sol.match).toBeNull();
      expect(sol.lower).not.toBeNull();
      expect(sol.higher).not.toBeNull();
    }

    const sol10 = solveWeight(10, equipment, 'pair');
    expect(sol10.lower?.totalWeightKg).toBe(9.5);
    expect(sol10.higher?.totalWeightKg).toBe(10.5);

    const sol13 = solveWeight(13, equipment, 'pair');
    expect(sol13.lower?.totalWeightKg).toBe(12);
    expect(sol13.higher?.totalWeightKg).toBe(14.5);
  });

  it('steps cleanly across gaps with getNextAchievableWeight / getPrevAchievableWeight', () => {
    expect(getNextAchievableWeight(9.5, equipment, 'pair')?.totalWeightKg).toBe(10.5);
    expect(getNextAchievableWeight(12, equipment, 'pair')?.totalWeightKg).toBe(14.5);
    expect(getNextAchievableWeight(14.5, equipment, 'pair')).toBeNull();
    expect(getPrevAchievableWeight(10.5, equipment, 'pair')?.totalWeightKg).toBe(9.5);
    expect(getPrevAchievableWeight(2.5, equipment, 'pair')).toBeNull();
  });
});

describe('plateSolver — 1-Dumbbell (single stacked) mode', () => {
  const equipment = createDefaultEquipment();

  it('generates the exact 46 non-zero weights from 2.5 kg to 29.0 kg', () => {
    const weights = generateAchievableWeights(equipment, 'single');
    expect(weights).toHaveLength(46);
    expect(weights[0].totalWeightKg).toBe(2.5);
    expect(weights[weights.length - 1].totalWeightKg).toBe(29);

    const set = new Set(weights.map((w) => w.totalWeightKg));
    // Continuous every 0.5 kg from 5.0 through 24.0 kg
    for (let w = 5.0; w <= 24.0; w += 0.5) {
      expect(set.has(w)).toBe(true);
    }
    // Exact 8 gaps on the 0.5 kg grid
    for (const gap of [3.5, 4.5, 24.5, 25.5, 27, 27.5, 28, 28.5]) {
      expect(set.has(gap)).toBe(false);
    }
  });

  it('applies canonical 3-tier tie-breaking (fewest plates -> fewest distinct types -> heaviest first)', () => {
    // Tier 1: Fewest plates per side
    expect(solveWeight(5, equipment, 'single').match?.platesPerSide).toEqual([2.5]);
    expect(solveWeight(9, equipment, 'single').match?.platesPerSide).toEqual([2.5, 2]);
    expect(solveWeight(10, equipment, 'single').match?.platesPerSide).toEqual([2.5, 2.5]);
    expect(solveWeight(14, equipment, 'single').match?.platesPerSide).toEqual([2.5, 2.5, 2]);
    expect(solveWeight(18, equipment, 'single').match?.platesPerSide).toEqual([2.5, 2.5, 2, 2]);

    // Tier 2 (locked in #12 Fix 2): Fewest distinct plate types
    expect(solveWeight(8, equipment, 'single').match?.platesPerSide).toEqual([2, 2]);
    expect(solveWeight(10.5, equipment, 'single').match?.platesPerSide).toEqual([2, 2, 1.25]);

    // Tier 3: Heaviest plate first when both plate count and distinct types tie
    expect(solveWeight(13, equipment, 'single').match?.platesPerSide).toEqual([2.5, 2.5, 1.5]);
  });

  it('respects maxPlatesPerSide cap (4/side drops 17.5 and keeps 18.0; 5/side caps at 21.0)', () => {
    const cap4 = generateAchievableWeights({ ...equipment, maxPlatesPerSide: 4 }, 'single');
    expect(cap4).toHaveLength(29);
    expect(cap4[cap4.length - 1].totalWeightKg).toBe(18);
    expect(cap4.some((w) => w.totalWeightKg === 17.5)).toBe(false);
    expect(cap4.every((w) => w.platesCountPerSide <= 4)).toBe(true);

    const cap5 = generateAchievableWeights({ ...equipment, maxPlatesPerSide: 5 }, 'single');
    expect(cap5[cap5.length - 1].totalWeightKg).toBe(21);
    expect(cap5.every((w) => w.platesCountPerSide <= 5)).toBe(true);
  });
});

describe('plateSolver — edge cases, rod weight, custom decimals', () => {
  it('supports rod weight ON including bare rod state', () => {
    const equipment: EquipmentConfig = {
      ...createDefaultEquipment(),
      includeRodWeight: true,
      rodWeightKg: 0.5,
    };
    const weights = generateAchievableWeights(equipment, 'pair');
    expect(weights).toHaveLength(16); // bare rod + 15 plate combos
    expect(weights[0].totalWeightKg).toBe(0.5);
    expect(weights[0].isBareRod).toBe(true);
    expect(formatPlatesPerSide(weights[0])).toContain('Rod only');
    expect(weights[weights.length - 1].totalWeightKg).toBe(15); // 14.5 plates + 0.5 rod
  });

  it('never generates asymmetric loads for odd plate counts (e.g. 3 or 5 plates)', () => {
    const oddEquipment: EquipmentConfig = {
      plates: [{ id: 'p2.5', weightKg: 2.5, count: 3 }],
      rodWeightKg: 0.5,
      includeRodWeight: false,
      maxPlatesPerSide: null,
    };
    // Pair needs 4 ends -> floor(3/4) = 0 -> empty
    expect(generateAchievableWeights(oddEquipment, 'pair')).toEqual([]);
    // Single needs 2 ends -> floor(3/2) = 1/side -> 5.0 kg using 2 plates total
    const single = generateAchievableWeights(oddEquipment, 'single');
    expect(single).toHaveLength(1);
    expect(single[0].totalWeightKg).toBe(5);
    expect(single[0].totalPlatesUsed).toBe(2);
  });

  it('handles all-zero plate inventory gracefully without crashing', () => {
    const empty: EquipmentConfig = {
      plates: [{ id: 'p2.5', weightKg: 2.5, count: 0 }],
      rodWeightKg: 0.5,
      includeRodWeight: false,
      maxPlatesPerSide: null,
    };
    expect(generateAchievableWeights(empty, 'pair')).toEqual([]);
    expect(solveWeight(10, empty, 'pair')).toEqual({
      targetKg: 10,
      mode: 'pair',
      exact: false,
      match: null,
      lower: null,
      higher: null,
    });
    expect(snapToNearestAchievable(10, empty, 'pair')).toBeNull();
  });

  it('maintains exact gram precision for 3-decimal custom plates (e.g. 0.625 kg, 0.3 kg)', () => {
    const custom: EquipmentConfig = {
      plates: [
        { id: 'p1', weightKg: 0.625, count: 4 },
        { id: 'p2', weightKg: 0.3, count: 4 },
      ],
      rodWeightKg: 0.1,
      includeRodWeight: true,
      maxPlatesPerSide: null,
    };
    const weights = generateAchievableWeights(custom, 'pair');
    // 0.1 (bare), 0.7 (0.3*2+0.1), 1.35 (0.625*2+0.1), 1.95 ((0.625+0.3)*2+0.1)
    expect(weights.map((w) => w.totalWeightKg)).toEqual([0.1, 0.7, 1.35, 1.95]);
  });

  it('snaps equidistant weights conservatively to the lower weight', () => {
    const equipment = createDefaultEquipment();
    // 10.0 kg in pair mode is equidistant from 9.5 and 10.5 -> picks 9.5 kg
    expect(snapToNearestAchievable(10, equipment, 'pair')?.totalWeightKg).toBe(9.5);
  });
});
