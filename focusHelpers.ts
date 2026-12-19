import type {
  FocusDailyMetrics,
  FocusPhase,
  FocusSessionRecord,
  FocusWeeklyPoint,
} from '../types/study';
import {
  formatShortWeekdayDate,
  getLast7CalendarDaysISO,
  getLocalTodayISO,
} from './dateUtils';

export const FIXED_FOCUS_MINUTES = 25;
export const FIXED_BREAK_MINUTES = 5;

export const FIXED_FOCUS_SECONDS = FIXED_FOCUS_MINUTES * 60;
export const FIXED_BREAK_SECONDS = FIXED_BREAK_MINUTES * 60;

export function getPhaseDurationSeconds(phase: FocusPhase): number {
  return phase === 'focus' ? FIXED_FOCUS_SECONDS : FIXED_BREAK_SECONDS;
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeFocusDailyMetrics(
  records: FocusSessionRecord[],
  dailyGoalMinutes: number,
  todayISO: string = getLocalTodayISO()
): FocusDailyMetrics {
  const safeGoal = Math.max(15, Math.min(600, Math.round(dailyGoalMinutes)));

  let todayMinutes = 0;
  let todaySessions = 0;
  let totalAllTimeMinutes = 0;
  const totalAllTimeSessions = records.length;

  const byDate = new Map<string, { minutes: number; sessions: number }>();

  for (const record of records) {
    totalAllTimeMinutes += record.minutes;
    if (record.date === todayISO) {
      todayMinutes += record.minutes;
      todaySessions += 1;
    }
    const existing = byDate.get(record.date) ?? { minutes: 0, sessions: 0 };
    existing.minutes += record.minutes;
    existing.sessions += 1;
    byDate.set(record.date, existing);
  }

  const last7Days = getLast7CalendarDaysISO(todayISO);
  const weeklyHistory: FocusWeeklyPoint[] = last7Days.map((iso) => {
    const entry = byDate.get(iso) ?? { minutes: 0, sessions: 0 };
    return {
      date: iso,
      shortLabel: formatShortWeekdayDate(iso),
      minutes: entry.minutes,
      sessions: entry.sessions,
    };
  });

  const rawPercent = safeGoal > 0 ? (todayMinutes / safeGoal) * 100 : 0;
  const progressPercent = Math.min(100, Math.max(0, Math.round(rawPercent)));
  const remainingMinutes = Math.max(0, safeGoal - todayMinutes);

  return {
    todayISO,
    todayMinutes,
    todaySessions,
    dailyGoalMinutes: safeGoal,
    progressPercent,
    remainingMinutes,
    isGoalReached: todayMinutes >= safeGoal,
    totalAllTimeMinutes,
    totalAllTimeSessions,
    weeklyHistory,
  };
}
