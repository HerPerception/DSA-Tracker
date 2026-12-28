import type { SupabaseClient } from "@supabase/supabase-js";

const STREAK_TIME_ZONE = "Africa/Lagos";

type TimestampRow = { created_at: string };

export type StreakStats = {
  current: number;
  longest: number;
  countedToday: boolean;
  lastActivityDay: string | null;
};

function lagosDayKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: STREAK_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDay(dayKey: string, amount: number) {
  const date = new Date(`${dayKey}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export async function getStreakStats(supabase: SupabaseClient, personId: string) {
  const [defencesResult, reviewsResult, notesResult, comparisonsResult] = await Promise.all([
    supabase.from("defences").select("created_at").eq("person_id", personId),
    supabase
      .from("reviews")
      .select("created_at")
      .eq("reviewer_id", personId)
      .eq("counted_while_blocked", true),
    supabase
      .from("practice_notes")
      .select("created_at")
      .eq("person_id", personId)
      .eq("counted_while_blocked", true),
    supabase
      .from("comparisons")
      .select("created_at")
      .eq("person_id", personId)
      .eq("counted_while_blocked", true),
  ]);

  const error = defencesResult.error
    ?? reviewsResult.error
    ?? notesResult.error
    ?? comparisonsResult.error;
  if (error) {
    return { data: null, error };
  }

  const timestamps = [
    ...(defencesResult.data ?? []),
    ...(reviewsResult.data ?? []),
    ...(notesResult.data ?? []),
    ...(comparisonsResult.data ?? []),
  ] as TimestampRow[];
  const activityDays = new Set(timestamps.map((row) => lagosDayKey(row.created_at)));
  const today = lagosDayKey(new Date());
  const countedToday = activityDays.has(today);
  let current = 0;
  let currentDay = countedToday ? today : shiftDay(today, -1);

  while (activityDays.has(currentDay)) {
    current += 1;
    currentDay = shiftDay(currentDay, -1);
  }

  const sortedDays = [...activityDays].sort();
  let longest = 0;
  let run = 0;
  let previousOrdinal: number | null = null;

  for (const day of sortedDays) {
    const ordinal = Date.parse(`${day}T00:00:00.000Z`) / 86_400_000;
    run = previousOrdinal !== null && ordinal === previousOrdinal + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previousOrdinal = ordinal;
  }

  return {
    data: {
      current,
      longest,
      countedToday,
      lastActivityDay: sortedDays.at(-1) ?? null,
    } satisfies StreakStats,
    error: null,
  };
}
