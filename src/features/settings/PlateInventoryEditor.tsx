import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Scale, Trash2 } from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui';
import { formatKg, getPlateVisual } from '../../components/plates';
import type { EquipmentConfig, PlateStock } from '../../types/models';

export interface PlateInventoryEditorProps {
  equipment: EquipmentConfig;
  onChange: (next: EquipmentConfig) => void;
  onNotify?: (message: string, tone?: 'neutral' | 'success' | 'danger') => void;
}

const DEFAULT_PLATE_GRAMS = new Set([2500, 2000, 1500, 1250]);
const MAX_PLATES_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: 'No limit', value: null },
  { label: '4', value: 4 },
  { label: '5', value: 5 },
  { label: '6', value: 6 },
];

export const PlateInventoryEditor: React.FC<PlateInventoryEditorProps> = ({
  equipment,
  onChange,
  onNotify,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [customWeight, setCustomWeight] = useState('');
  const [customCount, setCustomCount] = useState('2');
  const [addError, setAddError] = useState<string | null>(null);
  const [rodInput, setRodInput] = useState(String(equipment.rodWeightKg));

  useEffect(() => {
    setRodInput(String(equipment.rodWeightKg));
  }, [equipment.rodWeightKg]);

  const sortedPlates = useMemo(
    () => [...equipment.plates].sort((a, b) => b.weightKg - a.weightKg),
    [equipment.plates]
  );

  const summary = useMemo(() => {
    let totalPlates = 0;
    let totalGrams = 0;
    for (const p of equipment.plates) {
      totalPlates += p.count;
      totalGrams += Math.round(p.weightKg * 1000) * p.count;
    }
    return {
      totalPlates,
      totalWeightKg: totalGrams / 1000,
    };
  }, [equipment.plates]);

  const handleStepCount = (plateId: string, delta: number) => {
    const nextPlates = equipment.plates.map((p) => {
      if (p.id !== plateId) return p;
      const nextCount = Math.max(0, Math.min(99, p.count + delta));
      return { ...p, count: nextCount };
    });
    onChange({ ...equipment, plates: nextPlates });
  };

  const handleRemoveCustomPlate = (plate: PlateStock) => {
    const nextPlates = equipment.plates.filter((p) => p.id !== plate.id);
    onChange({ ...equipment, plates: nextPlates });
    onNotify?.(`Removed ${formatKg(plate.weightKg)} kg plate`, 'neutral');
  };

  const handleAddCustomPlate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedWeight = Number(customWeight.replace(',', '.').trim());
    const parsedCount = Number(customCount.trim());

    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0 || parsedWeight > 200) {
      setAddError('Enter a valid plate weight between 0.25 and 200 kg.');
      return;
    }
    if (!Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 99) {
      setAddError('Enter a whole number of plates (1 to 99).');
      return;
    }

    const weightGrams = Math.round(parsedWeight * 1000);
    const normalizedKg = weightGrams / 1000;

    const existing = equipment.plates.find((p) => Math.round(p.weightKg * 1000) === weightGrams);
    let nextPlates: PlateStock[];
    if (existing) {
      nextPlates = equipment.plates.map((p) =>
        p.id === existing.id
          ? { ...p, count: Math.min(99, p.count + parsedCount) }
          : p
      );
      onNotify?.(`Added ${parsedCount} more ${formatKg(normalizedKg)} kg plate(s)`, 'success');
    } else {
      const newPlate: PlateStock = {
        id: `plate-custom-${weightGrams}-${Date.now()}`,
        weightKg: normalizedKg,
        count: parsedCount,
      };
      nextPlates = [...equipment.plates, newPlate].sort((a, b) => b.weightKg - a.weightKg);
      onNotify?.(`Added ${parsedCount}× ${formatKg(normalizedKg)} kg plates`, 'success');
    }

    onChange({ ...equipment, plates: nextPlates });
    setCustomWeight('');
    setCustomCount('2');
    setAddError(null);
    setShowAddForm(false);
  };

  const handleToggleRodWeight = () => {
    onChange({
      ...equipment,
      includeRodWeight: !equipment.includeRodWeight,
    });
  };

  const commitRodWeight = (raw: string) => {
    const parsed = Number(raw.replace(',', '.').trim());
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 50) {
      setRodInput(String(equipment.rodWeightKg));
      return;
    }
    const normalized = Math.round(parsed * 1000) / 1000;
    setRodInput(String(normalized));
    if (normalized !== equipment.rodWeightKg) {
      onChange({ ...equipment, rodWeightKg: normalized });
    }
  };

  const handleMaxPlatesChange = (val: number | null) => {
    onChange({ ...equipment, maxPlatesPerSide: val });
  };

  return (
    <Card padding="md" className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[17px] font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Scale className="h-4.5 w-4.5 text-[var(--accent-primary-text)]" aria-hidden="true" />
            My Dumbbell Plates
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Count of individual plates you own across both dumbbells.
          </p>
        </div>
        <Badge variant="neutral" className="shrink-0 tnum">
          {summary.totalPlates} plates · {formatKg(summary.totalWeightKg)} kg
        </Badge>
      </div>

      {/* Color-Coded Plate Inventory Rows */}
      <div className="space-y-2">
        {sortedPlates.map((plate) => {
          const visual = getPlateVisual(plate.weightKg);
          const isDefault = DEFAULT_PLATE_GRAMS.has(Math.round(plate.weightKg * 1000));
          const subtotalKg = (Math.round(plate.weightKg * 1000) * plate.count) / 1000;

          return (
            <div
              key={plate.id}
              className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-3 py-2"
            >
              {/* Left color-coded weight label */}
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="h-7 w-2.5 rounded-[4px] shrink-0"
                  style={{ backgroundColor: visual.fillVar }}
                />
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[var(--text-primary)] tnum leading-tight">
                    {formatKg(plate.weightKg)} kg
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] tnum">
                    {plate.count === 0
                      ? 'None owned'
                      : `${plate.count} total (${formatKg(subtotalKg)} kg)`}
                  </div>
                </div>
              </div>

              {/* Right 44x44px steppers */}
              <div className="flex items-center gap-1.5 shrink-0">
                {!isDefault && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomPlate(plate)}
                    aria-label={`Remove ${formatKg(plate.weightKg)} kg plate`}
                    className="flex h-[44px] w-[44px] items-center justify-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--semantic-danger-soft)] hover:text-[var(--semantic-danger)] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}

                <Button
                  variant="secondary"
                  size="icon"
                  disabled={plate.count <= 0}
                  onClick={() => handleStepCount(plate.id, -1)}
                  aria-label={`Decrease ${formatKg(plate.weightKg)} kg plate count`}
                >
                  <Minus className="h-4 w-4" />
                </Button>

                <span
                  className="min-w-[30px] text-center text-[16px] font-extrabold text-[var(--text-primary)] tnum"
                  aria-live="polite"
                >
                  {plate.count}
                </span>

                <Button
                  variant="secondary"
                  size="icon"
                  disabled={plate.count >= 99}
                  onClick={() => handleStepCount(plate.id, 1)}
                  aria-label={`Increase ${formatKg(plate.weightKg)} kg plate count`}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Custom Plate inline form */}
      {!showAddForm ? (
        <Button
          variant="outline"
          size="sm"
          fullWidth
          onClick={() => {
            setShowAddForm(true);
            setAddError(null);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Custom Plate
        </Button>
      ) : (
        <form
          onSubmit={handleAddCustomPlate}
          className="rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-strong)] p-3 space-y-3"
        >
          <div className="text-[13px] font-bold text-[var(--text-primary)]">
            Add Custom Plate Size
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="custom-plate-weight"
                className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1"
              >
                Weight (kg)
              </label>
              <input
                id="custom-plate-weight"
                type="number"
                inputMode="decimal"
                step="0.25"
                min="0.25"
                max="200"
                placeholder="e.g. 5"
                value={customWeight}
                onChange={(e) => {
                  setCustomWeight(e.target.value);
                  setAddError(null);
                }}
                className="w-full min-h-[44px] rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-strong)] px-3 text-[15px] text-[var(--text-primary)] tnum"
              />
            </div>
            <div>
              <label
                htmlFor="custom-plate-count"
                className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1"
              >
                Quantity owned
              </label>
              <input
                id="custom-plate-count"
                type="number"
                inputMode="numeric"
                step="1"
                min="1"
                max="99"
                value={customCount}
                onChange={(e) => {
                  setCustomCount(e.target.value);
                  setAddError(null);
                }}
                className="w-full min-h-[44px] rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-strong)] px-3 text-[15px] text-[var(--text-primary)] tnum"
              />
            </div>
          </div>

          {addError && (
            <p role="alert" className="text-[12px] font-medium text-[var(--semantic-danger)]">
              {addError}
            </p>
          )}

          <div className="flex items-center gap-2">
            <Button type="submit" variant="primary" size="sm" className="flex-1">
              Save Plate
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowAddForm(false);
                setAddError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {/* Divider */}
      <div className="border-t border-[var(--border-subtle)] pt-3.5 space-y-3.5">
        {/* Include Rod Weight Toggle */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-[var(--text-primary)]">
                Include Rod Weight
              </div>
              <p className="text-[12px] text-[var(--text-secondary)]">
                {equipment.includeRodWeight
                  ? `Adding ${formatKg(equipment.rodWeightKg)} kg bar weight to each dumbbell.`
                  : 'Counting plates only (default for 30 kg set).'}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={equipment.includeRodWeight}
              aria-label="Include rod weight"
              onClick={handleToggleRodWeight}
              className="flex min-h-[44px] min-w-[54px] items-center justify-end cursor-pointer shrink-0"
            >
              <span
                className={[
                  'relative inline-flex h-[28px] w-[50px] items-center rounded-full transition-colors duration-150 border',
                  equipment.includeRodWeight
                    ? 'bg-[var(--accent-primary-fill)] border-[var(--accent-primary-fill)]'
                    : 'bg-[var(--bg-surface-elevated)] border-[var(--border-strong)]',
                ].join(' ')}
              >
                <span
                  className={[
                    'inline-block h-[22px] w-[22px] rounded-full transition-transform duration-150 shadow-sm',
                    equipment.includeRodWeight
                      ? 'translate-x-[24px] bg-[var(--text-on-accent)]'
                      : 'translate-x-[2px] bg-[var(--text-secondary)]',
                  ].join(' ')}
                />
              </span>
            </button>
          </div>

          {equipment.includeRodWeight && (
            <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-3 py-2.5 animate-fade-in">
              <label
                htmlFor="rod-weight-input"
                className="text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Weight of 1 rod (kg)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="rod-weight-input"
                  type="number"
                  inputMode="decimal"
                  step="0.25"
                  min="0"
                  max="50"
                  value={rodInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    setRodInput(v);
                    const parsed = Number(v.replace(',', '.'));
                    if (v.trim() !== '' && Number.isFinite(parsed) && parsed >= 0 && parsed <= 50) {
                      const normalized = Math.round(parsed * 1000) / 1000;
                      if (normalized !== equipment.rodWeightKg) {
                        onChange({ ...equipment, rodWeightKg: normalized });
                      }
                    }
                  }}
                  onBlur={() => commitRodWeight(rodInput)}
                  className="w-[84px] min-h-[44px] rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-strong)] px-2.5 text-right text-[15px] font-bold text-[var(--text-primary)] tnum"
                />
                <span className="text-[13px] font-semibold text-[var(--text-secondary)]">kg</span>
              </div>
            </div>
          )}
        </div>

        {/* Max Plates Per Side (1-DB mode) */}
        <div className="space-y-2">
          <div>
            <div className="text-[14px] font-bold text-[var(--text-primary)]">
              Max Plates Per Side (1-DB Stacked)
            </div>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Limits how many plates fit on each end of one bar when stacking plates for exercises like Dumbbell Row.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Maximum plates per side in 1-dumbbell mode"
            className="grid grid-cols-4 gap-1.5"
          >
            {MAX_PLATES_OPTIONS.map((opt) => {
              const active = equipment.maxPlatesPerSide === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleMaxPlatesChange(opt.value)}
                  className={[
                    'min-h-[44px] rounded-[10px] px-2 text-[13px] font-bold transition-colors cursor-pointer tnum border',
                    active
                      ? 'bg-[var(--accent-primary-fill)] text-[var(--text-on-accent)] border-[var(--accent-primary-fill)]'
                      : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
};
