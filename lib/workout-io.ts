import {
  type ExerciseCatalogItem,
  SYSTEM_EXERCISE_CATALOG,
  findCatalogExerciseByName,
  normalizeSearchText,
  slugifyText,
} from './exercise-catalog';
import {
  MAX_IMPORT_EXERCISES,
  MAX_IMPORT_TEXT_CHARS,
  MAX_NAME_LENGTH,
  MAX_REPS,
  MAX_SETS,
  MAX_SUBTITLE_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_WEIGHT_KG,
  escapeCsvCellSafe,
  isDangerousObjectKey,
  sanitizeTextField,
  stripFormulaPrefix,
} from './security';
import {
  DAYS_OF_WEEK,
  type DayOfWeekKey,
  type ExerciseDefinition,
  REST_CODE,
  type ScheduleMap,
  WEEK_DAYS_MON_FIRST,
  type WorkoutCode,
  type WorkoutsMap,
  buildPrepLabel,
  buildValidLabel,
  buildWarmupLabel,
  calcPercentageKg,
  formatKg,
  getOrderedWorkoutCodes,
  normalizeWorkoutCode,
  sanitizeNonNegativeNumber,
  sanitizeRestSeconds,
} from './workout-data';

export interface WorkoutImportResult {
  format: 'markdown' | 'csv';
  planName?: string;
  workouts: WorkoutsMap;
  scheduleOverrides: Partial<ScheduleMap>;
  weightsOverrides: Record<string, number>;
  warnings: string[];
  totalWorkouts: number;
  totalExercises: number;
  error?: string;
}

const DAY_ALIASES: Record<string, DayOfWeekKey> = {
  '0': '0',
  dom: '0',
  domingo: '0',
  sun: '0',
  sunday: '0',
  '1': '1',
  seg: '1',
  segunda: '1',
  'segunda-feira': '1',
  'segunda feira': '1',
  mon: '1',
  monday: '1',
  '2': '2',
  ter: '2',
  terca: '2',
  'terca-feira': '2',
  'terca feira': '2',
  tue: '2',
  tuesday: '2',
  '3': '3',
  qua: '3',
  quarta: '3',
  'quarta-feira': '3',
  'quarta feira': '3',
  wed: '3',
  wednesday: '3',
  '4': '4',
  qui: '4',
  quinta: '4',
  'quinta-feira': '4',
  'quinta feira': '4',
  thu: '4',
  thursday: '4',
  '5': '5',
  sex: '5',
  sexta: '5',
  'sexta-feira': '5',
  'sexta feira': '5',
  fri: '5',
  friday: '5',
  '6': '6',
  sab: '6',
  sabado: '6',
  sat: '6',
  saturday: '6',
};

const REST_ALIASES = new Set([
  'rest',
  'descanso',
  'folga',
  'off',
  'recuperacao',
  'dia de descanso',
]);

export function parseDayOfWeekKey(raw: string): DayOfWeekKey | null {
  const norm = normalizeSearchText(raw).replace(/[.:]/g, '').trim();
  if (!norm) return null;
  if (DAY_ALIASES[norm]) return DAY_ALIASES[norm];
  const firstToken = norm.split(/[\s,/;-]+/)[0];
  return DAY_ALIASES[firstToken] ?? null;
}

export function isRestKeyword(raw: string): boolean {
  const norm = normalizeSearchText(raw);
  return REST_ALIASES.has(norm);
}

function stripMarkdownFormatting(value: string): string {
  return value
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .trim();
}

function parsePercentFraction(raw: string): number | null {
  const clean = stripMarkdownFormatting(raw);
  if (!clean || clean === '—' || clean === '-' || clean.toLowerCase() === 'sem') {
    return null;
  }
  // Pega apenas a parte antes da seta (ex: "1x 15 reps (30-40%) → 16 kg")
  const beforeArrow = clean.split('→')[0];
  const rangeMatch = beforeArrow.match(/(\d+(?:[.,]\d+)?)\s*[-a]\s*(\d+(?:[.,]\d+)?)\s*%/i);
  if (rangeMatch) {
    const a = Number(rangeMatch[1].replace(',', '.'));
    const b = Number(rangeMatch[2].replace(',', '.'));
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
      return Math.round(((a + b) / 2) * 100) / 10000;
    }
  }
  const singlePctMatch = beforeArrow.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (singlePctMatch) {
    const pct = Number(singlePctMatch[1].replace(',', '.'));
    if (Number.isFinite(pct) && pct > 0 && pct <= 100) {
      return Math.round((pct / 100) * 1000) / 1000;
    }
  }
  const rawNum = Number(beforeArrow.replace(',', '.'));
  if (Number.isFinite(rawNum) && rawNum > 0 && rawNum <= 1) {
    return Math.round(rawNum * 1000) / 1000;
  }
  return null;
}

function parseSetsAndReps(
  raw: string,
  fallbackSets = 3,
  fallbackReps = 10
): { sets: number; reps: number; validLabel?: string } {
  const clean = stripMarkdownFormatting(raw);
  if (!clean) {
    return { sets: fallbackSets, reps: fallbackReps };
  }

  // Ex: "3x 6-8 reps (100%)", "4x12", "3 x 10", "3 séries de 12"
  const xRange = clean.match(/(\d+)\s*[x×]\s*(\d+)\s*[-–a]\s*(\d+)/i);
  if (xRange) {
    const sets = Math.max(1, Number(xRange[1]));
    const maxReps = Math.max(1, Number(xRange[3]));
    return { sets, reps: maxReps, validLabel: clean };
  }

  const xSingle = clean.match(/(\d+)\s*[x×]\s*(\d+)/i);
  if (xSingle) {
    const sets = Math.max(1, Number(xSingle[1]));
    const reps = Math.max(1, Number(xSingle[2]));
    return { sets, reps, validLabel: clean };
  }

  const seriesOnly = clean.match(/(\d+)\s*[x×]\s*.*falha/i);
  if (seriesOnly) {
    const sets = Math.max(1, Number(seriesOnly[1]));
    return { sets, reps: fallbackReps, validLabel: clean };
  }

  return { sets: fallbackSets, reps: fallbackReps, validLabel: clean };
}

