import {
  type ExerciseCatalogItem,
  SYSTEM_EXERCISE_CATALOG,
  normalizeSearchText,
  slugifyText,
} from './exercise-catalog';
import {
  MAX_BODY_WEIGHT_KG,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_REPS,
  MAX_SETS,
  MAX_SUBTITLE_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_TONNAGE_KG,
  MAX_WEIGHT_KG,
  MIN_BODY_WEIGHT_KG,
  isDangerousObjectKey,
  sanitizeTextField,
} from './security';

export type WorkoutCode = string;

export const REST_CODE = 'REST';

export type AttendanceStatus = 'completed' | 'missed' | 'rest';

export type DayOfWeekKey = '0' | '1' | '2' | '3' | '4' | '5' | '6';

export type ScheduleMap = Record<DayOfWeekKey, WorkoutCode>;

export interface ExerciseDefinition {
  id: string;
  name: string;
  muscleGroup: string;
  warmupLabel: string;
  warmupPct: number | null;
  prepLabel: string;
  prepPct: number | null;
  validLabel: string;
  sets: number;
  reps: number;
  defaultKg: number;
  restSeconds?: number;
  catalogId?: string;
  equipment?: string;
}

export interface WorkoutDefinition {
  code: WorkoutCode;
  title: string;
  subtitle: string;
  exercises: ExerciseDefinition[];
}

export type WorkoutsMap = Record<string, WorkoutDefinition>;

export interface WeeklyPlan {
  id: string;
  name: string;
  description: string;
  schedule: ScheduleMap;
  workouts: WorkoutsMap;
  createdAt?: string;
}

export interface WeeklyPlansState {
  version: 3;
  activePlanId: string;
  plans: WeeklyPlan[];
}

export const DEFAULT_WEEKLY_PLAN_ID = 'meu-treino-semanal';

export interface WorkoutPreset {
  id: string;
  name: string;
  description: string;
  schedule: ScheduleMap;
  workouts: WorkoutsMap;
}

export interface AttendanceLog {
  id?: string;
  log_date: string;
  workout_code: WorkoutCode;
  status: AttendanceStatus;
  notes?: string | null;
  tonnage_kg: number;
  created_at?: string;
}

export interface ExerciseLog {
  id?: string;
  log_date: string;
  workout_code: WorkoutCode;
  exercise_id: string;
  exercise_name: string;
  muscle_group: string;
  work_weight_kg: number;
  reps_performed: number;
  sets_performed: number;
  tonnage_kg?: number;
  created_at?: string;
}

export type RirValue = 0 | 1 | 2 | 3;

export interface SetEntry {
  setNumber: number;
  kg: number;
  reps: number;
  rir: RirValue | null;
  done: boolean;
}

export interface BodyWeightLog {
  id?: string;
  log_date: string;
  weight_kg: number;
  notes?: string | null;
  created_at?: string;
}

export interface PlateBreakdown {
  targetKg: number;
  barKg: number;
  sides: 1 | 2;
  weightPerSide: number;
  platesPerSide: { plate: number; count: number }[];
  achievedTotalKg: number;
  remainderKg: number;
}

export interface BackupPayload {
  version: string;
  exportedAt: string;
  schedule: ScheduleMap;
  workouts?: WorkoutsMap;
  weeklyPlans?: WeeklyPlan[];
  activePlanId?: string;
  customCatalog?: ExerciseCatalogItem[];
  weights: Record<string, number>;
  attendanceLogs: AttendanceLog[];
  exerciseLogs: ExerciseLog[];
  bodyWeightLogs?: BodyWeightLog[];
  setLogsByDate?: Record<string, Record<string, SetEntry[]>>;
  customVideoUrls?: Record<string, string>;
}

export const WORKOUT_CODES: WorkoutCode[] = [
  'A',
  'B',
  'C',
  'UPPER',
  'LOWER',
  'REST',
];

export const DAYS_OF_WEEK: { key: DayOfWeekKey; short: string; full: string }[] = [
  { key: '0', short: 'DOM', full: 'Domingo' },
  { key: '1', short: 'SEG', full: 'Segunda-feira' },
  { key: '2', short: 'TER', full: 'Terça-feira' },
  { key: '3', short: 'QUA', full: 'Quarta-feira' },
  { key: '4', short: 'QUI', full: 'Quinta-feira' },
  { key: '5', short: 'SEX', full: 'Sexta-feira' },
  { key: '6', short: 'SÁB', full: 'Sábado' },
];

export const WEEK_DAYS_MON_FIRST: {
  key: DayOfWeekKey;
  short: string;
  full: string;
}[] = [
  DAYS_OF_WEEK[1],
  DAYS_OF_WEEK[2],
  DAYS_OF_WEEK[3],
  DAYS_OF_WEEK[4],
  DAYS_OF_WEEK[5],
  DAYS_OF_WEEK[6],
  DAYS_OF_WEEK[0],
];

export const DEFAULT_SCHEDULE: ScheduleMap = {
  '0': 'REST',
  '1': 'A',
  '2': 'B',
  '3': 'C',
  '4': 'REST',
  '5': 'UPPER',
  '6': 'LOWER',
};

