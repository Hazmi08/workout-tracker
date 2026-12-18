import type {
  EquipmentConfig,
  ExerciseDefinition,
  RoutineConfig,
  UserSettings,
} from '../types/models';
import { getMondayWeekIndex } from './routineLogic';

export function createDefaultEquipment(): EquipmentConfig {
  return {
    plates: [
      { id: 'plate-2.5', weightKg: 2.5, count: 4 },
      { id: 'plate-2.0', weightKg: 2.0, count: 4 },
      { id: 'plate-1.5', weightKg: 1.5, count: 4 },
      { id: 'plate-1.25', weightKg: 1.25, count: 4 },
    ],
    // 30 kg set = 29 kg total plates + 2 x 0.5 kg rods
    rodWeightKg: 0.5,
    includeRodWeight: false,
    maxPlatesPerSide: null,
  };
}

export function createDefaultExercises(): Record<string, ExerciseDefinition> {
  return {
    'flat-bench-press': {
      id: 'flat-bench-press',
      name: 'Flat Bench Press',
      mode: 'pair',
    },
    squat: {
      id: 'squat',
      name: 'Squat',
      mode: 'pair',
    },
    'dumbbell-row': {
      id: 'dumbbell-row',
      name: 'Dumbbell Row',
      mode: 'single',
    },
    deadlift: {
      id: 'deadlift',
      name: 'Deadlift',
      mode: 'pair',
    },
    'shoulder-press': {
      id: 'shoulder-press',
      name: 'Shoulder Press',
      mode: 'pair',
    },
    'twisting-curl': {
      id: 'twisting-curl',
      name: 'Dumbbell Twisting Curl',
      mode: 'pair',
    },
    'split-squat': {
      id: 'split-squat',
      name: 'Split Squat',
      mode: 'pair',
    },
  };
}

export function createDefaultRoutine(anchorDate: Date | string = new Date()): RoutineConfig {
  return {
    weekAnchorIndex: getMondayWeekIndex(anchorDate),
    exercises: createDefaultExercises(),
    days: [
      {
        id: 'day-1',
        name: 'Workout A',
        slots: [
          { id: 'slot-d1-1', type: 'fixed', exerciseId: 'flat-bench-press' },
          { id: 'slot-d1-2', type: 'fixed', exerciseId: 'squat' },
        ],
      },
      {
        id: 'day-2',
        name: 'Workout B',
        slots: [
          { id: 'slot-d2-1', type: 'fixed', exerciseId: 'dumbbell-row' },
          { id: 'slot-d2-2', type: 'fixed', exerciseId: 'deadlift' },
        ],
      },
      {
        id: 'day-3',
        name: 'Workout C',
        slots: [
          { id: 'slot-d3-1', type: 'fixed', exerciseId: 'shoulder-press' },
          {
            id: 'slot-d3-2',
            type: 'alternating',
            exerciseIds: ['twisting-curl', 'split-squat'],
            parityOffset: 0,
          },
        ],
      },
    ],
  };
}

export function createDefaultSettings(): UserSettings {
  return {
    theme: 'dark',
    overloadTopSetReps: 12,
    overloadAvgReps: 10,
    overloadMinSetsForAvg: 2,
  };
}