function parseWeightKg(raw: string, fallback = 20): number {
  const clean = stripMarkdownFormatting(raw);
  if (!clean || clean === '—' || clean === '-') return fallback;
  const match = clean.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return fallback;
  return sanitizeNonNegativeNumber(match[1], fallback);
}

function parseRestSecondsValue(raw: string, fallback = 90): number {
  const clean = stripMarkdownFormatting(raw).toLowerCase();
  if (!clean || clean === '—' || clean === '-') return fallback;
  const minMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*min\b/);
  if (minMatch) {
    return sanitizeRestSeconds(Math.round(Number(minMatch[1].replace(',', '.')) * 60), fallback);
  }
  const numMatch = clean.match(/(\d+)/);
  if (!numMatch) return fallback;
  return sanitizeRestSeconds(Number(numMatch[1]), fallback);
}

function buildUniqueExerciseId(
  workoutCode: string,
  name: string,
  catalogItem: ExerciseCatalogItem | undefined,
  usedIds: Set<string>
): string {
  const baseSlug = catalogItem
    ? catalogItem.id
    : slugifyText(name);
  const baseId = `${slugifyText(workoutCode)}-${baseSlug}`;
  let candidate = baseId;
  let count = 2;
  while (usedIds.has(candidate)) {
    candidate = `${baseId}-${count}`;
    count += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

function createImportedExercise(
  workoutCode: string,
  params: {
    name: string;
    muscleGroup?: string;
    sets?: number;
    reps?: number;
    validLabel?: string;
    warmupPct?: number | null;
    warmupLabel?: string;
    prepPct?: number | null;
    prepLabel?: string;
    weightKg?: number;
    restSeconds?: number;
  },
  catalog: ExerciseCatalogItem[],
  usedIds: Set<string>
): ExerciseDefinition {
  const safeRawName = stripFormulaPrefix(
    sanitizeTextField(params.name, MAX_NAME_LENGTH, 'Exercício')
  );
  const resolvedName = safeRawName || 'Exercício';
  const catalogItem = findCatalogExerciseByName(resolvedName, catalog);
  const rawMuscle = stripFormulaPrefix(
    sanitizeTextField(params.muscleGroup, 60, '')
  );
  const resolvedMuscle =
    rawMuscle && rawMuscle !== '—'
      ? rawMuscle
      : catalogItem?.muscleGroup ?? 'Geral';
  const sets = Math.min(
    MAX_SETS,
    Math.max(1, params.sets ?? catalogItem?.defaultSets ?? 3)
  );
  const reps = Math.min(
    MAX_REPS,
    Math.max(1, params.reps ?? catalogItem?.defaultReps ?? 10)
  );
  const warmupPct =
    params.warmupPct !== undefined
      ? params.warmupPct
      : catalogItem?.defaultWarmupPct ?? null;
  const prepPct =
    params.prepPct !== undefined
      ? params.prepPct
      : catalogItem?.defaultPrepPct ?? null;
  const defaultKg = Math.min(
    MAX_WEIGHT_KG,
    sanitizeNonNegativeNumber(params.weightKg ?? 20, 20)
  );
  const restSeconds = sanitizeRestSeconds(params.restSeconds, 90);

  return {
    id: buildUniqueExerciseId(workoutCode, resolvedName, catalogItem, usedIds),
    catalogId: catalogItem?.id,
    name: resolvedName,
    muscleGroup: resolvedMuscle,
    equipment: catalogItem?.equipment,
    warmupPct,
    warmupLabel:
      params.warmupLabel && params.warmupLabel !== '—'
        ? sanitizeTextField(
            stripFormulaPrefix(params.warmupLabel.split('→')[0]),
            MAX_SUBTITLE_LENGTH,
            buildWarmupLabel(warmupPct)
          )
        : buildWarmupLabel(warmupPct),
    prepPct,
    prepLabel:
      params.prepLabel && params.prepLabel !== '—'
        ? sanitizeTextField(
            stripFormulaPrefix(params.prepLabel.split('→')[0]),
            MAX_SUBTITLE_LENGTH,
            buildPrepLabel(prepPct)
          )
        : buildPrepLabel(prepPct),
    validLabel: sanitizeTextField(
      params.validLabel ? stripFormulaPrefix(params.validLabel) : '',
      MAX_SUBTITLE_LENGTH,
      buildValidLabel(sets, reps)
    ),
    sets,
    reps,
    defaultKg,
    restSeconds,
  };
}

// ================= CSV PARSER =================

function detectCsvDelimiter(firstLine: string): string {
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && ch in counts) {
      counts[ch] += 1;
    }
  }
  if (counts[';'] >= counts[','] && counts[';'] > 0) return ';';
  if (counts['\t'] > counts[','] && counts['\t'] > 0) return '\t';
  return ',';
}

function parseCsvMatrix(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const cleanText = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < cleanText.length; i += 1) {
    const ch = cleanText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleanText[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }

  return rows;
}

type CsvColumnKey =
  | 'workout'
  | 'subtitle'
  | 'day'
  | 'exercise'
  | 'muscle'
  | 'warmup'
  | 'prep'
  | 'valid'
  | 'sets'
  | 'reps'
  | 'weight'
  | 'rest';