export const DEFAULT_WORKOUTS: WorkoutsMap = {
  A: {
    code: 'A',
    title: 'TREINO A',
    subtitle: 'Peito com Estímulo em Tríceps e Ombro',
    exercises: [
      {
        id: 'a-voador',
        catalogId: 'voador',
        name: 'Voador',
        muscleGroup: 'Peito',
        equipment: 'Máquina',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 6-8 reps (100%)',
        sets: 2,
        reps: 8,
        defaultKg: 45,
      },
      {
        id: 'a-supino-reto-maquina',
        catalogId: 'supino-reto-maquina',
        name: 'Supino Reto na Máquina',
        muscleGroup: 'Peito',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 6-8 reps (100%)',
        sets: 2,
        reps: 8,
        defaultKg: 65,
      },
      {
        id: 'a-supino-inclinado-halteres',
        catalogId: 'supino-inclinado-halteres',
        name: 'Supino Inclinado com Halteres',
        muscleGroup: 'Peito',
        equipment: 'Halteres',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 6-8 reps (100%)',
        sets: 3,
        reps: 8,
        defaultKg: 28,
      },
      {
        id: 'a-cross-over',
        catalogId: 'cross-over',
        name: 'Cross Over',
        muscleGroup: 'Peito',
        equipment: 'Polia / Cabo',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '1x 8 reps (100%)',
        sets: 1,
        reps: 8,
        defaultKg: 25,
      },
      {
        id: 'a-desenvolvimento-maquina',
        catalogId: 'desenvolvimento-maquina',
        name: 'Desenvolvimento Máquina',
        muscleGroup: 'Ombros',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 8 reps (100%)',
        sets: 3,
        reps: 8,
        defaultKg: 35,
      },
      {
        id: 'a-elevacao-lateral',
        catalogId: 'elevacao-lateral',
        name: 'Elevação Lateral',
        muscleGroup: 'Ombros',
        equipment: 'Halteres',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 10 reps (100%)',
        sets: 3,
        reps: 10,
        defaultKg: 12,
      },
      {
        id: 'a-triceps-pulley',
        catalogId: 'triceps-pulley',
        name: 'Tríceps Pulley',
        muscleGroup: 'Tríceps',
        equipment: 'Polia / Cabo',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 10 reps (100%)',
        sets: 3,
        reps: 10,
        defaultKg: 35,
      },
      {
        id: 'a-triceps-frances',
        catalogId: 'triceps-frances',
        name: 'Tríceps Francês',
        muscleGroup: 'Tríceps',
        equipment: 'Halteres',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 10 reps (100%)',
        sets: 3,
        reps: 10,
        defaultKg: 25,
      },
      {
        id: 'a-abs',
        catalogId: 'abs',
        name: 'ABS',
        muscleGroup: 'Abdômen',
        equipment: 'Livre / Acessório',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x até a falha',
        sets: 3,
        reps: 15,
        defaultKg: 10,
      },
    ],
  },
  B: {
    code: 'B',
    title: 'TREINO B',
    subtitle: 'Costas com Estímulo Posterior de Ombro e Bíceps',
    exercises: [
      {
        id: 'b-puxada-neutra-aberta',
        catalogId: 'puxada-neutra-aberta',
        name: 'Puxada Neutra Aberta',
        muscleGroup: 'Costas',
        equipment: 'Polia / Cabo',
        warmupLabel: '1x 15 reps (30%)',
        warmupPct: 0.3,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 6-8 reps (100%)',
        sets: 2,
        reps: 8,
        defaultKg: 55,
      },
      {
        id: 'b-remada-cavalinho-aberta',
        catalogId: 'remada-cavalinho-aberta',
        name: 'Remada Cavalinho Aberta',
        muscleGroup: 'Costas',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 6-8 reps (100%)',
        sets: 2,
        reps: 8,
        defaultKg: 50,
      },
      {
        id: 'b-remada-baixa-neutra',
        catalogId: 'remada-baixa-neutra',
        name: 'Remada Baixa Neutra',
        muscleGroup: 'Costas',
        equipment: 'Polia / Cabo',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 6-8 reps (100%)',
        sets: 3,
        reps: 8,
        defaultKg: 60,
      },
      {
        id: 'b-pulldown-polia-corda',
        catalogId: 'pulldown-polia-corda',
        name: 'Pulldown Polia com Corda',
        muscleGroup: 'Costas',
        equipment: 'Polia / Cabo',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 10 reps (100%)',
        sets: 3,
        reps: 10,
        defaultKg: 32,
      },
      {
        id: 'b-crucifixo-inverso',
        catalogId: 'crucifixo-inverso',
        name: 'Crucifixo Inverso',
        muscleGroup: 'Ombros',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 10 reps (100%)',
        sets: 3,
        reps: 10,
        defaultKg: 10,
      },
      {
        id: 'b-biceps-banco-scott',
        catalogId: 'biceps-banco-scott',
        name: 'Bíceps Banco Scott',
        muscleGroup: 'Bíceps',
        equipment: 'Barra',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 10 reps (100%)',
        sets: 3,
        reps: 10,
        defaultKg: 16,
      },
      {
        id: 'b-biceps-bayesian',
        catalogId: 'biceps-bayesian',
        name: 'Bíceps Bayesian',
        muscleGroup: 'Bíceps',
        equipment: 'Polia / Cabo',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x 10 reps (100%)',
        sets: 3,
        reps: 10,
        defaultKg: 15,
      },
      {
        id: 'b-panturrilha-pe-leg45',
        catalogId: 'panturrilha-pe-leg45',
        name: 'Panturrilha em Pé ou no Leg 45',
        muscleGroup: 'Panturrilha',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '4x 15 reps (100%)',
        sets: 4,
        reps: 15,
        defaultKg: 90,
      },
    ],
  },
  C: {
    code: 'C',
    title: 'TREINO C',
    subtitle: 'Pernas',
    exercises: [
      {
        id: 'c-cadeira-extensora',
        catalogId: 'cadeira-extensora',
        name: 'Cadeira Extensora',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 50,
      },
      {
        id: 'c-leg-45',
        catalogId: 'leg-45',
        name: 'Leg 45',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 180,
      },
      {
        id: 'c-agachamento-hack',
        catalogId: 'agachamento-hack',
        name: 'Agachamento Hack',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 80,
      },
      {
        id: 'c-mesa-flexora',
        catalogId: 'mesa-flexora',
        name: 'Mesa Flexora',
        muscleGroup: 'Isquiotibiais',
        equipment: 'Máquina',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 40,
      },
      {
        id: 'c-cadeira-flexora',
        catalogId: 'cadeira-flexora',
        name: 'Cadeira Flexora',
        muscleGroup: 'Isquiotibiais',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 6-8 reps (100%)',
        sets: 2,
        reps: 8,
        defaultKg: 45,
      },
    ],
  },
  UPPER: {
    code: 'UPPER',
    title: 'UPPER',
    subtitle: 'Superiores Completo',
    exercises: [
      {
        id: 'u-voador',
        catalogId: 'voador',
        name: 'Voador',
        muscleGroup: 'Peito',
        equipment: 'Máquina',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 45,
      },
      {
        id: 'u-cross-over',
        catalogId: 'cross-over',
        name: 'Cross Over',
        muscleGroup: 'Peito',
        equipment: 'Polia / Cabo',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 22,
      },
      {
        id: 'u-elevacao-lateral',
        catalogId: 'elevacao-lateral',
        name: 'Elevação Lateral',
        muscleGroup: 'Ombros',
        equipment: 'Halteres',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 12,
      },
      {
        id: 'u-triceps-frances-polia',
        catalogId: 'triceps-frances-polia',
        name: 'Tríceps Francês na Polia',
        muscleGroup: 'Tríceps',
        equipment: 'Polia / Cabo',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 26,
      },
      {
        id: 'u-puxada-pronada',
        catalogId: 'puxada-pronada',
        name: 'Puxada Pronada',
        muscleGroup: 'Costas',
        equipment: 'Polia / Cabo',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 55,
      },
      {
        id: 'u-remada-baixa',
        catalogId: 'remada-baixa',
        name: 'Remada Baixa',
        muscleGroup: 'Costas',
        equipment: 'Polia / Cabo',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 55,
      },
      {
        id: 'u-biceps-bayesian',
        catalogId: 'biceps-bayesian',
        name: 'Bíceps Bayesian',
        muscleGroup: 'Bíceps',
        equipment: 'Polia / Cabo',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 15,
      },
      {
        id: 'u-abs',
        catalogId: 'abs',
        name: 'ABS',
        muscleGroup: 'Abdômen',
        equipment: 'Livre / Acessório',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '3x até a falha',
        sets: 3,
        reps: 15,
        defaultKg: 10,
      },
    ],
  },
  LOWER: {
    code: 'LOWER',
    title: 'LOWER',
    subtitle: 'Inferiores Completo',
    exercises: [
      {
        id: 'l-cadeira-extensora',
        catalogId: 'cadeira-extensora',
        name: 'Cadeira Extensora',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 50,
      },
      {
        id: 'l-leg-45',
        catalogId: 'leg-45',
        name: 'Leg 45',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 180,
      },
      {
        id: 'l-agachamento-hack',
        catalogId: 'agachamento-hack',
        name: 'Agachamento Hack',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 80,
      },
      {
        id: 'l-mesa-flexora',
        catalogId: 'mesa-flexora',
        name: 'Mesa Flexora',
        muscleGroup: 'Isquiotibiais',
        equipment: 'Máquina',
        warmupLabel: '1x 15 reps (30-40%)',
        warmupPct: 0.35,
        prepLabel: '1x 8 reps (80%)',
        prepPct: 0.8,
        validLabel: '2x 10 reps (100%)',
        sets: 2,
        reps: 10,
        defaultKg: 40,
      },
      {
        id: 'l-cadeira-flexora',
        catalogId: 'cadeira-flexora',
        name: 'Cadeira Flexora',
        muscleGroup: 'Isquiotibiais',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '1x 8 reps (70-80%)',
        prepPct: 0.75,
        validLabel: '2x 6-8 reps (100%)',
        sets: 2,
        reps: 8,
        defaultKg: 45,
      },
      {
        id: 'l-panturrilha',
        catalogId: 'panturrilha',
        name: 'Panturrilha',
        muscleGroup: 'Panturrilha',
        equipment: 'Máquina',
        warmupLabel: '—',
        warmupPct: null,
        prepLabel: '—',
        prepPct: null,
        validLabel: '4x 15 reps (100%)',
        sets: 4,
        reps: 15,
        defaultKg: 90,
      },
    ],
  },
  REST: {
    code: 'REST',
    title: 'DESCANSO',
    subtitle: 'Recuperação Ativa & Regeneração Muscular',
    exercises: [],
  },
};

