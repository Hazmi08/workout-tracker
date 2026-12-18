export type DumbbellMode = 'single' | 'pair';
export type ThemeMode = 'dark' | 'light';
export type AppTab = 'workout' | 'plates' | 'progress' | 'settings';

export interface PlateStock {
  id: string;
  /** Weight of a single plate in kilograms (> 0). */
  weightKg: number;
  /** Total number of plates of this weight owned by the user (>= 0 integer). */
  count: number;
}

export interface EquipmentConfig {
  plates: PlateStock[];
  /** Weight of one dumbbell rod/handle in kg (default 0.5 kg for 30 kg set = 29 kg plates + 2 x 0.5 kg rods). */
  rodWeightKg: number;
  /** When false (default), displayed/logged weights count plates only. */
  includeRodWeight: boolean;
  /** Optional physical cap on plates per side of a bar (null = unlimited). */
  maxPlatesPerSide: number | null;
}

export interface PlateGroup {
  weightKg: number;
  count: number;
}

export interface AchievableWeight {
  /** Total weight PER DUMBBELL in kg (includes rodWeightKg if includeRodWeight is true). */
  totalWeightKg: number;
  /** Plate-only weight PER DUMBBELL in kg. */
  plateWeightPerDumbbellKg: number;
  /** Rod weight included in totalWeightKg (0 when includeRodWeight is false). */
  rodWeightKg: number;
  /** Plate weight on ONE side (end) of one dumbbell in kg. */
  perSideWeightKg: number;
  /** Plates on ONE side sorted descending (inside-to-outside loading order). */
  platesPerSide: number[];
  /** Grouped plates on ONE side sorted descending, e.g. [{ weightKg: 2.5, count: 2 }]. */
  plateGroupsPerSide: PlateGroup[];
  /** Number of plates on ONE side of one dumbbell. */
  platesCountPerSide: number;
  /** Total physical plates used across all active ends (2 ends for single, 4 ends for pair). */
  totalPlatesUsed: number;
  /** Number of distinct plate sizes used per side. */
  distinctPlateTypes: number;
  mode: DumbbellMode;
  /** True when 0 plates are loaded (bare rod only, possible when includeRodWeight is true). */
  isBareRod: boolean;
}

export interface PlateSolution {
  targetKg: number;
  mode: DumbbellMode;
  exact: boolean;
  match: AchievableWeight | null;
  lower: AchievableWeight | null;
  higher: AchievableWeight | null;
}

export interface ExerciseDefinition {
  id: string;
  name: string;
  mode: DumbbellMode;
  /** Archived exercises stay hidden from active routine pickers while keeping historical logs intact. */
  archived?: boolean;
}

export interface FixedRoutineSlot {
  id: string;
  type: 'fixed';
  exerciseId: string;
}

export interface AlternatingRoutineSlot {
  id: string;
  type: 'alternating';
  exerciseIds: [string, string];
  /** Initial A/B starting offset (0 or 1) before any session has been logged. */
  parityOffset: 0 | 1;
  /** Optional user-selected override for which exercise comes up next (auto-clears after completing a session). */
  preferredNextId?: string;
}

export type RoutineSlot = FixedRoutineSlot | AlternatingRoutineSlot;

export interface RoutineDay {
  id: string;
  name: string;
  slots: RoutineSlot[];
}

export interface RoutineConfig {
  days: RoutineDay[];
  exercises: Record<string, ExerciseDefinition>;
  /** Continuous Monday-based week index established on initial setup. */
  weekAnchorIndex: number;
}

export interface WorkoutSet {
  id: string;
  /** Weight PER DUMBBELL in kg (> 0). */
  weightKg: number;
  /** Completed repetitions (integer >= 1). */
  reps: number;
  completedAt: string;
}

export interface DraftWorkoutSet {
  id: string;
  weightKg: number;
  reps: number;
  /** Only checked (completed) sets with reps >= 1 are saved when finishing a workout. */
  completed: boolean;
  completedAt: string | null;
}

export interface DraftExerciseEntry {
  slotId: string;
  exerciseId: string;
  sets: DraftWorkoutSet[];
}