function mapCsvHeader(header: string): CsvColumnKey | null {
  const norm = normalizeSearchText(header).replace(/[\s_-]+/g, '');
  if (['treino', 'workout', 'codigo', 'code', 'divisao', 'ficha'].includes(norm)) {
    return 'workout';
  }
  if (['subtitulo', 'subtitle', 'foco', 'descricao', 'titulo'].includes(norm)) {
    return 'subtitle';
  }
  if (['dia', 'diasemana', 'weekday', 'agenda', 'day'].includes(norm)) {
    return 'day';
  }
  if (['exercicio', 'exercise', 'nome', 'name', 'movimento'].includes(norm)) {
    return 'exercise';
  }
  if (['musculo', 'muscle', 'grupo', 'grupomuscular', 'musclegroup'].includes(norm)) {
    return 'muscle';
  }
  if (['aquecimento', 'warmup', 'aquecimentopct', 'warmuppct'].includes(norm)) {
    return 'warmup';
  }
  if (['preparatoria', 'prep', 'preparatoriapct', 'preppct'].includes(norm)) {
    return 'prep';
  }
  if (['seriesvalidas', 'validas', 'seriesreps', 'prescricao'].includes(norm)) {
    return 'valid';
  }
  if (['series', 'sets'].includes(norm)) {
    return 'sets';
  }
  if (['reps', 'repeticoes', 'repetitions'].includes(norm)) {
    return 'reps';
  }
  if (['carga100kg', 'carga100', 'carga', 'peso', 'weight', 'kg', 'cargakg'].includes(norm)) {
    return 'weight';
  }
  if (['descanso', 'descansoseg', 'descansos', 'rest', 'restseconds', 'rests', 'pausa'].includes(norm)) {
    return 'rest';
  }
  return null;
}

export function parseWorkoutCsv(
  rawText: string,
  catalog: ExerciseCatalogItem[] = SYSTEM_EXERCISE_CATALOG
): WorkoutImportResult {
  const warnings: string[] = [];
  if (rawText.length > MAX_IMPORT_TEXT_CHARS) {
    return {
      format: 'csv',
      workouts: {},
      scheduleOverrides: {},
      weightsOverrides: {},
      warnings,
      totalWorkouts: 0,
      totalExercises: 0,
      error: `O arquivo/texto excede o limite máximo de segurança (${MAX_IMPORT_TEXT_CHARS.toLocaleString('pt-BR')} caracteres).`,
    };
  }
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return {
      format: 'csv',
      workouts: {},
      scheduleOverrides: {},
      weightsOverrides: {},
      warnings,
      totalWorkouts: 0,
      totalExercises: 0,
      error: 'O conteúdo CSV está vazio.',
    };
  }

  const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
  const delimiter = detectCsvDelimiter(firstLine);
  const matrix = parseCsvMatrix(trimmed, delimiter);

  if (matrix.length < 2) {
    return {
      format: 'csv',
      workouts: {},
      scheduleOverrides: {},
      weightsOverrides: {},
      warnings,
      totalWorkouts: 0,
      totalExercises: 0,
      error: 'O CSV precisa ter uma linha de cabeçalho e ao menos uma linha de exercício.',
    };
  }

  const headerRow = matrix[0];
  const colIndex: Partial<Record<CsvColumnKey, number>> = {};
  headerRow.forEach((col, idx) => {
    const mapped = mapCsvHeader(col);
    if (mapped && colIndex[mapped] === undefined) {
      colIndex[mapped] = idx;
    }
  });

  if (colIndex.exercise === undefined) {
    return {
      format: 'csv',
      workouts: {},
      scheduleOverrides: {},
      weightsOverrides: {},
      warnings,
      totalWorkouts: 0,
      totalExercises: 0,
      error:
        'Cabeçalho "Exercicio" não encontrado no CSV. Use o modelo CSV ou inclua uma coluna chamada Exercicio.',
    };
  }

  const workouts: WorkoutsMap = {};
  const scheduleOverrides: Partial<ScheduleMap> = {};
  const weightsOverrides: Record<string, number> = {};
  const usedIdsByWorkout: Record<string, Set<string>> = {};
  let importedCount = 0;

  for (let r = 1; r < matrix.length; r += 1) {
    if (importedCount >= MAX_IMPORT_EXERCISES) {
      warnings.push(
        `Limite de segurança atingido: apenas os primeiros ${MAX_IMPORT_EXERCISES} exercícios foram importados.`
      );
      break;
    }
    const row = matrix[r];
    const getCell = (key: CsvColumnKey): string => {
      const idx = colIndex[key];
      return idx !== undefined ? (row[idx] ?? '').trim() : '';
    };

    const rawDay = getCell('day');
    const dayKey = rawDay ? parseDayOfWeekKey(rawDay) : null;
    const rawWorkout = getCell('workout');
    const rawExercise = getCell('exercise');

    if (
      (rawWorkout && isRestKeyword(rawWorkout)) ||
      (!rawExercise && rawExercise === '' && dayKey !== null)
    ) {
      if (dayKey !== null) {
        scheduleOverrides[dayKey] = REST_CODE;
      }
      continue;
    }

    if (!rawExercise) {
      continue;
    }

    const code = rawWorkout
      ? normalizeWorkoutCode(rawWorkout.replace(/^treino\s+/i, ''))
      : dayKey !== null
        ? DAYS_OF_WEEK[Number(dayKey)].short
        : 'A';

    if (isDangerousObjectKey(code)) {
      continue;
    }

    if (isRestKeyword(code)) {
      if (dayKey !== null) {
        scheduleOverrides[dayKey] = REST_CODE;
      }
      continue;
    }

    if (dayKey !== null) {
      scheduleOverrides[dayKey] = code;
    }

    if (!Object.prototype.hasOwnProperty.call(workouts, code)) {
      const subtitle = sanitizeTextField(
        stripFormulaPrefix(getCell('subtitle')),
        MAX_SUBTITLE_LENGTH,
        'Treino Importado via CSV'
      );
      workouts[code] = {
        code,
        title: sanitizeTextField(
          code.length <= 2 ? `TREINO ${code}` : code,
          MAX_TITLE_LENGTH,
          `TREINO ${code}`
        ),
        subtitle,
        exercises: [],
      };
      usedIdsByWorkout[code] = new Set<string>();
    }

    const catalogMatch = findCatalogExerciseByName(rawExercise, catalog);
    const validRaw = getCell('valid');
    const setsRaw = getCell('sets');
    const repsRaw = getCell('reps');

    let sets = catalogMatch?.defaultSets ?? 3;
    let reps = catalogMatch?.defaultReps ?? 10;
    let validLabel: string | undefined;

    if (validRaw) {
      const parsed = parseSetsAndReps(validRaw, sets, reps);
      sets = parsed.sets;
      reps = parsed.reps;
      validLabel = parsed.validLabel;
    }
    if (setsRaw) {
      sets = Math.max(1, sanitizeNonNegativeNumber(setsRaw, sets, true));
    }
    if (repsRaw) {
      reps = Math.max(1, sanitizeNonNegativeNumber(repsRaw, reps, true));
    }
    if (!validLabel) {
      validLabel = buildValidLabel(sets, reps);
    }

    const warmupRaw = getCell('warmup');
    const prepRaw = getCell('prep');
    const weightRaw = getCell('weight');
    const restRaw = getCell('rest');

    const warmupPct = warmupRaw ? parsePercentFraction(warmupRaw) : undefined;
    const prepPct = prepRaw ? parsePercentFraction(prepRaw) : undefined;
    const weightKg = weightRaw ? parseWeightKg(weightRaw, 20) : 20;
    const restSeconds = restRaw ? parseRestSecondsValue(restRaw, 90) : 90;

    const exerciseDef = createImportedExercise(
      code,
      {
        name: rawExercise,
        muscleGroup: getCell('muscle'),
        sets,
        reps,
        validLabel,
        warmupPct,
        warmupLabel: warmupRaw,
        prepPct,
        prepLabel: prepRaw,
        weightKg,
        restSeconds,
      },
      catalog,
      usedIdsByWorkout[code]
    );

    if (!exerciseDef.catalogId && exerciseDef.muscleGroup === 'Geral') {
      warnings.push(
        `Exercício "${exerciseDef.name}" sem grupo muscular informado (definido como "Geral").`
      );
    }

    workouts[code].exercises.push(exerciseDef);
    weightsOverrides[exerciseDef.id] = exerciseDef.defaultKg;
    importedCount += 1;
  }

  const workoutCount = Object.keys(workouts).length;
  const exerciseCount = Object.values(workouts).reduce(
    (acc, w) => acc + w.exercises.length,
    0
  );

  if (workoutCount === 0 && Object.keys(scheduleOverrides).length === 0) {
    return {
      format: 'csv',
      workouts: {},
      scheduleOverrides: {},
      weightsOverrides: {},
      warnings,
      totalWorkouts: 0,
      totalExercises: 0,
      error: 'Nenhum treino ou exercício válido encontrado no CSV.',
    };
  }

  return {
    format: 'csv',
    workouts,
    scheduleOverrides,
    weightsOverrides,
    warnings: Array.from(new Set(warnings)),
    totalWorkouts: workoutCount,
    totalExercises: exerciseCount,
  };
}