export const WORKOUTS: WorkoutsMap = DEFAULT_WORKOUTS;

export function normalizeWorkoutCode(raw: string): string {
  const cleaned = normalizeSearchText(raw)
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9_-]+/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 16);
  return cleaned || 'TREINO';
}

export function buildWarmupLabel(pct: number | null): string {
  if (pct === null) return '—';
  return `1x 15 reps (${Math.round(pct * 100)}%)`;
}

export function buildPrepLabel(pct: number | null): string {
  if (pct === null) return '—';
  return `1x 8 reps (${Math.round(pct * 100)}%)`;
}

export function buildValidLabel(sets: number, reps: number): string {
  return `${sets}x ${reps} reps (100%)`;
}

export function createExerciseFromCatalog(
  workoutCode: string,
  item: ExerciseCatalogItem,
  existingIds: Set<string>,
  defaultKg = 20
): ExerciseDefinition {
  const baseId = `${slugifyText(workoutCode)}-${slugifyText(item.id)}`;
  let uniqueId = baseId;
  let suffix = 2;
  while (existingIds.has(uniqueId)) {
    uniqueId = `${baseId}-${suffix}`;
    suffix += 1;
  }
  existingIds.add(uniqueId);

  return {
    id: uniqueId,
    catalogId: item.id,
    name: item.name,
    muscleGroup: item.muscleGroup,
    equipment: item.equipment,
    warmupLabel: buildWarmupLabel(item.defaultWarmupPct),
    warmupPct: item.defaultWarmupPct,
    prepLabel: buildPrepLabel(item.defaultPrepPct),
    prepPct: item.defaultPrepPct,
    validLabel: buildValidLabel(item.defaultSets, item.defaultReps),
    sets: item.defaultSets,
    reps: item.defaultReps,
    defaultKg: sanitizeNonNegativeNumber(defaultKg, 20),
    restSeconds: 90,
  };
}

function buildExercisesFromCatalogIds(
  workoutCode: string,
  specs: { id: string; sets?: number; reps?: number; kg: number }[]
): ExerciseDefinition[] {
  const usedIds = new Set<string>();
  const catalogById = new Map(SYSTEM_EXERCISE_CATALOG.map((c) => [c.id, c]));
  const result: ExerciseDefinition[] = [];

  for (const spec of specs) {
    const item = catalogById.get(spec.id);
    if (!item) continue;
    const base = createExerciseFromCatalog(workoutCode, item, usedIds, spec.kg);
    const sets = spec.sets ?? base.sets;
    const reps = spec.reps ?? base.reps;
    result.push({
      ...base,
      sets,
      reps,
      validLabel: buildValidLabel(sets, reps),
    });
  }

  return result;
}

export function ensureRestWorkout(workouts: WorkoutsMap): WorkoutsMap {
  if (workouts[REST_CODE]) {
    return workouts;
  }
  return {
    ...workouts,
    [REST_CODE]: {
      code: REST_CODE,
      title: 'DESCANSO',
      subtitle: 'Recuperação Ativa & Regeneração Muscular',
      exercises: [],
    },
  };
}

export function cloneWorkoutsMap(workouts: WorkoutsMap): WorkoutsMap {
  const copy: WorkoutsMap = {};
  for (const [code, def] of Object.entries(workouts)) {
    copy[code] = {
      ...def,
      exercises: def.exercises.map((ex) => ({ ...ex })),
    };
  }
  return ensureRestWorkout(copy);
}

