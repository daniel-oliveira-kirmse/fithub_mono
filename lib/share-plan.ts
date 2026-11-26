import {
  SYSTEM_EXERCISE_CATALOG,
  findCatalogExerciseByName,
  slugifyText,
} from './exercise-catalog';
import {
  MAX_IMPORT_TEXT_CHARS,
  MAX_NAME_LENGTH,
  MAX_SUBTITLE_LENGTH,
  MAX_TITLE_LENGTH,
  sanitizeTextField,
  stripFormulaPrefix,
} from './security';
import {
  DAYS_OF_WEEK,
  type ExerciseDefinition,
  REST_CODE,
  type ScheduleMap,
  type WeeklyPlan,
  type WorkoutsMap,
  buildPrepLabel,
  buildValidLabel,
  buildWarmupLabel,
  ensureRestWorkout,
  getOrderedWorkoutCodes,
  normalizeWorkoutCode,
  sanitizeNonNegativeNumber,
  sanitizeRestSeconds,
  validateAndSanitizeWeeklyPlan,
} from './workout-data';

// Formato compacto v1 para caber facilmente em URL e QR Code:
// [version, planName, description, [dom..sab], [[code, title, subtitle, [[catIdxOrNeg1, nameOrEmpty, muscleOrEmpty, sets, reps, kg, restSec, warmupPct, prepPct], ...]], ...]]
type CompactExerciseTuple = [
  number,
  string,
  string,
  number,
  number,
  number,
  number,
  number | null,
  number | null,
];

type CompactWorkoutTuple = [
  string,
  string,
  string,
  CompactExerciseTuple[],
];