// ================= MARKDOWN PARSER =================

function parseWorkoutHeading(rawHeading: string): {
  code: string;
  title: string;
  subtitle: string;
  dayKey: DayOfWeekKey | null;
  isRestSection: boolean;
} {
  let clean = stripMarkdownFormatting(rawHeading).trim();
  let dayKey: DayOfWeekKey | null = null;

  // Detecta prefixo de dia da semana: "Segunda: Treino A — Peito" ou "Segunda-feira - Push"
  const dayPrefixMatch = clean.match(/^([A-Za-zÀ-ÿ0-9-]+)\s*[:–—-]\s*(.+)$/);
  if (dayPrefixMatch) {
    const possibleDay = parseDayOfWeekKey(dayPrefixMatch[1]);
    if (possibleDay !== null) {
      dayKey = possibleDay;
      clean = dayPrefixMatch[2].trim();
    }
  }

  // Separa título e subtítulo em "TREINO A — Peito" ou "PUSH - Peito e Tríceps"
  const splitParts = clean.split(/\s+[—–-]\s+|\s*:\s*/);
  const titlePart = (splitParts[0] ?? clean).trim();
  const subtitlePart = splitParts.slice(1).join(' — ').trim();

  if (isRestKeyword(titlePart) || isRestKeyword(clean)) {
    return {
      code: REST_CODE,
      title: 'DESCANSO',
      subtitle: subtitlePart || 'Recuperação Ativa',
      dayKey,
      isRestSection: true,
    };
  }

  // Extrai código removendo "Treino " e parênteses explicativos como "(Empurrar)"
  const strippedForCode = titlePart
    .replace(/^treino\s+/i, '')
    .replace(/\([^)]*\)/g, '')
    .trim();
  const code = normalizeWorkoutCode(strippedForCode || titlePart);

  return {
    code,
    title: titlePart,
    subtitle: subtitlePart || 'Treino Importado via Markdown',
    dayKey,
    isRestSection: false,
  };
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isMarkdownSeparatorRow(cells: string[]): boolean {
  return (
    cells.length > 0 &&
    cells.every((c) => /^:?-{2,}:?$/.test(c.replace(/\s+/g, '')))
  );
}

type MdTableColKey =
  | 'exercise'
  | 'muscle'
  | 'warmup'
  | 'prep'
  | 'valid'
  | 'sets'
  | 'reps'
  | 'weight'
  | 'rest';

function mapMdTableHeaders(cells: string[]): Partial<Record<MdTableColKey, number>> {
  const map: Partial<Record<MdTableColKey, number>> = {};
  cells.forEach((cell, idx) => {
    const norm = normalizeSearchText(stripMarkdownFormatting(cell)).replace(/[\s_-]+/g, '');
    if (['exercicio', 'exercise', 'nome', 'name', 'movimento'].includes(norm)) {
      map.exercise = idx;
    } else if (['musculo', 'muscle', 'grupo', 'grupomuscular'].includes(norm)) {
      map.muscle = idx;
    } else if (['aquecimento', 'warmup'].includes(norm)) {
      map.warmup = idx;
    } else if (['preparatoria', 'prep'].includes(norm)) {
      map.prep = idx;
    } else if (['seriesvalidas', 'validas', 'seriesreps', 'prescricao'].includes(norm)) {
      map.valid = idx;
    } else if (['series', 'sets'].includes(norm)) {
      map.sets = idx;
    } else if (['reps', 'repeticoes'].includes(norm)) {
      map.reps = idx;
    } else if (['carga100%', 'carga100', 'carga', 'peso', 'weight', 'kg'].includes(norm)) {
      map.weight = idx;
    } else if (['descanso', 'descanso(s)', 'descansoseg', 'rest', 'pausa'].includes(norm)) {
      map.rest = idx;
    }
  });
  return map;
}