export const WORKOUT_PRESETS: WorkoutPreset[] = [
  {
    id: 'fithub-default',
    name: 'Meu Treino Padrão (ABC + Upper/Lower)',
    description: 'Divisão original: Seg A, Ter B, Qua C, Qui Descanso, Sex Upper, Sáb Lower.',
    schedule: { ...DEFAULT_SCHEDULE },
    workouts: cloneWorkoutsMap(DEFAULT_WORKOUTS),
  },
  {
    id: 'ppl-6x',
    name: 'Push / Pull / Legs (6x)',
    description: 'Empurrar, Puxar e Pernas duas vezes na semana com 1 descanso no domingo.',
    schedule: {
      '0': 'REST',
      '1': 'PUSH',
      '2': 'PULL',
      '3': 'LEGS',
      '4': 'PUSH',
      '5': 'PULL',
      '6': 'LEGS',
    },
    workouts: ensureRestWorkout({
      PUSH: {
        code: 'PUSH',
        title: 'PUSH (Empurrar)',
        subtitle: 'Peito, Ombros e Tríceps',
        exercises: buildExercisesFromCatalogIds('PUSH', [
          { id: 'supino-reto-barra', sets: 3, reps: 8, kg: 60 },
          { id: 'supino-inclinado-halteres', sets: 3, reps: 10, kg: 24 },
          { id: 'voador', sets: 3, reps: 12, kg: 45 },
          { id: 'desenvolvimento-halteres', sets: 3, reps: 10, kg: 18 },
          { id: 'elevacao-lateral', sets: 4, reps: 12, kg: 10 },
          { id: 'triceps-corda-polia', sets: 3, reps: 12, kg: 25 },
          { id: 'triceps-frances-polia', sets: 3, reps: 10, kg: 25 },
        ]),
      },
      PULL: {
        code: 'PULL',
        title: 'PULL (Puxar)',
        subtitle: 'Costas, Posterior de Ombro e Bíceps',
        exercises: buildExercisesFromCatalogIds('PULL', [
          { id: 'puxada-pronada', sets: 3, reps: 10, kg: 55 },
          { id: 'remada-curvada-barra', sets: 3, reps: 8, kg: 50 },
          { id: 'remada-baixa-neutra', sets: 3, reps: 10, kg: 55 },
          { id: 'crucifixo-inverso', sets: 3, reps: 12, kg: 12 },
          { id: 'rosca-direta-barra-w', sets: 3, reps: 10, kg: 24 },
          { id: 'rosca-martelo-halteres', sets: 3, reps: 10, kg: 14 },
        ]),
      },
      LEGS: {
        code: 'LEGS',
        title: 'LEGS (Pernas Completo)',
        subtitle: 'Quadríceps, Isquiotibiais, Glúteos e Panturrilha',
        exercises: buildExercisesFromCatalogIds('LEGS', [
          { id: 'agachamento-livre-barra', sets: 3, reps: 8, kg: 80 },
          { id: 'leg-45', sets: 3, reps: 10, kg: 160 },
          { id: 'cadeira-extensora', sets: 3, reps: 12, kg: 50 },
          { id: 'levantamento-terra-romeno', sets: 3, reps: 8, kg: 70 },
          { id: 'mesa-flexora', sets: 3, reps: 10, kg: 40 },
          { id: 'panturrilha-em-pe-maquina', sets: 4, reps: 15, kg: 70 },
          { id: 'abdominal-supra-polia', sets: 3, reps: 15, kg: 30 },
        ]),
      },
    }),
  },
  {
    id: 'upper-lower-4x',
    name: 'Upper / Lower (4x)',
    description: '4 treinos semanais equilibrados (Seg/Ter/Qui/Sex) com 3 dias de recuperação.',
    schedule: {
      '0': 'REST',
      '1': 'UPPER-A',
      '2': 'LOWER-A',
      '3': 'REST',
      '4': 'UPPER-B',
      '5': 'LOWER-B',
      '6': 'REST',
    },
    workouts: ensureRestWorkout({
      'UPPER-A': {
        code: 'UPPER-A',
        title: 'UPPER A',
        subtitle: 'Superiores Foco em Força',
        exercises: buildExercisesFromCatalogIds('UPPER-A', [
          { id: 'supino-reto-barra', sets: 3, reps: 6, kg: 65 },
          { id: 'remada-curvada-barra', sets: 3, reps: 8, kg: 55 },
          { id: 'desenvolvimento-militar-barra', sets: 3, reps: 8, kg: 35 },
          { id: 'puxada-neutra-aberta', sets: 3, reps: 10, kg: 55 },
          { id: 'triceps-pulley', sets: 3, reps: 10, kg: 35 },
          { id: 'rosca-direta-barra-w', sets: 3, reps: 10, kg: 24 },
        ]),
      },
      'LOWER-A': {
        code: 'LOWER-A',
        title: 'LOWER A',
        subtitle: 'Inferiores Foco em Quadríceps',
        exercises: buildExercisesFromCatalogIds('LOWER-A', [
          { id: 'agachamento-livre-barra', sets: 3, reps: 8, kg: 80 },
          { id: 'leg-45', sets: 3, reps: 10, kg: 170 },
          { id: 'cadeira-extensora', sets: 3, reps: 12, kg: 55 },
          { id: 'mesa-flexora', sets: 3, reps: 10, kg: 40 },
          { id: 'panturrilha-em-pe-maquina', sets: 4, reps: 15, kg: 75 },
          { id: 'prancha-isometrica', sets: 3, reps: 45, kg: 0 },
        ]),
      },
      'UPPER-B': {
        code: 'UPPER-B',
        title: 'UPPER B',
        subtitle: 'Superiores Foco em Hipertrofia',
        exercises: buildExercisesFromCatalogIds('UPPER-B', [
          { id: 'supino-inclinado-halteres', sets: 3, reps: 10, kg: 26 },
          { id: 'remada-baixa-neutra', sets: 3, reps: 10, kg: 55 },
          { id: 'voador', sets: 3, reps: 12, kg: 45 },
          { id: 'elevacao-lateral-polia', sets: 4, reps: 12, kg: 10 },
          { id: 'biceps-bayesian', sets: 3, reps: 12, kg: 14 },
          { id: 'triceps-frances-polia', sets: 3, reps: 12, kg: 24 },
        ]),
      },
      'LOWER-B': {
        code: 'LOWER-B',
        title: 'LOWER B',
        subtitle: 'Inferiores Foco em Posterior e Glúteos',
        exercises: buildExercisesFromCatalogIds('LOWER-B', [
          { id: 'levantamento-terra-romeno', sets: 3, reps: 8, kg: 70 },
          { id: 'agachamento-bulgaro', sets: 3, reps: 10, kg: 16 },
          { id: 'elevacao-pelvica-barra', sets: 3, reps: 10, kg: 80 },
          { id: 'cadeira-flexora', sets: 3, reps: 10, kg: 45 },
          { id: 'cadeira-abdutora', sets: 3, reps: 15, kg: 50 },
          { id: 'panturrilha-sentado', sets: 4, reps: 15, kg: 40 },
        ]),
      },
    }),
  },
  {
    id: 'abc-3x',
    name: 'ABC Clássico (3x)',
    description: 'Treino tradicional em 3 dias (Seg, Qua, Sex) ideal para rotina enxuta.',
    schedule: {
      '0': 'REST',
      '1': 'A',
      '2': 'REST',
      '3': 'B',
      '4': 'REST',
      '5': 'C',
      '6': 'REST',
    },
    workouts: ensureRestWorkout({
      A: {
        code: 'A',
        title: 'TREINO A',
        subtitle: 'Peito, Ombro e Tríceps',
        exercises: buildExercisesFromCatalogIds('A', [
          { id: 'supino-reto-halteres', sets: 3, reps: 10, kg: 26 },
          { id: 'supino-inclinado-maquina', sets: 3, reps: 10, kg: 50 },
          { id: 'cross-over', sets: 3, reps: 12, kg: 20 },
          { id: 'desenvolvimento-maquina', sets: 3, reps: 10, kg: 35 },
          { id: 'elevacao-lateral', sets: 3, reps: 12, kg: 10 },
          { id: 'triceps-pulley', sets: 3, reps: 12, kg: 30 },
        ]),
      },
      B: {
        code: 'B',
        title: 'TREINO B',
        subtitle: 'Costas, Bíceps e Abdômen',
        exercises: buildExercisesFromCatalogIds('B', [
          { id: 'puxada-pronada', sets: 3, reps: 10, kg: 55 },
          { id: 'remada-articulada-maquina', sets: 3, reps: 10, kg: 50 },
          { id: 'pulldown-polia-corda', sets: 3, reps: 12, kg: 30 },
          { id: 'crucifixo-inverso', sets: 3, reps: 12, kg: 10 },
          { id: 'rosca-alternada-halteres', sets: 3, reps: 10, kg: 14 },
          { id: 'abdominal-supra-polia', sets: 3, reps: 15, kg: 30 },
        ]),
      },
      C: {
        code: 'C',
        title: 'TREINO C',
        subtitle: 'Pernas e Panturrilha',
        exercises: buildExercisesFromCatalogIds('C', [
          { id: 'agachamento-hack', sets: 3, reps: 10, kg: 75 },
          { id: 'leg-45', sets: 3, reps: 10, kg: 160 },
          { id: 'cadeira-extensora', sets: 3, reps: 12, kg: 50 },
          { id: 'stiff-halteres', sets: 3, reps: 10, kg: 22 },
          { id: 'cadeira-flexora', sets: 3, reps: 10, kg: 45 },
          { id: 'panturrilha-pe-leg45', sets: 4, reps: 15, kg: 80 },
        ]),
      },
    }),
  },
  {
    id: 'fullbody-3x',
    name: 'Full Body (3x)',
    description: 'Corpo inteiro em 3 sessões semanais (Seg, Qua, Sex) com alta frequência.',
    schedule: {
      '0': 'REST',
      '1': 'FB-A',
      '2': 'REST',
      '3': 'FB-B',
      '4': 'REST',
      '5': 'FB-C',
      '6': 'REST',
    },
    workouts: ensureRestWorkout({
      'FB-A': {
        code: 'FB-A',
        title: 'FULL BODY A',
        subtitle: 'Base Composta + Superiores e Inferiores',
        exercises: buildExercisesFromCatalogIds('FB-A', [
          { id: 'agachamento-livre-barra', sets: 3, reps: 8, kg: 75 },
          { id: 'supino-reto-barra', sets: 3, reps: 8, kg: 60 },
          { id: 'remada-curvada-barra', sets: 3, reps: 8, kg: 50 },
          { id: 'elevacao-lateral', sets: 3, reps: 12, kg: 10 },
          { id: 'panturrilha-em-pe-maquina', sets: 3, reps: 15, kg: 70 },
        ]),
      },
      'FB-B': {
        code: 'FB-B',
        title: 'FULL BODY B',
        subtitle: 'Cadeia Posterior + Puxada + Braços',
        exercises: buildExercisesFromCatalogIds('FB-B', [
          { id: 'levantamento-terra-romeno', sets: 3, reps: 8, kg: 70 },
          { id: 'desenvolvimento-halteres', sets: 3, reps: 10, kg: 18 },
          { id: 'puxada-neutra-aberta', sets: 3, reps: 10, kg: 55 },
          { id: 'cadeira-extensora', sets: 3, reps: 12, kg: 50 },
          { id: 'rosca-martelo-halteres', sets: 2, reps: 12, kg: 14 },
          { id: 'triceps-corda-polia', sets: 2, reps: 12, kg: 25 },
        ]),
      },
      'FB-C': {
        code: 'FB-C',
        title: 'FULL BODY C',
        subtitle: 'Máquinas, Unilaterais e Core',
        exercises: buildExercisesFromCatalogIds('FB-C', [
          { id: 'leg-45', sets: 3, reps: 10, kg: 160 },
          { id: 'supino-inclinado-halteres', sets: 3, reps: 10, kg: 24 },
          { id: 'remada-baixa-neutra', sets: 3, reps: 10, kg: 55 },
          { id: 'mesa-flexora', sets: 3, reps: 12, kg: 40 },
          { id: 'elevacao-pelvica-maquina', sets: 3, reps: 12, kg: 70 },
          { id: 'abdominal-supra-polia', sets: 3, reps: 15, kg: 30 },
        ]),
      },
    }),
  },
];