type CompactPlanTuple = [
  1,
  string,
  string,
  string[],
  CompactWorkoutTuple[],
];

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlToBytes(base64Url: string): Uint8Array {
  const padded = base64Url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function compressDeflateRaw(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([input as unknown as BlobPart])
      .stream()
      .pipeThrough(new CompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function decompressDeflateRaw(
  input: Uint8Array
): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([input as unknown as BlobPart])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    if (buf.byteLength > MAX_IMPORT_TEXT_CHARS) return null;
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

export async function encodeWeeklyPlanShareToken(
  plan: WeeklyPlan,
  weights: Record<string, number>
): Promise<string> {
  const catalogIndexById = new Map<string, number>();
  SYSTEM_EXERCISE_CATALOG.forEach((item, idx) => {
    catalogIndexById.set(item.id, idx);
  });

  const scheduleArr = DAYS_OF_WEEK.map(
    (d) => plan.schedule[d.key] ?? REST_CODE
  );

  const codes = getOrderedWorkoutCodes(plan.workouts, false);
  const compactWorkouts: CompactWorkoutTuple[] = [];

  for (const code of codes) {
    const w = plan.workouts[code];
    if (!w) continue;
    const exTuples: CompactExerciseTuple[] = w.exercises.map((ex) => {
      const catIdx =
        ex.catalogId !== undefined && catalogIndexById.has(ex.catalogId)
          ? (catalogIndexById.get(ex.catalogId) as number)
          : (() => {
              const matched = findCatalogExerciseByName(
                ex.name,
                SYSTEM_EXERCISE_CATALOG
              );
              return matched ? (catalogIndexById.get(matched.id) ?? -1) : -1;
            })();

      const kg = sanitizeNonNegativeNumber(weights[ex.id] ?? ex.defaultKg, 20);
      const rest = sanitizeRestSeconds(ex.restSeconds, 90);
      return [
        catIdx,
        catIdx >= 0 ? '' : ex.name,
        catIdx >= 0 ? '' : ex.muscleGroup,
        ex.sets,
        ex.reps,
        kg,
        rest,
        ex.warmupPct,
        ex.prepPct,
      ];
    });

    compactWorkouts.push([w.code, w.title, w.subtitle, exTuples]);
  }

  const tuple: CompactPlanTuple = [
    1,
    plan.name,
    plan.description,
    scheduleArr,
    compactWorkouts,
  ];

  const jsonBytes = new TextEncoder().encode(JSON.stringify(tuple));
  const compressed = await compressDeflateRaw(jsonBytes);
  if (compressed && compressed.length < jsonBytes.length) {
    return `z.${bytesToBase64Url(compressed)}`;
  }
  return `u.${bytesToBase64Url(jsonBytes)}`;
}

export function extractShareTokenFromInput(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  try {
    if (trimmed.includes('share=')) {
      const url = trimmed.startsWith('http')
        ? new URL(trimmed)
        : new URL(trimmed, 'https://fithub.local');
      const param = url.searchParams.get('share');
      if (param) return param.trim();
    }
  } catch {
    const match = trimmed.match(/[?&]share=([^&#\s]+)/);
    if (match?.[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
  }

  if (trimmed.startsWith('z.') || trimmed.startsWith('u.')) {
    return trimmed;
  }
  return null;
}

export async function decodeWeeklyPlanShareToken(rawInput: string): Promise<{
  plan?: WeeklyPlan;
  weightsOverrides?: Record<string, number>;
  error?: string;
}> {
  const token = extractShareTokenFromInput(rawInput);
  if (!token || token.length > 32_000) {
    return {
      error:
        'Código ou link de compartilhamento inválido. Verifique se copiou o link completo.',
    };
  }

  try {
    const mode = token.slice(0, 2);
    const payload = token.slice(2);
    const rawBytes = base64UrlToBytes(payload);

    let jsonBytes: Uint8Array | null = null;
    if (mode === 'z.') {
      jsonBytes = await decompressDeflateRaw(rawBytes);
    } else if (mode === 'u.') {
      jsonBytes = rawBytes;
    }

    if (!jsonBytes) {
      return { error: 'Não foi possível descompactar o treino compartilhado.' };
    }

    const decodedText = new TextDecoder().decode(jsonBytes);
    if (decodedText.length > MAX_IMPORT_TEXT_CHARS) {
      return { error: 'Treino compartilhado excede o limite de segurança.' };
    }

    const parsed = JSON.parse(decodedText) as unknown;
    if (!Array.isArray(parsed) || parsed[0] !== 1 || parsed.length < 5) {
      return { error: 'Formato de treino compartilhado incompatível.' };
    }

    const [, rawName, rawDesc, rawSchedArr, rawWorkoutsArr] =
      parsed as CompactPlanTuple;

    const cleanPlanName = stripFormulaPrefix(
      sanitizeTextField(rawName, MAX_TITLE_LENGTH, 'Treino Compartilhado')
    );
    const cleanDesc = stripFormulaPrefix(
      sanitizeTextField(
        rawDesc,
        MAX_SUBTITLE_LENGTH,
        'Plano recebido por compartilhamento'
      )
    );

    const workoutsMap: WorkoutsMap = {};
    const weightsOverrides: Record<string, number> = {};

    if (Array.isArray(rawWorkoutsArr)) {
      for (const wTuple of rawWorkoutsArr) {
        if (!Array.isArray(wTuple) || wTuple.length < 4) continue;
        const code = normalizeWorkoutCode(String(wTuple[0] ?? 'A'));
        const title = stripFormulaPrefix(
          sanitizeTextField(wTuple[1], MAX_TITLE_LENGTH, `TREINO ${code}`)
        );
        const subtitle = stripFormulaPrefix(
          sanitizeTextField(wTuple[2], MAX_SUBTITLE_LENGTH, 'Treino Compartilhado')
        );
        const rawExList = Array.isArray(wTuple[3]) ? wTuple[3] : [];

        const exercises: ExerciseDefinition[] = [];
        const usedIds = new Set<string>();

        for (const exT of rawExList) {
          if (!Array.isArray(exT) || exT.length < 7) continue;
          const catIdx = typeof exT[0] === 'number' ? exT[0] : -1;
          const catItem =
            catIdx >= 0 && catIdx < SYSTEM_EXERCISE_CATALOG.length
              ? SYSTEM_EXERCISE_CATALOG[catIdx]
              : undefined;

          const name = catItem
            ? catItem.name
            : stripFormulaPrefix(
                sanitizeTextField(exT[1], MAX_NAME_LENGTH, '')
              );
          if (!name) continue;

          const muscleGroup = catItem
            ? catItem.muscleGroup
            : stripFormulaPrefix(sanitizeTextField(exT[2], 60, 'Geral'));

          const sets = Math.max(1, sanitizeNonNegativeNumber(exT[3], 3, true));
          const reps = Math.max(1, sanitizeNonNegativeNumber(exT[4], 10, true));
          const defaultKg = sanitizeNonNegativeNumber(exT[5], 20);
          const restSeconds = sanitizeRestSeconds(exT[6], 90);
          const warmupPct =
            typeof exT[7] === 'number' && exT[7] > 0 && exT[7] <= 1
              ? exT[7]
              : null;
          const prepPct =
            typeof exT[8] === 'number' && exT[8] > 0 && exT[8] <= 1
              ? exT[8]
              : null;

          const baseId = `${slugifyText(code)}-${catItem ? catItem.id : slugifyText(name)}`;
          let uniqueId = baseId;
          let count = 2;
          while (usedIds.has(uniqueId)) {
            uniqueId = `${baseId}-${count}`;
            count += 1;
          }
          usedIds.add(uniqueId);

          exercises.push({
            id: uniqueId,
            catalogId: catItem?.id,
            name,
            muscleGroup,
            equipment: catItem?.equipment,
            warmupPct,
            warmupLabel: buildWarmupLabel(warmupPct),
            prepPct,
            prepLabel: buildPrepLabel(prepPct),
            validLabel: buildValidLabel(sets, reps),
            sets,
            reps,
            defaultKg,
            restSeconds,
          });
          weightsOverrides[uniqueId] = defaultKg;
        }

        workoutsMap[code] = {
          code,
          title,
          subtitle,
          exercises,
        };
      }
    }

    const ensuredWorkouts = ensureRestWorkout(workoutsMap);
    const schedule: ScheduleMap = {
      '0': REST_CODE,
      '1': REST_CODE,
      '2': REST_CODE,
      '3': REST_CODE,
      '4': REST_CODE,
      '5': REST_CODE,
      '6': REST_CODE,
    };

    if (Array.isArray(rawSchedArr)) {
      DAYS_OF_WEEK.forEach((d, idx) => {
        const candidate = normalizeWorkoutCode(
          String(rawSchedArr[idx] ?? REST_CODE)
        );
        schedule[d.key] = Object.prototype.hasOwnProperty.call(
          ensuredWorkouts,
          candidate
        )
          ? candidate
          : REST_CODE;
      });
    }

    const candidatePlan: WeeklyPlan = {
      id: slugifyText(cleanPlanName) || 'treino-compartilhado',
      name: cleanPlanName,
      description: cleanDesc,
      schedule,
      workouts: ensuredWorkouts,
      createdAt: new Date().toISOString(),
    };

    const sanitizedPlan = validateAndSanitizeWeeklyPlan(candidatePlan);
    if (!sanitizedPlan) {
      return { error: 'O treino compartilhado não contém divisões válidas.' };
    }

    return {
      plan: sanitizedPlan,
      weightsOverrides,
    };
  } catch {
    return {
      error:
        'Não foi possível ler o código de compartilhamento. Verifique se ele está completo.',
    };
  }
}