function parseBulletExerciseLine(line: string): {
  name: string;
  muscleGroup?: string;
  sets?: number;
  reps?: number;
  validLabel?: string;
  weightKg?: number;
  restSeconds?: number;
} | null {
  const withoutMarker = line
    .trim()
    .replace(/^([-*+]|\d+[.)])\s+/, '')
    .trim();
  if (!withoutMarker) return null;

  let text = stripMarkdownFormatting(withoutMarker);
  let weightKg: number | undefined;
  let sets: number | undefined;
  let reps: number | undefined;
  let validLabel: string | undefined;
  let muscleGroup: string | undefined;
  let restSeconds: number | undefined;

  // Se houver separação por pipes inline: "Supino Reto | Peito | 3x8 | 60kg | 90s"
  if (text.includes('|')) {
    const parts = text.split('|').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const name = parts[0];
      for (let i = 1; i < parts.length; i += 1) {
        const part = parts[i];
        if (/\d+\s*[x×]\s*\d+/i.test(part)) {
          const parsed = parseSetsAndReps(part);
          sets = parsed.sets;
          reps = parsed.reps;
          validLabel = parsed.validLabel;
        } else if (/\d+(?:[.,]\d+)?\s*(?:s|seg|min)\b/i.test(part)) {
          restSeconds = parseRestSecondsValue(part, 90);
        } else if (/\d+(?:[.,]\d+)?\s*kg/i.test(part) || /^\d+(?:[.,]\d+)?$/.test(part)) {
          weightKg = parseWeightKg(part, 20);
        } else if (!muscleGroup) {
          muscleGroup = part;
        }
      }
      return { name, muscleGroup, sets, reps, validLabel, weightKg, restSeconds };
    }
  }

  // Extrai tempo de descanso (ex: "90s", "120 seg", "2min")
  const restMatch = text.match(/[@(-]?\s*(\d+(?:[.,]\d+)?\s*(?:s|seg|segundos|min))\b\)?/i);
  if (restMatch) {
    restSeconds = parseRestSecondsValue(restMatch[1], 90);
    text = text.replace(restMatch[0], ' ');
  }

  // Extrai carga em kg (ex: "60kg", "60 kg", "22,5 kg")
  const weightMatch = text.match(/[@(-]?\s*(\d+(?:[.,]\d+)?)\s*kg\b\)?/i);
  if (weightMatch) {
    weightKg = sanitizeNonNegativeNumber(weightMatch[1], 20);
    text = text.replace(weightMatch[0], ' ');
  }

  // Extrai séries x reps (ex: "3x 8-10", "4x12", "(3x10)")
  const setsMatch = text.match(/\(?\s*(\d+\s*[x×]\s*\d+(?:\s*[-–a]\s*\d+)?(?:\s*reps?)?)\s*\)?/i);
  if (setsMatch) {
    const parsed = parseSetsAndReps(setsMatch[1]);
    sets = parsed.sets;
    reps = parsed.reps;
    validLabel = `${sets}x ${reps} reps (100%)`;
    text = text.replace(setsMatch[0], ' ');
  }

  // Remove separadores finais sobrando (" - ", " : ", ",")
  const name = text
    .replace(/\s*[—–\-:,/|]+\s*$/g, '')
    .replace(/^\s*[—–\-:,/|]+\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!name) return null;
  return { name, muscleGroup, sets, reps, validLabel, weightKg, restSeconds };
}

