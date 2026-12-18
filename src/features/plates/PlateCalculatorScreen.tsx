import { useEffect, useMemo, useState } from 'react';
import { Info, Minus, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button, Card } from '../../components/ui';
import { DumbbellDiagram, formatKg } from '../../components/plates';
import {
  generateAchievableWeights,
  getNextAchievableWeight,
  getPrevAchievableWeight,
  solveWeight,
} from '../../domain/plateSolver';
import { AchievableWeightsList } from './AchievableWeightsList';
import type { AchievableWeight, DumbbellMode } from '../../types/models';

export function PlateCalculatorScreen() {
  const { equipment } = useApp();
  const [mode, setMode] = useState<DumbbellMode>('pair');
  const [inputValue, setInputValue] = useState<string>('9.5');

  const achievableWeights = useMemo(
    () => generateAchievableWeights(equipment, mode),
    [equipment, mode]
  );

  const totalOwnedPlates = useMemo(
    () =>
      equipment.plates.reduce(
        (sum, plate) => sum + (Number.isFinite(plate.count) ? Math.max(0, Math.floor(plate.count)) : 0),
        0
      ),
    [equipment.plates]
  );

  // If the current input is empty when inventory loads, seed a sensible default weight
  useEffect(() => {
    if (inputValue.trim() === '' && achievableWeights.length > 0) {
      const midIndex = Math.min(
        achievableWeights.length - 1,
        Math.floor(achievableWeights.length / 2)
      );
      setInputValue(formatKg(achievableWeights[midIndex].totalWeightKg));
    }
  }, [achievableWeights, inputValue]);

  const parsedTargetKg = useMemo(() => {
    const cleaned = inputValue.replace(',', '.').trim();
    if (cleaned === '') return null;
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num <= 0) return null;
    return num;
  }, [inputValue]);

  const solution = useMemo(() => {
    if (parsedTargetKg === null) return null;
    return solveWeight(parsedTargetKg, equipment, mode, achievableWeights);
  }, [parsedTargetKg, equipment, mode, achievableWeights]);

  const prevWeight = useMemo(() => {
    if (achievableWeights.length === 0) return null;
    if (parsedTargetKg === null) return achievableWeights[0];
    return getPrevAchievableWeight(parsedTargetKg, equipment, mode, achievableWeights);
  }, [parsedTargetKg, equipment, mode, achievableWeights]);

  const nextWeight = useMemo(() => {
    if (achievableWeights.length === 0) return null;
    if (parsedTargetKg === null) return achievableWeights[0];
    return getNextAchievableWeight(parsedTargetKg, equipment, mode, achievableWeights);
  }, [parsedTargetKg, equipment, mode, achievableWeights]);

  const selectAchievable = (weight: AchievableWeight) => {
    setInputValue(formatKg(weight.totalWeightKg));
  };

  const handleStepDown = () => {
    if (prevWeight) selectAchievable(prevWeight);
  };

  const handleStepUp = () => {
    if (nextWeight) selectAchievable(nextWeight);
  };

  const exactMatch = solution?.exact ? solution.match : null;
  const isUnachievableGap =
    achievableWeights.length > 0 && parsedTargetKg !== null && solution !== null && !solution.exact;

  return (
    <div className="space-y-4">
      {/* 1. Mode Switcher (2 DBs vs 1 DB Stacked) */}
      <Card padding="sm">
        <div
          role="tablist"
          aria-label="Dumbbell loading mode"
          className="grid grid-cols-2 gap-1.5 rounded-[12px] bg-[var(--bg-surface-elevated)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pair'}
            onClick={() => setMode('pair')}
            className={[
              'min-h-[48px] rounded-[10px] px-2.5 py-1.5 text-center transition-all cursor-pointer',
              mode === 'pair'
                ? 'bg-[var(--accent-primary-fill)] text-[var(--text-on-accent)] font-bold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold',
            ].join(' ')}
          >
            <span className="block text-[14px] leading-tight">2 Dumbbells</span>
            <span
              className={[
                'block text-[11px] leading-tight mt-0.5',
                mode === 'pair' ? 'text-[var(--text-on-accent)]/80' : 'text-[var(--text-muted)]',
              ].join(' ')}
            >
              Pair · per dumbbell
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'single'}
            onClick={() => setMode('single')}
            className={[
              'min-h-[48px] rounded-[10px] px-2.5 py-1.5 text-center transition-all cursor-pointer',
              mode === 'single'
                ? 'bg-[var(--accent-primary-fill)] text-[var(--text-on-accent)] font-bold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold',
            ].join(' ')}
          >
            <span className="block text-[14px] leading-tight">1 Dumbbell</span>
            <span
              className={[
                'block text-[11px] leading-tight mt-0.5',
                mode === 'single' ? 'text-[var(--text-on-accent)]/80' : 'text-[var(--text-muted)]',
              ].join(' ')}
            >
              Stacked · 1 rod
            </span>
          </button>
        </div>

        <p className="mt-2 px-1 text-[12px] text-[var(--text-secondary)]">
          {mode === 'pair'
            ? 'Splits your plates evenly across both dumbbells. Enter the weight per dumbbell.'
            : 'Stacks plates symmetrically onto a single rod (great for Dumbbell Rows).'}
        </p>
      </Card>

      {/* 2. Target Weight Input + Stepper + Hero Dumbbell Diagram */}
      <Card padding="md" className="space-y-4">
        <div>
          <label
            htmlFor="plate-calc-target-input"
            className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]"
          >
            Target Weight ({mode === 'pair' ? 'Per Dumbbell' : '1 Dumbbell'})
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleStepDown}
              disabled={!prevWeight}
              aria-label="Previous achievable weight"
              className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <Minus className="h-5 w-5" />
            </button>

            <div className="relative flex min-h-[52px] flex-1 items-center justify-center rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] focus-within:border-[var(--accent-primary-text)] px-3">
              <input
                id="plate-calc-target-input"
                type="text"
                inputMode="decimal"
                value={inputValue}
                onChange={(e) => {
                  const val = e.target.value;
                  if (/^[0-9]*[.,]?[0-9]*$/.test(val)) {
                    setInputValue(val);
                  }
                }}
                placeholder="0.0"
                aria-label="Target weight in kilograms"
                className="w-full bg-transparent text-center text-[28px] font-extrabold tracking-[-0.02em] text-[var(--text-primary)] outline-none tnum pr-7"
              />
              <span className="pointer-events-none absolute right-3.5 text-[14px] font-semibold text-[var(--text-secondary)]">
                kg
              </span>
            </div>

            <button
              type="button"
              onClick={handleStepUp}
              disabled={!nextWeight}
              aria-label="Next achievable weight"
              className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Calm Sky-Blue Gap Notice when target isn't achievable with current plates */}
        {isUnachievableGap && solution && (
          <div
            role="status"
            className="rounded-[12px] border border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary-soft)] p-3.5 space-y-2.5"
          >
            <div className="flex items-start gap-2">
              <Info className="h-4 w-4 shrink-0 text-[var(--accent-secondary)] mt-0.5" />
              <p className="text-[13px] font-medium text-[var(--text-primary)] leading-snug tnum">
                <span className="font-bold">{formatKg(parsedTargetKg)} kg</span> isn&apos;t
                possible with your current plates
                {mode === 'pair' ? ' across 2 dumbbells' : ''}. Closest options:
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {solution.lower && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => solution.lower && selectAchievable(solution.lower)}
                  className="flex-1 min-w-[120px] tnum"
                >
                  Use {formatKg(solution.lower.totalWeightKg)} kg
                </Button>
              )}
              {solution.higher && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => solution.higher && selectAchievable(solution.higher)}
                  className="flex-1 min-w-[120px] tnum"
                >
                  Use {formatKg(solution.higher.totalWeightKg)} kg
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Hero Visual Dumbbell Plate Diagram */}
        {achievableWeights.length === 0 ? (
          <div className="rounded-[12px] border border-[var(--semantic-danger)]/35 bg-[var(--semantic-danger-soft)] p-4 text-center text-[13px] text-[var(--semantic-danger)]">
            No plates available to build a dumbbell. Add plates in Settings to use the calculator.
          </div>
        ) : exactMatch ? (
          <div className="space-y-3">
            <DumbbellDiagram
              solution={exactMatch}
              mode={mode}
              variant="hero"
              showModeBadge
              showRecipe
              maxPlatesPerSide={equipment.maxPlatesPerSide}
              totalOwnedPlates={totalOwnedPlates}
            />

            {/* Quick Summary Strip: Per Side / Per Dumbbell / Pair Total */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-2.5 py-2 text-center">
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  Each Side
                </span>
                <span className="block text-[14px] font-bold text-[var(--text-primary)] tnum">
                  {formatKg(exactMatch.perSideWeightKg)} kg
                </span>
              </div>

              <div className="rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-2.5 py-2 text-center">
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  {mode === 'pair' ? 'Per DB' : 'Total DB'}
                </span>
                <span className="block text-[14px] font-bold text-[var(--accent-primary-text)] tnum">
                  {formatKg(exactMatch.totalWeightKg)} kg
                </span>
              </div>

              <div className="rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-2.5 py-2 text-center">
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  {mode === 'pair' ? 'Both DBs' : 'Plates Used'}
                </span>
                <span className="block text-[14px] font-bold text-[var(--text-primary)] tnum">
                  {mode === 'pair'
                    ? `${formatKg(exactMatch.totalWeightKg * 2)} kg`
                    : `${exactMatch.totalPlatesUsed} pcs`}
                </span>
              </div>
            </div>
          </div>
        ) : parsedTargetKg === null ? (
          <div className="rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-4 text-center text-[13px] text-[var(--text-secondary)]">
            Enter a target weight above or tap any achievable weight below.
          </div>
        ) : null}
      </Card>

      {/* 3. All Achievable Weights Chip Grid */}
      <AchievableWeightsList
        weights={achievableWeights}
        selectedWeightKg={exactMatch ? exactMatch.totalWeightKg : null}
        mode={mode}
        includeRodWeight={equipment.includeRodWeight}
        onSelect={selectAchievable}
      />
    </div>
  );
}