export function getOrderedWorkoutCodes(
  workouts: WorkoutsMap,
  includeRest = false
): WorkoutCode[] {
  const keys = Object.keys(workouts).filter((k) => k !== REST_CODE);
  return includeRest ? [...keys, REST_CODE] : keys;
}

export function getAllWorkoutExercises(
  workouts: WorkoutsMap
): (ExerciseDefinition & { workoutCode: WorkoutCode })[] {
  return getOrderedWorkoutCodes(workouts, false).flatMap((code) =>
    (workouts[code]?.exercises ?? []).map((exercise) => ({
      ...exercise,
      workoutCode: code,
    }))
  );
}

export const ALL_EXERCISES: (ExerciseDefinition & { workoutCode: WorkoutCode })[] =
  getAllWorkoutExercises(DEFAULT_WORKOUTS);

export function getDefaultWeightsFromWorkouts(
  workouts: WorkoutsMap
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const exercise of getAllWorkoutExercises(workouts)) {
    map[exercise.id] = exercise.defaultKg;
  }
  return map;
}

export function getDefaultWeightsMap(): Record<string, number> {
  return getDefaultWeightsFromWorkouts(DEFAULT_WORKOUTS);
}

export function sanitizeNonNegativeNumber(
  value: unknown,
  fallback = 0,
  integer = false
): number {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.replace(',', '.'))
        : Number.NaN;

  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback;
  }

  return integer ? Math.floor(parsed) : Math.round(parsed * 100) / 100;
}

export function calcPercentageKg(
  workKg: number,
  pct: number | null
): number | null {
  if (pct === null) return null;
  const safeWork = sanitizeNonNegativeNumber(workKg, 0);
  // Arredonda para múltiplo de 0.5 kg mais próximo para precisão prática de academia
  return Math.round(safeWork * pct * 2) / 2;
}

export function formatKg(value: number | null): string {
  if (value === null) return '—';
  return Number.isInteger(value) ? `${value} kg` : `${value.toFixed(1)} kg`;
}

export function isValidWorkoutCode(value: unknown): value is WorkoutCode {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 32;
}

export function isValidDateIso(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function sanitizeNullablePct(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = sanitizeNonNegativeNumber(value, -1);
  if (num <= 0 || num > 1) return null;
  return num;
}

export function sanitizeRestSeconds(value: unknown, fallback = 90): number {
  const num = sanitizeNonNegativeNumber(value, fallback, true);
  return Math.min(600, Math.max(0, num));
}

export function validateAndSanitizeSchedule(
  raw: unknown,
  workouts: WorkoutsMap
): ScheduleMap | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const rawSchedule = raw as Record<string, unknown>;
  const sanitizedSchedule: ScheduleMap = { ...DEFAULT_SCHEDULE };
  for (const day of DAYS_OF_WEEK) {
    const val = rawSchedule[day.key];
    if (!isValidWorkoutCode(val) || isDangerousObjectKey(val.trim())) {
      return null;
    }
    const normalized = normalizeWorkoutCode(val);
    sanitizedSchedule[day.key] = Object.prototype.hasOwnProperty.call(
      workouts,
      normalized
    )
      ? normalized
      : REST_CODE;
  }
  return sanitizedSchedule;
}

export function validateAndSanitizeWorkouts(raw: unknown): WorkoutsMap | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const obj = raw as Record<string, unknown>;
  const sanitized: WorkoutsMap = {};

  for (const [rawCode, rawDef] of Object.entries(obj)) {
    if (isDangerousObjectKey(rawCode)) continue;
    if (!rawDef || typeof rawDef !== 'object' || Array.isArray(rawDef)) {
      continue;
    }
    const code = normalizeWorkoutCode(rawCode);
    if (isDangerousObjectKey(code)) continue;
    const def = rawDef as Record<string, unknown>;
    const title = sanitizeTextField(
      def.title,
      MAX_TITLE_LENGTH,
      code === REST_CODE ? 'DESCANSO' : `TREINO ${code}`
    );
    const subtitle =
      typeof def.subtitle === 'string'
        ? sanitizeTextField(def.subtitle, MAX_SUBTITLE_LENGTH, '')
        : code === REST_CODE
          ? 'Recuperação Ativa & Regeneração Muscular'
          : 'Treino Personalizado';

    const rawExercises = Array.isArray(def.exercises) ? def.exercises : [];
    const exercises: ExerciseDefinition[] = [];
    const seenIds = new Set<string>();

    for (const rawEx of rawExercises) {
      if (!rawEx || typeof rawEx !== 'object' || Array.isArray(rawEx)) {
        continue;
      }
      const ex = rawEx as Record<string, unknown>;
      const name = sanitizeTextField(ex.name, MAX_NAME_LENGTH, '');
      if (!name) continue;

      const rawExId = sanitizeTextField(ex.id, 160, '');
      const baseId =
        rawExId && !isDangerousObjectKey(rawExId)
          ? rawExId
          : `${slugifyText(code)}-${slugifyText(name)}`;
      let uniqueId = baseId;
      let idx = 2;
      while (seenIds.has(uniqueId) || isDangerousObjectKey(uniqueId)) {
        uniqueId = `${baseId}-${idx}`;
        idx += 1;
      }
      seenIds.add(uniqueId);

      const sets = Math.min(
        MAX_SETS,
        Math.max(1, sanitizeNonNegativeNumber(ex.sets, 3, true))
      );
      const reps = Math.min(
        MAX_REPS,
        Math.max(1, sanitizeNonNegativeNumber(ex.reps, 10, true))
      );
      const defaultKg = Math.min(
        MAX_WEIGHT_KG,
        sanitizeNonNegativeNumber(ex.defaultKg, 20)
      );
      const warmupPct = sanitizeNullablePct(ex.warmupPct);
      const prepPct = sanitizeNullablePct(ex.prepPct);

      exercises.push({
        id: uniqueId,
        name,
        muscleGroup: sanitizeTextField(ex.muscleGroup, 60, 'Geral'),
        warmupLabel: sanitizeTextField(
          ex.warmupLabel,
          MAX_SUBTITLE_LENGTH,
          buildWarmupLabel(warmupPct)
        ),
        warmupPct,
        prepLabel: sanitizeTextField(
          ex.prepLabel,
          MAX_SUBTITLE_LENGTH,
          buildPrepLabel(prepPct)
        ),
        prepPct,
        validLabel: sanitizeTextField(
          ex.validLabel,
          MAX_SUBTITLE_LENGTH,
          buildValidLabel(sets, reps)
        ),
        sets,
        reps,
        defaultKg,
        restSeconds: sanitizeRestSeconds(ex.restSeconds, 90),
        catalogId:
          typeof ex.catalogId === 'string' && ex.catalogId.trim()
            ? sanitizeTextField(ex.catalogId, 160, '') || undefined
            : undefined,
        equipment:
          typeof ex.equipment === 'string' && ex.equipment.trim()
            ? sanitizeTextField(ex.equipment, 60, '') || undefined
            : undefined,
      });
    }

    sanitized[code] = {
      code,
      title,
      subtitle,
      exercises: code === REST_CODE ? [] : exercises,
    };
  }

  if (Object.keys(sanitized).length === 0) {
    return null;
  }

  return ensureRestWorkout(sanitized);
}