export function parseWorkoutMarkdown(
  rawText: string,
  catalog: ExerciseCatalogItem[] = SYSTEM_EXERCISE_CATALOG
): WorkoutImportResult {
  const warnings: string[] = [];
  if (rawText.length > MAX_IMPORT_TEXT_CHARS) {
    return {
      format: 'markdown',
      workouts: {},
      scheduleOverrides: {},
      weightsOverrides: {},
      warnings,
      totalWorkouts: 0,
      totalExercises: 0,
      error: `O arquivo/texto excede o limite máximo de segurança (${MAX_IMPORT_TEXT_CHARS.toLocaleString('pt-BR')} caracteres).`,
    };
  }
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      format: 'markdown',
      workouts: {},
      scheduleOverrides: {},
      weightsOverrides: {},
      warnings,
      totalWorkouts: 0,
      totalExercises: 0,
      error: 'O conteúdo Markdown está vazio.',
    };
  }

  const lines = trimmed.replace(/\r\n/g, '\n').split('\n');
  const workouts: WorkoutsMap = {};
  const scheduleOverrides: Partial<ScheduleMap> = {};
  const weightsOverrides: Record<string, number> = {};
  const usedIdsByWorkout: Record<string, Set<string>> = {};

  let currentCode: string | null = null;
  let inScheduleSection = false;
  let tableHeaderMap: Partial<Record<MdTableColKey, number>> | null = null;
  let detectedPlanName: string | undefined;
  let importedCount = 0;

  const ensureWorkoutSection = (headingText: string) => {
    const parsed = parseWorkoutHeading(headingText);
    if (isDangerousObjectKey(parsed.code)) {
      currentCode = null;
      return;
    }
    if (parsed.dayKey !== null) {
      scheduleOverrides[parsed.dayKey] = parsed.code;
    }
    if (parsed.isRestSection) {
      currentCode = null;
      return;
    }
    currentCode = parsed.code;
    if (!Object.prototype.hasOwnProperty.call(workouts, currentCode)) {
      workouts[currentCode] = {
        code: currentCode,
        title: sanitizeTextField(
          stripFormulaPrefix(parsed.title),
          MAX_TITLE_LENGTH,
          `TREINO ${currentCode}`
        ),
        subtitle: sanitizeTextField(
          stripFormulaPrefix(parsed.subtitle),
          MAX_SUBTITLE_LENGTH,
          'Treino Importado via Markdown'
        ),
        exercises: [],
      };
      usedIdsByWorkout[currentCode] = new Set<string>();
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) {
      tableHeaderMap = null;
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      tableHeaderMap = null;
      const level = headingMatch[1].length;
      const headingText = stripMarkdownFormatting(headingMatch[2]);
      const normHeading = normalizeSearchText(headingText);

      if (
        normHeading.includes('agenda semanal') ||
        normHeading === 'agenda' ||
        normHeading === 'divisao semanal' ||
        normHeading === 'semana'
      ) {
        inScheduleSection = true;
        currentCode = null;
        continue;
      }

      // Captura o nome do Treino Semanal no título # principal quando houver subtítulos ##
      if (
        level === 1 &&
        (normHeading.includes('fithub') ||
          normHeading.includes('ficha atualizada') ||
          normHeading.includes('treino semanal') ||
          normHeading.includes('ficha'))
      ) {
        const cleanedPlan = headingText
          .split('— Ficha Atualizada')[0]
          .trim();
        if (
          cleanedPlan &&
          normalizeSearchText(cleanedPlan) !== 'fithub mono'
        ) {
          detectedPlanName = cleanedPlan;
        }
        inScheduleSection = false;
        currentCode = null;
        continue;
      }

      inScheduleSection = false;
      ensureWorkoutSection(headingText);
      continue;
    }

    // Seção Agenda Semanal
    if (inScheduleSection) {
      if (line.startsWith('|')) {
        const cells = splitMarkdownTableRow(line);
        if (isMarkdownSeparatorRow(cells)) continue;
        if (cells.length >= 2) {
          const dayKey = parseDayOfWeekKey(stripMarkdownFormatting(cells[0]));
          const targetRaw = stripMarkdownFormatting(cells[1]);
          if (dayKey !== null && targetRaw) {
            scheduleOverrides[dayKey] = isRestKeyword(targetRaw)
              ? REST_CODE
              : normalizeWorkoutCode(targetRaw.replace(/^treino\s+/i, ''));
          }
        }
        continue;
      }

      const listMatch = line.match(/^(?:[-*+]|\d+[.)])?\s*([A-Za-zÀ-ÿ0-9-]+)\s*[:–—-]\s*(.+)$/);
      if (listMatch) {
        const dayKey = parseDayOfWeekKey(listMatch[1]);
        const targetRaw = stripMarkdownFormatting(listMatch[2]);
        if (dayKey !== null && targetRaw) {
          scheduleOverrides[dayKey] = isRestKeyword(targetRaw)
            ? REST_CODE
            : normalizeWorkoutCode(targetRaw.replace(/^treino\s+/i, ''));
        }
      }
      continue;
    }

    // Se há exercícios antes de qualquer heading, cria o TREINO A automaticamente
    if (!currentCode && (line.startsWith('|') || /^([-*+]|\d+[.)])\s+/.test(line))) {
      ensureWorkoutSection('TREINO A — Treino Importado');
    }

    if (!currentCode) {
      continue;
    }

    // Linha de Tabela Markdown
    if (line.startsWith('|')) {
      const cells = splitMarkdownTableRow(line);
      if (isMarkdownSeparatorRow(cells)) {
        continue;
      }

      const detectedHeaders = mapMdTableHeaders(cells);
      const nextLine = (lines[i + 1] ?? '').trim();
      const nextIsSeparator =
        nextLine.startsWith('|') && isMarkdownSeparatorRow(splitMarkdownTableRow(nextLine));

      if (
        nextIsSeparator ||
        (detectedHeaders.exercise !== undefined &&
          (detectedHeaders.muscle !== undefined ||
            detectedHeaders.valid !== undefined ||
            detectedHeaders.weight !== undefined ||
            detectedHeaders.sets !== undefined))
      ) {
        tableHeaderMap = detectedHeaders;
        continue;
      }

      const getCol = (key: MdTableColKey, fallbackIdx?: number): string => {
        if (tableHeaderMap && tableHeaderMap[key] !== undefined) {
          return stripMarkdownFormatting(cells[tableHeaderMap[key] as number] ?? '');
        }
        return fallbackIdx !== undefined
          ? stripMarkdownFormatting(cells[fallbackIdx] ?? '')
          : '';
      };

      const rawName = getCol('exercise', 0);
      if (!rawName || normalizeSearchText(rawName) === 'exercicio') {
        continue;
      }

      let muscle = getCol('muscle', tableHeaderMap ? undefined : cells.length >= 5 ? 1 : undefined);
      const warmupRaw = getCol('warmup', tableHeaderMap ? undefined : cells.length >= 6 ? 2 : undefined);
      const prepRaw = getCol('prep', tableHeaderMap ? undefined : cells.length >= 6 ? 3 : undefined);
      const validRaw = getCol(
        'valid',
        tableHeaderMap ? undefined : cells.length >= 6 ? 4 : cells.length >= 3 ? 1 : undefined
      );
      const setsRaw = getCol('sets');
      const repsRaw = getCol('reps');
      const restRaw = getCol('rest');
      const weightRaw = getCol(
        'weight',
        tableHeaderMap
          ? undefined
          : cells.length >= 7
            ? 5
            : cells.length >= 2
              ? cells.length - 1
              : undefined
      );

      // Se tabela simplificada teve "Séries" na col 1 (ex: | Supino | 3x8 | 60kg |)
      if (!tableHeaderMap && muscle && /\d+\s*[x×]\s*\d+/i.test(muscle)) {
        muscle = '';
      }

      const catalogMatch = findCatalogExerciseByName(rawName, catalog);
      let sets = catalogMatch?.defaultSets ?? 3;
      let reps = catalogMatch?.defaultReps ?? 10;
      let validLabel: string | undefined;

      if (validRaw) {
        const parsed = parseSetsAndReps(validRaw, sets, reps);
        sets = parsed.sets;
        reps = parsed.reps;
        validLabel = parsed.validLabel;
      }
      if (setsRaw) {
        sets = Math.max(1, sanitizeNonNegativeNumber(setsRaw, sets, true));
      }
      if (repsRaw) {
        reps = Math.max(1, sanitizeNonNegativeNumber(repsRaw, reps, true));
      }
      if (!validLabel) {
        validLabel = buildValidLabel(sets, reps);
      }

      const warmupPct = warmupRaw ? parsePercentFraction(warmupRaw) : undefined;
      const prepPct = prepRaw ? parsePercentFraction(prepRaw) : undefined;
      const weightKg = weightRaw ? parseWeightKg(weightRaw, 20) : 20;
      const restSeconds = restRaw ? parseRestSecondsValue(restRaw, 90) : 90;

      if (importedCount >= MAX_IMPORT_EXERCISES) {
        warnings.push(
          `Limite de segurança atingido: apenas os primeiros ${MAX_IMPORT_EXERCISES} exercícios foram importados.`
        );
        break;
      }

      const exerciseDef = createImportedExercise(
        currentCode,
        {
          name: rawName,
          muscleGroup: muscle,
          sets,
          reps,
          validLabel,
          warmupPct,
          warmupLabel: warmupRaw,
          prepPct,
          prepLabel: prepRaw,
          weightKg,
          restSeconds,
        },
        catalog,
        usedIdsByWorkout[currentCode]
      );

      workouts[currentCode].exercises.push(exerciseDef);
      weightsOverrides[exerciseDef.id] = exerciseDef.defaultKg;
      importedCount += 1;
      continue;
    }

    // Linha de lista ("- Supino Reto 3x8 60kg" ou "1. Agachamento...")
    if (/^([-*+]|\d+[.)])\s+/.test(line)) {
      const parsedItem = parseBulletExerciseLine(line);
      if (!parsedItem) continue;

      if (importedCount >= MAX_IMPORT_EXERCISES) {
        warnings.push(
          `Limite de segurança atingido: apenas os primeiros ${MAX_IMPORT_EXERCISES} exercícios foram importados.`
        );
        break;
      }

      const exerciseDef = createImportedExercise(
        currentCode,
        parsedItem,
        catalog,
        usedIdsByWorkout[currentCode]
      );
      workouts[currentCode].exercises.push(exerciseDef);
      weightsOverrides[exerciseDef.id] = exerciseDef.defaultKg;
      importedCount += 1;
    }
  }

  // Remove treinos que eventualmente não receberam nenhum exercício
  for (const code of Object.keys(workouts)) {
    if (workouts[code].exercises.length === 0) {
      delete workouts[code];
    }
  }

  const totalWorkouts = Object.keys(workouts).length;
  const totalExercises = Object.values(workouts).reduce(
    (acc, w) => acc + w.exercises.length,
    0
  );

  if (totalWorkouts === 0 && Object.keys(scheduleOverrides).length === 0) {
    return {
      format: 'markdown',
      workouts: {},
      scheduleOverrides: {},
      weightsOverrides: {},
      warnings,
      totalWorkouts: 0,
      totalExercises: 0,
      error:
        'Não foi possível identificar treinos ou exercícios no Markdown. Use títulos (ex: ## TREINO A) com tabela ou lista de exercícios.',
    };
  }

  return {
    format: 'markdown',
    planName: detectedPlanName,
    workouts,
    scheduleOverrides,
    weightsOverrides,
    warnings: Array.from(new Set(warnings)),
    totalWorkouts,
    totalExercises,
  };
}

