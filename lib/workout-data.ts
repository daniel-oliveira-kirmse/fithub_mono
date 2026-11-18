export type WorkoutCode = 'A' | 'B' | 'C' | 'UPPER' | 'LOWER' | 'REST';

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
}

export interface WorkoutDefinition {
  code: WorkoutCode;
  title: string;
  subtitle: string;
  exercises: ExerciseDefinition[];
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

export interface BackupPayload {
  version: string;
  exportedAt: string;
  schedule: ScheduleMap;
  weights: Record<string, number>;
  attendanceLogs: AttendanceLog[];
  exerciseLogs: ExerciseLog[];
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

export const DEFAULT_SCHEDULE: ScheduleMap = {
  '0': 'REST',
  '1': 'A',
  '2': 'B',
  '3': 'C',
  '4': 'REST',
  '5': 'UPPER',
  '6': 'LOWER',
};

export const WORKOUTS: Record<WorkoutCode, WorkoutDefinition> = {
  A: {
    code: 'A',
    title: 'TREINO A',
    subtitle: 'Peito com Estímulo em Tríceps e Ombro',
    exercises: [
      {
        id: 'a-voador',
        name: 'Voador',
        muscleGroup: 'Peito',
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
        name: 'Supino Reto na Máquina',
        muscleGroup: 'Peito',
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
        name: 'Supino Inclinado com Halteres',
        muscleGroup: 'Peito',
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
        name: 'Cross Over',
        muscleGroup: 'Peito',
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
        name: 'Desenvolvimento Máquina',
        muscleGroup: 'Ombros',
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
        name: 'Elevação Lateral',
        muscleGroup: 'Ombros',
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
        name: 'Tríceps Pulley',
        muscleGroup: 'Tríceps',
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
        name: 'Tríceps Francês',
        muscleGroup: 'Tríceps',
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
        name: 'ABS',
        muscleGroup: 'Abdômen',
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
        name: 'Puxada Neutra Aberta',
        muscleGroup: 'Costas',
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
        name: 'Remada Cavalinho Aberta',
        muscleGroup: 'Costas',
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
        name: 'Remada Baixa Neutra',
        muscleGroup: 'Costas',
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
        name: 'Pulldown Polia com Corda',
        muscleGroup: 'Costas',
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
        name: 'Crucifixo Inverso',
        muscleGroup: 'Ombros',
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
        name: 'Bíceps Banco Scott',
        muscleGroup: 'Bíceps',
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
        name: 'Bíceps Bayesian',
        muscleGroup: 'Bíceps',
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
        name: 'Panturrilha em Pé ou no Leg 45',
        muscleGroup: 'Panturrilha',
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
        name: 'Cadeira Extensora',
        muscleGroup: 'Quadríceps',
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
        name: 'Leg 45',
        muscleGroup: 'Quadríceps',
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
        name: 'Agachamento Hack',
        muscleGroup: 'Quadríceps',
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
        name: 'Mesa Flexora',
        muscleGroup: 'Isquiotibiais',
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
        name: 'Cadeira Flexora',
        muscleGroup: 'Isquiotibiais',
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
        name: 'Voador',
        muscleGroup: 'Peito',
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
        name: 'Cross Over',
        muscleGroup: 'Peito',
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
        name: 'Elevação Lateral',
        muscleGroup: 'Ombros',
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
        name: 'Tríceps Francês na Polia',
        muscleGroup: 'Tríceps',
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
        name: 'Puxada Pronada',
        muscleGroup: 'Costas',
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
        name: 'Remada Baixa',
        muscleGroup: 'Costas',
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
        name: 'Bíceps Bayesian',
        muscleGroup: 'Bíceps',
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
        name: 'ABS',
        muscleGroup: 'Abdômen',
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
        name: 'Cadeira Extensora',
        muscleGroup: 'Quadríceps',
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
        name: 'Leg 45',
        muscleGroup: 'Quadríceps',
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
        name: 'Agachamento Hack',
        muscleGroup: 'Quadríceps',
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
        name: 'Mesa Flexora',
        muscleGroup: 'Isquiotibiais',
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
        name: 'Cadeira Flexora',
        muscleGroup: 'Isquiotibiais',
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
        name: 'Panturrilha',
        muscleGroup: 'Panturrilha',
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

export const ALL_EXERCISES: (ExerciseDefinition & { workoutCode: WorkoutCode })[] =
  (['A', 'B', 'C', 'UPPER', 'LOWER'] as WorkoutCode[]).flatMap((code) =>
    WORKOUTS[code].exercises.map((exercise) => ({
      ...exercise,
      workoutCode: code,
    }))
  );

export function getDefaultWeightsMap(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const exercise of ALL_EXERCISES) {
    map[exercise.id] = exercise.defaultKg;
  }
  return map;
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
  return (
    typeof value === 'string' &&
    (WORKOUT_CODES as readonly string[]).includes(value)
  );
}

export function isValidDateIso(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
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

  if (
    !obj.schedule ||
    typeof obj.schedule !== 'object' ||
    Array.isArray(obj.schedule)
  ) {
    return {
      valid: false,
      error: 'Estrutura inválida: campo "schedule" ausente ou incorreto.',
    };
  }

  const rawSchedule = obj.schedule as Record<string, unknown>;
  const sanitizedSchedule: ScheduleMap = { ...DEFAULT_SCHEDULE };
  for (const day of DAYS_OF_WEEK) {
    const val = rawSchedule[day.key];
    if (!isValidWorkoutCode(val)) {
      return {
        valid: false,
        error: `Agenda inválida no dia ${day.full} (chave "${day.key}").`,
      };
    }
    sanitizedSchedule[day.key] = val;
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
  const sanitizedWeights: Record<string, number> = getDefaultWeightsMap();
  for (const [exerciseId, val] of Object.entries(rawWeights)) {
    sanitizedWeights[exerciseId] = sanitizeNonNegativeNumber(
      val,
      sanitizedWeights[exerciseId] ?? 0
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
        error: 'Registro em "attendanceLogs" possui data, treino ou status inválido.',
      };
    }
    sanitizedAttendance.push({
      id: typeof row.id === 'string' ? row.id : undefined,
      log_date: row.log_date,
      workout_code: row.workout_code,
      status: row.status,
      notes: typeof row.notes === 'string' ? row.notes : null,
      tonnage_kg: sanitizeNonNegativeNumber(row.tonnage_kg, 0),
      created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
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
        error: 'Registro em "exerciseLogs" possui campos obrigatórios inválidos.',
      };
    }
    const workWeight = sanitizeNonNegativeNumber(row.work_weight_kg, 0);
    const reps = sanitizeNonNegativeNumber(row.reps_performed, 0, true);
    const sets = sanitizeNonNegativeNumber(row.sets_performed, 0, true);

    sanitizedExercises.push({
      id: typeof row.id === 'string' ? row.id : undefined,
      log_date: row.log_date,
      workout_code: row.workout_code,
      exercise_id: row.exercise_id,
      exercise_name: row.exercise_name,
      muscle_group: row.muscle_group,
      work_weight_kg: workWeight,
      reps_performed: reps,
      sets_performed: sets,
      tonnage_kg: Math.round(workWeight * reps * sets * 100) / 100,
      created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
    });
  }

  return {
    valid: true,
    data: {
      version: typeof obj.version === 'string' ? obj.version : '1.0',
      exportedAt:
        typeof obj.exportedAt === 'string'
          ? obj.exportedAt
          : new Date().toISOString(),
      schedule: sanitizedSchedule,
      weights: sanitizedWeights,
      attendanceLogs: sanitizedAttendance,
      exerciseLogs: sanitizedExercises,
    },
  };
}