export function validateAndSanitizeCatalogItems(
  raw: unknown
): ExerciseCatalogItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ExerciseCatalogItem[] = [];
  const seen = new Set<string>();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const name = sanitizeTextField(row.name, MAX_NAME_LENGTH, '');
    if (!name) continue;

    const rawId = sanitizeTextField(row.id, 160, '');
    const id =
      rawId && !isDangerousObjectKey(rawId)
        ? rawId
        : `custom-${slugifyText(name)}`;
    if (seen.has(id) || isDangerousObjectKey(id)) continue;
    seen.add(id);

    items.push({
      id,
      name,
      muscleGroup: sanitizeTextField(row.muscleGroup, 60, 'Geral'),
      equipment: sanitizeTextField(row.equipment, 60, 'Livre / Acessório'),
      defaultSets: Math.min(
        MAX_SETS,
        Math.max(1, sanitizeNonNegativeNumber(row.defaultSets, 3, true))
      ),
      defaultReps: Math.min(
        MAX_REPS,
        Math.max(1, sanitizeNonNegativeNumber(row.defaultReps, 10, true))
      ),
      defaultWarmupPct: sanitizeNullablePct(row.defaultWarmupPct),
      defaultPrepPct: sanitizeNullablePct(row.defaultPrepPct),
      isSystem: Boolean(row.isSystem),
    });
  }

  return items;
}

export function createDefaultWeeklyPlan(): WeeklyPlan {
  return {
    id: DEFAULT_WEEKLY_PLAN_ID,
    name: 'Meu Treino Semanal',
    description: 'Divisão ABC + Upper/Lower',
    schedule: { ...DEFAULT_SCHEDULE },
    workouts: cloneWorkoutsMap(DEFAULT_WORKOUTS),
  };
}

export function cloneWeeklyPlan(plan: WeeklyPlan): WeeklyPlan {
  return {
    ...plan,
    schedule: { ...plan.schedule },
    workouts: cloneWorkoutsMap(plan.workouts),
  };
}

export function generateUniquePlanId(
  name: string,
  existingIds: Set<string>
): string {
  const base = slugifyText(name) || 'treino-semanal';
  let candidate = base;
  let suffix = 2;
  while (existingIds.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  existingIds.add(candidate);
  return candidate;
}

export function getNextAvailableWorkoutCode(workouts: WorkoutsMap): string {
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  for (const letter of letters) {
    if (!workouts[letter]) return letter;
  }
  let idx = 1;
  while (workouts[`T${idx}`]) {
    idx += 1;
  }
  return `T${idx}`;
}

export function createEmptyWeeklyPlan(
  name: string,
  description: string,
  existingIds: Set<string>
): WeeklyPlan {
  const cleanName = name.trim() || 'Novo Treino Semanal';
  const id = generateUniquePlanId(cleanName, existingIds);
  return {
    id,
    name: cleanName,
    description:
      description.trim() ||
      'Treino montado do zero dia a dia com exercícios, descansos e cargas',
    schedule: {
      '0': REST_CODE,
      '1': 'A',
      '2': REST_CODE,
      '3': REST_CODE,
      '4': REST_CODE,
      '5': REST_CODE,
      '6': REST_CODE,
    },
    workouts: ensureRestWorkout({
      A: {
        code: 'A',
        title: 'TREINO A',
        subtitle: 'Treino de Segunda-feira',
        exercises: [],
      },
    }),
    createdAt: new Date().toISOString(),
  };
}

export function createWeeklyPlanFromPreset(
  preset: WorkoutPreset,
  existingIds: Set<string>,
  customName?: string
): WeeklyPlan {
  const finalName = (customName ?? preset.name).trim() || preset.name;
  const id = generateUniquePlanId(finalName, existingIds);
  return {
    id,
    name: finalName,
    description: preset.description,
    schedule: { ...preset.schedule },
    workouts: cloneWorkoutsMap(preset.workouts),
    createdAt: new Date().toISOString(),
  };
}

export function validateAndSanitizeWeeklyPlan(raw: unknown): WeeklyPlan | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const workouts = validateAndSanitizeWorkouts(obj.workouts);
  if (!workouts) return null;

  const schedule =
    validateAndSanitizeSchedule(obj.schedule, workouts) ??
    ({
      '0': REST_CODE,
      '1': REST_CODE,
      '2': REST_CODE,
      '3': REST_CODE,
      '4': REST_CODE,
      '5': REST_CODE,
      '6': REST_CODE,
    } as ScheduleMap);

  const name = sanitizeTextField(obj.name, MAX_TITLE_LENGTH, 'Treino Semanal');
  const rawId = sanitizeTextField(obj.id, MAX_TITLE_LENGTH, '');
  const id = rawId ? slugifyText(rawId) : slugifyText(name);

  return {
    id,
    name,
    description:
      typeof obj.description === 'string'
        ? sanitizeTextField(obj.description, MAX_SUBTITLE_LENGTH, '')
        : 'Plano semanal personalizado',
    schedule,
    workouts,
    createdAt:
      typeof obj.createdAt === 'string'
        ? sanitizeTextField(obj.createdAt, 40, '') || undefined
        : undefined,
  };
}

export function parseWeeklyPlansEnvelope(
  raw: unknown,
  fallbackSchedule?: ScheduleMap
): WeeklyPlansState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;

  if (Array.isArray(obj.plans)) {
    const plans: WeeklyPlan[] = [];
    const seenIds = new Set<string>();
    for (const rawPlan of obj.plans) {
      const sanitized = validateAndSanitizeWeeklyPlan(rawPlan);
      if (!sanitized) continue;
      const uniqueId = generateUniquePlanId(sanitized.id, seenIds);
      plans.push({ ...sanitized, id: uniqueId });
    }
    if (plans.length === 0) return null;
    const requestedActive =
      typeof obj.activePlanId === 'string' ? obj.activePlanId : '';
    const activePlanId = plans.some((p) => p.id === requestedActive)
      ? requestedActive
      : plans[0].id;

    return {
      version: 3,
      activePlanId,
      plans,
    };
  }

  // Retrocompatibilidade com formato v2 (WorkoutsMap direto)
  const legacyWorkouts = validateAndSanitizeWorkouts(raw);
  if (!legacyWorkouts) return null;

  const baseSchedule =
    (fallbackSchedule
      ? validateAndSanitizeSchedule(fallbackSchedule, legacyWorkouts)
      : null) ??
    validateAndSanitizeSchedule(DEFAULT_SCHEDULE, legacyWorkouts) ?? {
      '0': REST_CODE,
      '1': REST_CODE,
      '2': REST_CODE,
      '3': REST_CODE,
      '4': REST_CODE,
      '5': REST_CODE,
      '6': REST_CODE,
    };

  return {
    version: 3,
    activePlanId: DEFAULT_WEEKLY_PLAN_ID,
    plans: [
      {
        id: DEFAULT_WEEKLY_PLAN_ID,
        name: 'Meu Treino Semanal',
        description: 'Divisão ABC + Upper/Lower',
        schedule: baseSchedule,
        workouts: legacyWorkouts,
      },
    ],
  };
}