export function parseWorkoutImport(
  rawText: string,
  filename?: string,
  catalog: ExerciseCatalogItem[] = SYSTEM_EXERCISE_CATALOG
): WorkoutImportResult {
  const cleanFileName = filename
    ? filename.replace(/\.(md|markdown|csv|txt)$/i, '').replace(/[-_]+/g, ' ').trim()
    : undefined;

  const withFallbackPlanName = (res: WorkoutImportResult): WorkoutImportResult => ({
    ...res,
    planName: res.planName || cleanFileName || undefined,
  });

  const lowerName = (filename ?? '').toLowerCase();
  if (lowerName.endsWith('.csv')) {
    return withFallbackPlanName(parseWorkoutCsv(rawText, catalog));
  }
  if (lowerName.endsWith('.md') || lowerName.endsWith('.markdown')) {
    return withFallbackPlanName(parseWorkoutMarkdown(rawText, catalog));
  }

  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
  if (/^#{1,4}\s+/m.test(trimmed) || /^\|.+\|/m.test(trimmed)) {
    return withFallbackPlanName(parseWorkoutMarkdown(trimmed, catalog));
  }
  if (/[,;\t]/.test(firstLine) && mapCsvHeader(firstLine.split(/[,;\t]/)[0] ?? '') !== null) {
    return withFallbackPlanName(parseWorkoutCsv(trimmed, catalog));
  }
  if (trimmed.includes(',') || trimmed.includes(';')) {
    const csvAttempt = parseWorkoutCsv(trimmed, catalog);
    if (!csvAttempt.error) return withFallbackPlanName(csvAttempt);
  }

  return withFallbackPlanName(parseWorkoutMarkdown(trimmed, catalog));
}

// ================= EXPORTERS & TEMPLATES =================

