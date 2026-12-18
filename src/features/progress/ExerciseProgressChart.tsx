import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '../../components/ui';
import { formatKg } from '../../components/plates';
import type { DumbbellMode, ExerciseProgressPoint } from '../../types/models';

export interface ExerciseProgressChartProps {
  exerciseName: string;
  mode: DumbbellMode;
  points: ExerciseProgressPoint[];
}

type ChartMetric = 'weight' | 'reps';

function formatAxisDate(dateIso: string): string {
  const parts = dateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateIso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ExerciseProgressPoint }>;
  metric: ChartMetric;
}

const ChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, metric }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;

  return (
    <div
      style={{ boxShadow: 'var(--shadow-card)' }}
      className="rounded-[12px] border border-[var(--border-strong)] bg-[var(--chart-tooltip-bg)] px-3 py-2 text-[12px]"
    >
      <p className="font-semibold text-[var(--text-secondary)] tnum">
        {formatAxisDate(pt.dateIso)}
      </p>
      <p className="mt-0.5 text-[14px] font-bold text-[var(--text-primary)] tnum">
        {metric === 'weight' ? (
          <>
            {formatKg(pt.topWeightKg)} kg × {pt.bestRepsAtTopWeight}{' '}
            {pt.bestRepsAtTopWeight === 1 ? 'rep' : 'reps'}
          </>
        ) : (
          <>
            {pt.bestRepsAtTopWeight} {pt.bestRepsAtTopWeight === 1 ? 'rep' : 'reps'} @{' '}
            {formatKg(pt.topWeightKg)} kg
          </>
        )}
      </p>
      <p className="mt-0.5 text-[11px] text-[var(--text-muted)] tnum">
        {pt.totalSets} {pt.totalSets === 1 ? 'set' : 'sets'} · {pt.totalReps} total reps
        {pt.includeRodWeightSnapshot ? ' · +rod' : ''}
      </p>
    </div>
  );
};

export const ExerciseProgressChart: React.FC<ExerciseProgressChartProps> = ({
  exerciseName,
  mode,
  points,
}) => {
  const [metric, setMetric] = useState<ChartMetric>('weight');

  const chartData = useMemo(
    () =>
      points.map((pt) => ({
        ...pt,
        shortDate: formatAxisDate(pt.dateIso),
      })),
    [points]
  );

  const dataKey = metric === 'weight' ? 'topWeightKg' : 'bestRepsAtTopWeight';

  return (
    <Card padding="md">
      {/* Header + Metric Toggle */}
      <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <h2 className="text-[16px] font-bold text-[var(--text-primary)] truncate">
            {exerciseName}
          </h2>
          <p className="text-[12px] text-[var(--text-muted)]">
            {metric === 'weight'
              ? `Top weight (${mode === 'pair' ? 'per dumbbell' : '1 DB stacked'})`
              : 'Best reps at top weight'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Progress chart metric"
          className="inline-flex rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'weight'}
            onClick={() => setMetric('weight')}
            className={[
              'min-h-[44px] rounded-[8px] px-3 text-[12px] font-semibold transition-all cursor-pointer',
              metric === 'weight'
                ? 'bg-[var(--accent-primary-fill)] text-[var(--text-on-accent)] font-bold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            ].join(' ')}
          >
            Top Weight
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={metric === 'reps'}
            onClick={() => setMetric('reps')}
            className={[
              'min-h-[44px] rounded-[8px] px-3 text-[12px] font-semibold transition-all cursor-pointer',
              metric === 'reps'
                ? 'bg-[var(--accent-primary-fill)] text-[var(--text-on-accent)] font-bold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            ].join(' ')}
          >
            Best Reps
          </button>
        </div>
      </div>

      {/* Empty / Single-Session State vs Responsive Recharts Curve */}
      {points.length < 2 ? (
        <div className="relative flex min-h-[190px] flex-col items-center justify-center rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-4 py-6 text-center overflow-hidden">
          {/* Subtle decorative ghost progress curve */}
          <svg
            viewBox="0 0 280 90"
            aria-hidden="true"
            className="mb-3 h-[56px] w-full max-w-[240px] opacity-30"
          >
            <path
              d="M 10 74 Q 75 68, 125 50 T 270 16"
              fill="none"
              stroke="var(--chart-stroke)"
              strokeWidth="2.5"
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
            <circle cx="10" cy="74" r="3.5" fill="var(--chart-stroke)" />
            <circle cx="125" cy="50" r="3.5" fill="var(--chart-stroke)" />
            <circle cx="270" cy="16" r="4" fill="var(--chart-stroke)" />
          </svg>

          {points.length === 0 ? (
            <p className="text-[13px] font-medium text-[var(--text-secondary)] max-w-[260px]">
              Log 2 workouts of <span className="text-[var(--text-primary)]">{exerciseName}</span>{' '}
              to see your strength curve climb!
            </p>
          ) : (
            <div className="space-y-1 max-w-[270px]">
              <p className="text-[14px] font-bold text-[var(--text-primary)] tnum">
                Baseline set: {formatKg(points[0].topWeightKg)} kg × {points[0].bestRepsAtTopWeight}{' '}
                {points[0].bestRepsAtTopWeight === 1 ? 'rep' : 'reps'}
              </p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Log 1 more session to unlock your progress chart.
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 2 }}>
              <defs>
                <linearGradient id="progressAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--chart-fill-start)" stopOpacity={1} />
                  <stop offset="95%" stopColor="var(--chart-fill-end)" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 4"
                vertical={false}
                stroke="var(--chart-grid)"
              />

              <XAxis
                dataKey="shortDate"
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={18}
              />

              <YAxis
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={44}
                domain={metric === 'weight' ? ['dataMin - 1', 'dataMax + 1'] : [0, 'dataMax + 2']}
                allowDecimals={metric === 'weight'}
                tickFormatter={(val: number) =>
                  metric === 'weight' ? `${Number(val.toFixed(1))}` : `${Math.round(val)}`
                }
              />

              <Tooltip content={<ChartTooltip metric={metric} />} />

              <Area
                type="monotone"
                dataKey={dataKey}
                stroke="var(--chart-stroke)"
                strokeWidth={2.5}
                fill="url(#progressAreaFill)"
                dot={{
                  r: 4,
                  fill: 'var(--chart-stroke)',
                  stroke: 'var(--bg-surface)',
                  strokeWidth: 2,
                }}
                activeDot={{
                  r: 6,
                  fill: 'var(--chart-stroke)',
                  stroke: 'var(--bg-surface)',
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
};