export function validateAndSanitizeBackup(raw: unknown): {
  valid: boolean;
  data?: BackupPayload;
  error?: string;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'O arquivo JSON deve ser um objeto válido.' };
  }

  const obj = raw as Record<string, unknown>;

  const sanitizedWorkouts = obj.workouts
    ? validateAndSanitizeWorkouts(obj.workouts)
    : null;
  if (obj.workouts !== undefined && !sanitizedWorkouts) {
    return {
      valid: false,
      error: 'Estrutura inválida: campo "workouts" malformado.',
    };
  }

  let sanitizedWeeklyPlans: WeeklyPlan[] | undefined;
  if (obj.weeklyPlans !== undefined) {
    if (!Array.isArray(obj.weeklyPlans)) {
      return {
        valid: false,
        error: 'Estrutura inválida: campo "weeklyPlans" deve ser uma lista.',
      };
    }
    const parsedPlans: WeeklyPlan[] = [];
    const seenIds = new Set<string>();
    for (const rawPlan of obj.weeklyPlans) {
      const p = validateAndSanitizeWeeklyPlan(rawPlan);
      if (!p) {
        return {
          valid: false,
          error: 'Estrutura inválida: item malformado em "weeklyPlans".',
        };
      }
      const uniqueId = generateUniquePlanId(p.id, seenIds);
      parsedPlans.push({ ...p, id: uniqueId });
    }
    if (parsedPlans.length > 0) {
      sanitizedWeeklyPlans = parsedPlans;
    }
  }

  const requestedActivePlanId =
    typeof obj.activePlanId === 'string' ? obj.activePlanId : undefined;
  const activeWeeklyPlan =
    sanitizedWeeklyPlans && sanitizedWeeklyPlans.length > 0
      ? sanitizedWeeklyPlans.find((p) => p.id === requestedActivePlanId) ??
        sanitizedWeeklyPlans[0]
      : undefined;

  const effectiveWorkouts =
    sanitizedWorkouts ?? activeWeeklyPlan?.workouts ?? DEFAULT_WORKOUTS;
  const sanitizedCustomCatalog = validateAndSanitizeCatalogItems(
    obj.customCatalog
  );

  const sanitizedSchedule = validateAndSanitizeSchedule(
    obj.schedule,
    effectiveWorkouts
  );
  if (!sanitizedSchedule) {
    return {
      valid: false,
      error: 'Estrutura inválida: campo "schedule" ausente ou inválido.',
    };
  }

  if (
    !obj.weights ||
    typeof obj.weights !== 'object' ||
    Array.isArray(obj.weights)
  ) {
    return {
      valid: false,
      error: 'Estrutura inválida: campo "weights" ausente ou incorreto.',
    };
  }

  const rawWeights = obj.weights as Record<string, unknown>;
  const sanitizedWeights: Record<string, number> =
    getDefaultWeightsFromWorkouts(effectiveWorkouts);
  if (sanitizedWeeklyPlans) {
    for (const plan of sanitizedWeeklyPlans) {
      Object.assign(
        sanitizedWeights,
        getDefaultWeightsFromWorkouts(plan.workouts)
      );
    }
  }
  for (const [exerciseId, val] of Object.entries(rawWeights)) {
    if (isDangerousObjectKey(exerciseId)) continue;
    const cleanId = sanitizeTextField(exerciseId, 160, '');
    if (!cleanId || isDangerousObjectKey(cleanId)) continue;
    sanitizedWeights[cleanId] = Math.min(
      MAX_WEIGHT_KG,
      sanitizeNonNegativeNumber(val, sanitizedWeights[cleanId] ?? 0)
    );
  }

  if (!Array.isArray(obj.attendanceLogs)) {
    return {
      valid: false,
      error: 'Estrutura inválida: "attendanceLogs" deve ser uma lista.',
    };
  }

  const sanitizedAttendance: AttendanceLog[] = [];
  for (const item of obj.attendanceLogs) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Registro inválido em "attendanceLogs".' };
    }
    const row = item as Record<string, unknown>;
    if (
      !isValidDateIso(row.log_date) ||
      !isValidWorkoutCode(row.workout_code) ||
      (row.status !== 'completed' &&
        row.status !== 'missed' &&
        row.status !== 'rest')
    ) {
      return {
        valid: false,
        error:
          'Registro em "attendanceLogs" possui data, treino ou status inválido.',
      };
    }
    const sanitizedNotes =
      typeof row.notes === 'string'
        ? sanitizeTextField(row.notes, MAX_NOTES_LENGTH, '') || null
        : null;
    sanitizedAttendance.push({
      id:
        typeof row.id === 'string'
          ? sanitizeTextField(row.id, 80, '') || undefined
          : undefined,
      log_date: row.log_date,
      workout_code: normalizeWorkoutCode(row.workout_code),
      status: row.status,
      notes: sanitizedNotes,
      tonnage_kg: Math.min(
        MAX_TONNAGE_KG,
        sanitizeNonNegativeNumber(row.tonnage_kg, 0)
      ),
      created_at:
        typeof row.created_at === 'string'
          ? sanitizeTextField(row.created_at, 40, '') || undefined
          : undefined,
    });
  }

  if (!Array.isArray(obj.exerciseLogs)) {
    return {
      valid: false,
      error: 'Estrutura inválida: "exerciseLogs" deve ser uma lista.',
    };
  }

  const sanitizedExercises: ExerciseLog[] = [];
  for (const item of obj.exerciseLogs) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Registro inválido em "exerciseLogs".' };
    }
    const row = item as Record<string, unknown>;
    if (
      !isValidDateIso(row.log_date) ||
      !isValidWorkoutCode(row.workout_code) ||
      typeof row.exercise_id !== 'string' ||
      typeof row.exercise_name !== 'string' ||
      typeof row.muscle_group !== 'string'
    ) {
      return {
        valid: false,
        error:
          'Registro em "exerciseLogs" possui campos obrigatórios inválidos.',
      };
    }
    const cleanExId = sanitizeTextField(row.exercise_id, 160, '');
    const cleanExName = sanitizeTextField(row.exercise_name, MAX_NAME_LENGTH, '');
    const cleanMuscle = sanitizeTextField(row.muscle_group, 60, 'Geral');
    if (!cleanExId || !cleanExName || isDangerousObjectKey(cleanExId)) {
      continue;
    }

    const workWeight = Math.min(
      MAX_WEIGHT_KG,
      sanitizeNonNegativeNumber(row.work_weight_kg, 0)
    );
    const reps = Math.min(
      MAX_REPS,
      sanitizeNonNegativeNumber(row.reps_performed, 0, true)
    );
    const sets = Math.min(
      MAX_SETS,
      sanitizeNonNegativeNumber(row.sets_performed, 0, true)
    );

    sanitizedExercises.push({
      id:
        typeof row.id === 'string'
          ? sanitizeTextField(row.id, 80, '') || undefined
          : undefined,
      log_date: row.log_date,
      workout_code: normalizeWorkoutCode(row.workout_code),
      exercise_id: cleanExId,
      exercise_name: cleanExName,
      muscle_group: cleanMuscle,
      work_weight_kg: workWeight,
      reps_performed: reps,
      sets_performed: sets,
      tonnage_kg: Math.min(
        MAX_TONNAGE_KG,
        Math.round(workWeight * reps * sets * 100) / 100
      ),
      created_at:
        typeof row.created_at === 'string'
          ? sanitizeTextField(row.created_at, 40, '') || undefined
          : undefined,
    });
  }

  const sanitizedBodyWeights = validateAndSanitizeBodyWeightLogs(
    obj.bodyWeightLogs
  );
  const sanitizedSetLogsByDate = validateAndSanitizeSetLogsByDate(
    obj.setLogsByDate
  );
  const sanitizedVideoUrls = validateAndSanitizeVideoUrlsMap(
    obj.customVideoUrls
  );

  return {
    valid: true,
    data: {
      version: typeof obj.version === 'string' ? obj.version : '3.1',
      exportedAt:
        typeof obj.exportedAt === 'string'
          ? obj.exportedAt
          : new Date().toISOString(),
      schedule: sanitizedSchedule,
      workouts: sanitizedWorkouts ?? undefined,
      weeklyPlans: sanitizedWeeklyPlans,
      activePlanId: activeWeeklyPlan?.id,
      customCatalog:
        sanitizedCustomCatalog.length > 0 ? sanitizedCustomCatalog : undefined,
      weights: sanitizedWeights,
      attendanceLogs: sanitizedAttendance,
      exerciseLogs: sanitizedExercises,
      bodyWeightLogs:
        sanitizedBodyWeights.length > 0 ? sanitizedBodyWeights : undefined,
      setLogsByDate:
        Object.keys(sanitizedSetLogsByDate).length > 0
          ? sanitizedSetLogsByDate
          : undefined,
      customVideoUrls:
        Object.keys(sanitizedVideoUrls).length > 0
          ? sanitizedVideoUrls
          : undefined,
    },
  };
}