export function generateWorkoutMarkdown(
  workouts: WorkoutsMap,
  schedule: ScheduleMap,
  weights: Record<string, number>,
  todayBr: string,
  filterCode: WorkoutCode | 'ALL' = 'ALL',
  planName?: string
): string {
  const availableCodes = getOrderedWorkoutCodes(workouts, false);
  const codesToExport =
    filterCode === 'ALL'
      ? availableCodes
      : availableCodes.includes(filterCode)
        ? [filterCode]
        : [];

  const headerTitle = planName?.trim() || 'FitHub Mono';
  const lines: string[] = [
    `# ${headerTitle} — Ficha Atualizada (${todayBr})`,
    '',
  ];

  if (filterCode === 'ALL') {
    lines.push('## Agenda Semanal');
    lines.push('');
    lines.push('| Dia | Treino |');
    lines.push('| :--- | :--- |');
    for (const day of WEEK_DAYS_MON_FIRST) {
      lines.push(`| ${day.short} | ${schedule[day.key] ?? REST_CODE} |`);
    }
    lines.push('');
  }

  for (const code of codesToExport) {
    const w = workouts[code];
    if (!w || w.exercises.length === 0) continue;
    lines.push(`## ${w.title} — ${w.subtitle}`);
    lines.push('');
    lines.push(
      '| Exercício | Músculo | Aquecimento | Preparatória | Séries Válidas | Carga 100% | Descanso |'
    );
    lines.push('| :--- | :--- | :--- | :--- | :--- | ---: | ---: |');

    for (const ex of w.exercises) {
      const workKg = sanitizeNonNegativeNumber(weights[ex.id] ?? ex.defaultKg, 0);
      const warmupKg = calcPercentageKg(workKg, ex.warmupPct);
      const prepKg = calcPercentageKg(workKg, ex.prepPct);
      const warmupCol =
        warmupKg !== null ? `${ex.warmupLabel} → **${formatKg(warmupKg)}**` : '—';
      const prepCol =
        prepKg !== null ? `${ex.prepLabel} → **${formatKg(prepKg)}**` : '—';
      const restSec = sanitizeRestSeconds(ex.restSeconds, 90);

      lines.push(
        `| ${ex.name} | ${ex.muscleGroup} | ${warmupCol} | ${prepCol} | ${ex.validLabel} | **${formatKg(workKg)}** | ${restSec}s |`
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function generateWorkoutCsv(
  workouts: WorkoutsMap,
  weights: Record<string, number>,
  filterCode: WorkoutCode | 'ALL' = 'ALL'
): string {
  const availableCodes = getOrderedWorkoutCodes(workouts, false);
  const codesToExport =
    filterCode === 'ALL'
      ? availableCodes
      : availableCodes.includes(filterCode)
        ? [filterCode]
        : [];

  const rows: string[] = [
    'Treino,Subtitulo,Exercicio,Musculo,Aquecimento,Aquecimento_Kg,Preparatoria,Preparatoria_Kg,Series_Validas,Carga_100_Kg,Descanso_Seg',
  ];

  const esc = (v: string) => escapeCsvCellSafe(v);

  for (const code of codesToExport) {
    const w = workouts[code];
    if (!w) continue;
    for (const ex of w.exercises) {
      const workKg = sanitizeNonNegativeNumber(weights[ex.id] ?? ex.defaultKg, 0);
      const warmupKg = calcPercentageKg(workKg, ex.warmupPct);
      const prepKg = calcPercentageKg(workKg, ex.prepPct);
      const restSec = sanitizeRestSeconds(ex.restSeconds, 90);

      rows.push(
        [
          esc(code),
          esc(w.subtitle),
          esc(ex.name),
          esc(ex.muscleGroup),
          esc(ex.warmupLabel),
          warmupKg !== null ? String(warmupKg) : '',
          esc(ex.prepLabel),
          prepKg !== null ? String(prepKg) : '',
          esc(ex.validLabel),
          String(workKg),
          String(restSec),
        ].join(',')
      );
    }
  }

  return rows.join('\n');
}

export const SAMPLE_MARKDOWN_TEMPLATE = `# Minha Ficha Personalizada

## Agenda Semanal
- DOM: REST
- SEG: PUSH
- TER: PULL
- QUA: LEGS
- QUI: PUSH
- SEX: PULL
- SAB: LEGS

## PUSH — Peito, Ombros e Tríceps
| Exercício | Músculo | Séries Válidas | Carga 100% |
| :--- | :--- | :--- | ---: |
| Supino Reto com Barra | Peito | 3x 8 reps | 60 kg |
| Supino Inclinado com Halteres | Peito | 3x 10 reps | 24 kg |
| Desenvolvimento com Halteres | Ombros | 3x 10 reps | 18 kg |
| Elevação Lateral | Ombros | 4x 12 reps | 10 kg |
| Tríceps Corda na Polia | Tríceps | 3x 12 reps | 25 kg |

## PULL — Costas e Bíceps
| Exercício | Músculo | Séries Válidas | Carga 100% |
| :--- | :--- | :--- | ---: |
| Puxada Pronada | Costas | 3x 10 reps | 55 kg |
| Remada Curvada com Barra | Costas | 3x 8 reps | 50 kg |
| Crucifixo Inverso | Ombros | 3x 12 reps | 12 kg |
| Rosca Direta Barra W | Bíceps | 3x 10 reps | 24 kg |

## LEGS — Pernas Completo
| Exercício | Músculo | Séries Válidas | Carga 100% |
| :--- | :--- | :--- | ---: |
| Agachamento Livre com Barra | Quadríceps | 3x 8 reps | 80 kg |
| Cadeira Extensora | Quadríceps | 3x 12 reps | 50 kg |
| Mesa Flexora | Isquiotibiais | 3x 10 reps | 40 kg |
| Panturrilha em Pé na Máquina | Panturrilha | 4x 15 reps | 70 kg |
`;

export const SAMPLE_CSV_TEMPLATE = `Dia_Semana,Treino,Subtitulo,Exercicio,Musculo,Series,Reps,Carga_100_Kg
SEG,PUSH,"Peito, Ombros e Triceps",Supino Reto com Barra,Peito,3,8,60
SEG,PUSH,"Peito, Ombros e Triceps",Supino Inclinado com Halteres,Peito,3,10,24
SEG,PUSH,"Peito, Ombros e Triceps",Elevacao Lateral,Ombros,4,12,10
SEG,PUSH,"Peito, Ombros e Triceps",Triceps Corda na Polia,Triceps,3,12,25
TER,PULL,Costas e Biceps,Puxada Pronada,Costas,3,10,55
TER,PULL,Costas e Biceps,Remada Baixa Neutra,Costas,3,10,55
TER,PULL,Costas e Biceps,Rosca Direta Barra W,Biceps,3,10,24
QUA,LEGS,Pernas Completo,Agachamento Livre com Barra,Quadriceps,3,8,80
QUA,LEGS,Pernas Completo,Mesa Flexora,Isquiotibiais,3,10,40
QUA,LEGS,Pernas Completo,Panturrilha Sentado (Gemeos/Soleo),Panturrilha,4,15,45
QUI,REST,Descanso,,,,
`;