export interface ActiveWorkoutDraft {
  id: string;
  dateIso: string;
  startedAt: string;
  routineDayId: string;
  /** Optional per-session manual overrides keyed by alternating slotId -> chosen exerciseId. */
  slotOverrides: Record<string, string>;
  entries: DraftExerciseEntry[];
}

export interface WorkoutExerciseEntry {
  exerciseId: string;
  exerciseNameSnapshot: string;
  modeSnapshot: DumbbellMode;
  /** Whether rod weight was counted when this entry was logged. */
  includeRodWeightSnapshot: boolean;
  /** Exact rod weight (kg per rod) included in each set's weightKg (0 when rod weight was OFF). */
  rodWeightKgSnapshot: number;
  sets: WorkoutSet[];
}

export interface WorkoutSession {
  id: string;
  /** Local calendar date in YYYY-MM-DD format. */
  dateIso: string;
  startedAt: string;
  completedAt: string;
  routineDayId: string;
  routineDayNameSnapshot: string;
  entries: WorkoutExerciseEntry[];
}

export interface UserSettings {
  theme: ThemeMode;
  /** Suggest leveling up when top set at working weight reaches >= this many reps (default 12). */
  overloadTopSetReps: number;
  /** Suggest leveling up when average reps across >= overloadMinSetsForAvg sets reaches >= this (default 10). */
  overloadAvgReps: number;
  /** Minimum sets at top working weight required for the average-reps trigger (default 2). */
  overloadMinSetsForAvg: number;
}

export interface SetPRResult {
  isWeightPR: boolean;
  isRepPR: boolean;
  /** True when the exercise has no prior completed sessions (avoid fake PRs on day 1). */
  isBaseline: boolean;
  previousBestWeightKg: number | null;
  previousBestRepsAtWeight: number | null;
}

export interface LastTimeSummary {
  sessionId: string;
  dateIso: string;
  daysAgo: number;
  topWeightKg: number;
  sets: Array<{ weightKg: number; reps: number }>;
  compactText: string;
  includeRodWeightSnapshot: boolean;
  rodWeightKgSnapshot: number;
}

export interface OverloadSuggestion {
  status: 'level-up' | 'maxed-out' | 'none';
  currentTopWeightKg: number;
  suggestedWeightKg: number | null;
  suggestedSolution: AchievableWeight | null;
  reason: string;
  topReps: number;
  avgReps: number;
  setCount: number;
}

export interface ExerciseProgressPoint {
  sessionId: string;
  dateIso: string;
  topWeightKg: number;
  bestRepsAtTopWeight: number;
  /** Total volume PER DUMBBELL across all sets in this session (sum of weightKg * reps). */
  totalVolumeKg: number;
  totalSets: number;
  totalReps: number;
  includeRodWeightSnapshot: boolean;
  rodWeightKgSnapshot: number;
}

export interface WeightRepRecord {
  weightKg: number;
  bestReps: number;
  dateIso: string;
  sessionId: string;
}

export interface ExerciseAllTimePR {
  exerciseId: string;
  exerciseName: string;
  mode: DumbbellMode;
  heaviestWeightKg: number;
  heaviestWeightReps: number;
  heaviestWeightDateIso: string;
  bestSetVolumeKg: number;
  bestRepsByWeight: WeightRepRecord[];
  totalSessions: number;
}

export interface BackupData {
  equipment: EquipmentConfig;
  routine: RoutineConfig;
  sessions: WorkoutSession[];
  settings: UserSettings;
}

export interface BackupPayload {
  app: 'dumbbell-workout-tracker';
  schemaVersion: 1;
  exportedAt: string;
  data: BackupData;
}

export interface BackupSummary {
  exportedAt: string;
  sessionCount: number;
  exerciseCount: number;
  plateTypesCount: number;
  totalPlatesCount: number;
  routineDayCount: number;
}

export type BackupValidationResult =
  | { valid: true; payload: BackupPayload; summary: BackupSummary }
  | { valid: false; error: string };

export const BACKUP_APP_ID = 'dumbbell-workout-tracker' as const;
export const CURRENT_SCHEMA_VERSION = 1 as const;