export function validateAndSanitizeVideoUrlsMap(
  raw: unknown
): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const map: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!k || isDangerousObjectKey(k) || typeof v !== 'string') continue;
    const cleanKey = sanitizeTextField(k, 160, '');
    const cleanUrl = sanitizeTextField(v, 600, '');
    if (!cleanKey || isDangerousObjectKey(cleanKey) || !cleanUrl) continue;
    try {
      const parsed = new URL(cleanUrl);
      if (parsed.protocol === 'https:') {
        map[cleanKey] = parsed.toString();
      }
    } catch {
      // Ignora URLs inválidas
    }
  }
  return map;
}

export function estimateOneRepMax(weightKg: number, reps: number): number {
  const w = sanitizeNonNegativeNumber(weightKg, 0);
  const r = sanitizeNonNegativeNumber(reps, 0, true);
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return w;
  // Fórmula de Epley limitada a 30 reps para evitar distorção em altas repetições
  const cappedReps = Math.min(30, r);
  return Math.round(w * (1 + cappedReps / 30) * 10) / 10;
}

export function applyDeloadWeight(weightKg: number, factor = 0.8): number {
  const safe = sanitizeNonNegativeNumber(weightKg, 0);
  if (safe <= 0) return 0;
  return Math.round(safe * factor * 2) / 2;
}

export function calculatePlateBreakdown(
  targetKg: number,
  barKg: number,
  sides: 1 | 2 = 2,
  availablePlates: number[] = [25, 20, 15, 10, 5, 2.5, 1.25]
): PlateBreakdown {
  const safeTarget = Math.min(
    MAX_WEIGHT_KG,
    sanitizeNonNegativeNumber(targetKg, 0)
  );
  const safeBar = Math.min(200, sanitizeNonNegativeNumber(barKg, 0));
  const netKg = Math.max(0, safeTarget - safeBar);
  const perSide = netKg / sides;

  let remaining = Math.round(perSide * 1000) / 1000;
  const sortedPlates = [...availablePlates]
    .filter((p) => p > 0)
    .sort((a, b) => b - a);
  const platesPerSide: { plate: number; count: number }[] = [];

  for (const plate of sortedPlates) {
    if (remaining + 0.001 < plate) continue;
    const count = Math.floor((remaining + 0.001) / plate);
    if (count > 0) {
      platesPerSide.push({ plate, count });
      remaining = Math.max(0, Math.round((remaining - count * plate) * 1000) / 1000);
    }
  }

  const loadedPerSide = platesPerSide.reduce(
    (acc, p) => acc + p.plate * p.count,
    0
  );
  const achievedTotalKg =
    safeTarget <= safeBar
      ? safeTarget
      : Math.round((safeBar + loadedPerSide * sides) * 100) / 100;
  const remainderKg = Math.max(
    0,
    Math.round((safeTarget - achievedTotalKg) * 100) / 100
  );

  return {
    targetKg: safeTarget,
    barKg: safeBar,
    sides,
    weightPerSide: Math.round(perSide * 100) / 100,
    platesPerSide,
    achievedTotalKg,
    remainderKg,
  };
}

export function validateAndSanitizeBodyWeightLogs(
  raw: unknown
): BodyWeightLog[] {
  if (!Array.isArray(raw)) return [];
  const byDate = new Map<string, BodyWeightLog>();

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    if (!isValidDateIso(row.log_date)) continue;
    const weight = sanitizeNonNegativeNumber(row.weight_kg, 0);
    if (weight < MIN_BODY_WEIGHT_KG || weight > MAX_BODY_WEIGHT_KG) continue;
    const notes =
      typeof row.notes === 'string'
        ? sanitizeTextField(row.notes, 500, '') || null
        : null;
    byDate.set(row.log_date, {
      id:
        typeof row.id === 'string'
          ? sanitizeTextField(row.id, 80, '') || undefined
          : undefined,
      log_date: row.log_date,
      weight_kg: Math.round(weight * 10) / 10,
      notes,
      created_at:
        typeof row.created_at === 'string'
          ? sanitizeTextField(row.created_at, 40, '') || undefined
          : undefined,
    });
  }

  return Array.from(byDate.values()).sort((a, b) =>
    a.log_date.localeCompare(b.log_date)
  );
}

export function validateAndSanitizeSetLogsByDate(
  raw: unknown
): Record<string, Record<string, SetEntry[]>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, Record<string, SetEntry[]>> = {};

  for (const [dateKey, dayVal] of Object.entries(
    raw as Record<string, unknown>
  )) {
    if (!isValidDateIso(dateKey) || isDangerousObjectKey(dateKey)) continue;
    if (!dayVal || typeof dayVal !== 'object' || Array.isArray(dayVal)) continue;

    const cleanDay: Record<string, SetEntry[]> = {};
    for (const [exId, setsVal] of Object.entries(
      dayVal as Record<string, unknown>
    )) {
      if (!exId || isDangerousObjectKey(exId) || !Array.isArray(setsVal)) {
        continue;
      }
      const cleanSets: SetEntry[] = [];
      for (let i = 0; i < Math.min(setsVal.length, MAX_SETS); i += 1) {
        const s = setsVal[i];
        if (!s || typeof s !== 'object' || Array.isArray(s)) continue;
        const sr = s as Record<string, unknown>;
        const rawRir = sr.rir;
        const rir: RirValue | null =
          rawRir === 0 || rawRir === 1 || rawRir === 2 || rawRir === 3
            ? rawRir
            : null;
        cleanSets.push({
          setNumber: i + 1,
          kg: Math.min(MAX_WEIGHT_KG, sanitizeNonNegativeNumber(sr.kg, 0)),
          reps: Math.min(MAX_REPS, sanitizeNonNegativeNumber(sr.reps, 0, true)),
          rir,
          done: Boolean(sr.done),
        });
      }
      if (cleanSets.length > 0) {
        cleanDay[exId] = cleanSets;
      }
    }
    if (Object.keys(cleanDay).length > 0) {
      result[dateKey] = cleanDay;
    }
  }

  return result;
}
