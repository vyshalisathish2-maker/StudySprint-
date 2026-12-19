import type {
  ConfidenceRating,
  DailyStudyPoint,
  DashboardMetrics,
  HistoryFilters,
  NeglectedSubjectAlert,
  StudySession,
  SubjectSummary,
  ValidationErrors,
} from '../types/study';
import {
  addDaysToISO,
  diffDaysISO,
  formatDisplayDate,
  formatShortWeekdayDate,
  getLast7CalendarDaysISO,
  getLocalTodayISO,
  isFutureDate,
  isValidISODate,
} from './dateUtils.ts';

export const COMMON_SUBJECTS: string[] = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'History',
  'Literature',
  'Economics',
  'Languages',
];

export const CONFIDENCE_LABELS: Record<ConfidenceRating, string> = {
  1: 'Struggling',
  2: 'Needs review',
  3: 'Moderate',
  4: 'Confident',
  5: 'Mastered',
};

export function createUniqueId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const rand = Math.random().toString(36).slice(2, 10);
  return `ss_${Date.now().toString(36)}_${rand}`;
}

export interface SessionInput {
  date: string;
  subject: string;
  minutesRaw: string | number;
  confidenceRaw: string | number;
}

export interface NormalizedSessionInput {
  date: string;
  subject: string;
  minutes: number;
  confidence: ConfidenceRating;
}

export function validateSessionInput(
  input: SessionInput,
  todayISO: string = getLocalTodayISO()
): {
  valid: boolean;
  errors: ValidationErrors;
  normalized?: NormalizedSessionInput;
} {
  const errors: ValidationErrors = {};

  // 1. Date validation: required, valid calendar date, not in the future
  const dateTrimmed = typeof input.date === 'string' ? input.date.trim() : '';
  if (!dateTrimmed) {
    errors.date = 'Please select a study date.';
  } else if (!isValidISODate(dateTrimmed)) {
    errors.date = 'Please enter a valid calendar date.';
  } else if (isFutureDate(dateTrimmed, todayISO)) {
    errors.date = 'Study date cannot be in the future.';
  }

  // 2. Subject validation: required, non-empty after trim
  const subjectTrimmed =
    typeof input.subject === 'string' ? input.subject.trim().replace(/\s+/g, ' ') : '';
  if (!subjectTrimmed) {
    errors.subject = 'Please choose or enter a subject.';
  } else if (subjectTrimmed.length > 60) {
    errors.subject = 'Subject name must be 60 characters or fewer.';
  }

  // 3. Minutes validation: positive integer only
  const minutesStr = String(input.minutesRaw ?? '').trim();
  let parsedMinutes = NaN;
  if (!minutesStr) {
    errors.minutes = 'Please enter minutes studied.';
  } else if (!/^\d+$/.test(minutesStr)) {
    errors.minutes = 'Minutes must be a positive whole number (e.g., 45).';
  } else {
    parsedMinutes = Number(minutesStr);
    if (!Number.isInteger(parsedMinutes) || parsedMinutes <= 0) {
      errors.minutes = 'Minutes must be greater than zero.';
    } else if (parsedMinutes > 1440) {
      errors.minutes = 'A single study session cannot exceed 1,440 minutes (24 hours).';
    }
  }

  // 4. Confidence validation: integer 1..5
  const confStr = String(input.confidenceRaw ?? '').trim();
  const parsedConfidence = Number(confStr);
  if (
    !confStr ||
    !/^[1-5]$/.test(confStr) ||
    !Number.isInteger(parsedConfidence) ||
    parsedConfidence < 1 ||
    parsedConfidence > 5
  ) {
    errors.confidence = 'Please select a confidence rating from 1 to 5.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    normalized: {
      date: dateTrimmed,
      subject: subjectTrimmed,
      minutes: parsedMinutes,
      confidence: parsedConfidence as ConfidenceRating,
    },
  };
}

export function validateWeeklyGoalInput(raw: string | number): {
  valid: boolean;
  error?: string;
  value?: number;
} {
  const str = String(raw ?? '').trim();
  if (!str) {
    return { valid: false, error: 'Please enter a weekly target in hours.' };
  }
  const num = Number(str);
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, error: 'Weekly target must be greater than 0 hours.' };
  }
  if (num > 168) {
    return { valid: false, error: 'Weekly target cannot exceed 168 hours in a week.' };
  }
  // Round to 1 decimal place cleanly
  const rounded = Math.round(num * 10) / 10;
  return { valid: true, value: rounded };
}

export function sortSessionsNewestFirst(sessions: StudySession[]): StudySession[] {
  return [...sessions].sort((a, b) => {
    if (b.date !== a.date) {
      return b.date.localeCompare(a.date);
    }
    if (b.createdAt !== a.createdAt) {
      return b.createdAt - a.createdAt;
    }
    return b.updatedAt - a.updatedAt;
  });
}

export function filterSessions(
  sessions: StudySession[],
  filters: HistoryFilters
): StudySession[] {
  const searchLower = filters.search.trim().toLowerCase();
  const subjectFilter = filters.subject.trim();
  const dateFrom = filters.dateFrom.trim();
  const dateTo = filters.dateTo.trim();

  const filtered = sessions.filter((session) => {
    if (subjectFilter && subjectFilter !== 'ALL') {
      if (session.subject.toLowerCase() !== subjectFilter.toLowerCase()) {
        return false;
      }
    }

    if (dateFrom && session.date < dateFrom) {
      return false;
    }

    if (dateTo && session.date > dateTo) {
      return false;
    }

    if (searchLower) {
      const confidenceWord = CONFIDENCE_LABELS[session.confidence].toLowerCase();
      const formattedDate = formatDisplayDate(session.date).toLowerCase();
      const haystack = [
        session.subject.toLowerCase(),
        session.date.toLowerCase(),
        formattedDate,
        `${session.minutes}m`,
        `${session.minutes} min`,
        `${session.confidence}/5`,
        confidenceWord,
      ].join(' ');

      if (!haystack.includes(searchLower)) {
        return false;
      }
    }

    return true;
  });

  return sortSessionsNewestFirst(filtered);
}

export function getAvailableSubjects(
  sessions: StudySession[],
  customSubjects: string[] = []
): string[] {
  const seen = new Map<string, string>();
  const addUnique = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, clean);
    }
  };

  for (const subject of COMMON_SUBJECTS) addUnique(subject);
  for (const subject of customSubjects) addUnique(subject);
  for (const session of sessions) addUnique(session.subject);

  return Array.from(seen.values());
}

export function computeDashboardMetrics(
  sessions: StudySession[],
  weeklyGoalHours: number | null,
  todayISO: string = getLocalTodayISO()
): DashboardMetrics {
  const windowStartISO = addDaysToISO(todayISO, -6);
  const last7DaysArray = getLast7CalendarDaysISO(todayISO);

  let totalAllTimeMinutes = 0;
  let last7DaysMinutes = 0;
  let last7DaysSessionsCount = 0;

  // Map daily points for last 7 days
  const dailyMap = new Map<string, DailyStudyPoint>();
  for (const iso of last7DaysArray) {
    dailyMap.set(iso, {
      date: iso,
      shortLabel: formatShortWeekdayDate(iso),
      minutes: 0,
      hours: 0,
      sessions: 0,
    });
  }

  // Aggregate by normalized subject key (case-insensitive grouping, preserving first-seen label)
  interface SubjectAccumulator {
    subject: string;
    totalMinutes: number;
    last7DaysMinutes: number;
    sessionCount: number;
    confidenceSum: number;
    lastStudiedDate: string;
  }
  const subjectMap = new Map<string, SubjectAccumulator>();

  for (const session of sessions) {
    const minutes = Math.max(0, Number(session.minutes) || 0);
    totalAllTimeMinutes += minutes;

    const inLast7Days = session.date >= windowStartISO && session.date <= todayISO;
    if (inLast7Days) {
      last7DaysMinutes += minutes;
      last7DaysSessionsCount += 1;

      const dayBucket = dailyMap.get(session.date);
      if (dayBucket) {
        dayBucket.minutes += minutes;
        dayBucket.hours = Math.round((dayBucket.minutes / 60) * 100) / 100;
        dayBucket.sessions += 1;
      }
    }

    const key = session.subject.trim().toLowerCase();
    const existing = subjectMap.get(key);
    if (!existing) {
      subjectMap.set(key, {
        subject: session.subject.trim(),
        totalMinutes: minutes,
        last7DaysMinutes: inLast7Days ? minutes : 0,
        sessionCount: 1,
        confidenceSum: session.confidence,
        lastStudiedDate: session.date,
      });
    } else {
      existing.totalMinutes += minutes;
      if (inLast7Days) {
        existing.last7DaysMinutes += minutes;
      }
      existing.sessionCount += 1;
      existing.confidenceSum += session.confidence;
      if (session.date > existing.lastStudiedDate) {
        existing.lastStudiedDate = session.date;
      }
    }
  }

  const subjectSummaries: SubjectSummary[] = Array.from(subjectMap.values()).map((acc) => {
    const averageConfidence =
      acc.sessionCount > 0 ? Math.round((acc.confidenceSum / acc.sessionCount) * 100) / 100 : 0;
    const daysSinceLastSession = Math.max(0, diffDaysISO(todayISO, acc.lastStudiedDate));
    return {
      subject: acc.subject,
      totalMinutes: acc.totalMinutes,
      totalHours: Math.round((acc.totalMinutes / 60) * 100) / 100,
      last7DaysMinutes: acc.last7DaysMinutes,
      last7DaysHours: Math.round((acc.last7DaysMinutes / 60) * 100) / 100,
      sessionCount: acc.sessionCount,
      averageConfidence,
      lastStudiedDate: acc.lastStudiedDate,
      daysSinceLastSession,
    };
  });

  // Weakest subject based on lowest average recorded confidence
  let weakestSubject: SubjectSummary | null = null;
  let weakestSubjectTies: SubjectSummary[] = [];

  if (subjectSummaries.length > 0) {
    const sortedByConfidence = [...subjectSummaries].sort((a, b) => {
      if (a.averageConfidence !== b.averageConfidence) {
        return a.averageConfidence - b.averageConfidence;
      }
      // Tie-breaker: fewer study minutes first, then alphabetical
      if (a.totalMinutes !== b.totalMinutes) {
        return a.totalMinutes - b.totalMinutes;
      }
      return a.subject.localeCompare(b.subject);
    });

    const lowestAvg = sortedByConfidence[0].averageConfidence;
    weakestSubject = sortedByConfidence[0];
    weakestSubjectTies = sortedByConfidence.filter(
      (item) => Math.abs(item.averageConfidence - lowestAvg) < 0.001
    );
  }

  // Weekly goal calculations with strict zero-division protection
  const last7DaysHours = Math.round((last7DaysMinutes / 60) * 100) / 100;
  const totalAllTimeHours = Math.round((totalAllTimeMinutes / 60) * 100) / 100;

  const validGoal =
    weeklyGoalHours !== null && Number.isFinite(weeklyGoalHours) && weeklyGoalHours > 0
      ? weeklyGoalHours
      : null;

  const rawGoalPercent =
    validGoal !== null ? Math.round(((last7DaysMinutes / 60) / validGoal) * 1000) / 10 : 0;
  const goalProgressPercent = Math.min(100, Math.max(0, rawGoalPercent));

  const exactRemaining =
    validGoal !== null ? Math.max(0, validGoal - last7DaysMinutes / 60) : 0;
  const remainingGoalHours = Math.round(exactRemaining * 100) / 100;
  const isGoalReached = validGoal !== null && last7DaysMinutes / 60 >= validGoal;

  // Smart Alert 1: Neglected subjects (>= 3 calendar days since most recent session)
  // Only evaluated when there are saved sessions.
  const neglectedSubjects: NeglectedSubjectAlert[] =
    sessions.length > 0
      ? subjectSummaries
          .filter((item) => item.daysSinceLastSession >= 3)
          .sort((a, b) => b.daysSinceLastSession - a.daysSinceLastSession)
          .map((item) => ({
            subject: item.subject,
            lastStudiedDate: item.lastStudiedDate,
            daysSince: item.daysSinceLastSession,
          }))
      : [];

  // Smart Alert 2: Weekly goal hours remaining
  // Only shown when user has logged at least 1 session (sufficient data),
  // has a positive goal set, and has not yet reached the goal.
  const weeklyGoalAlert =
    sessions.length > 0 && validGoal !== null && !isGoalReached && remainingGoalHours > 0
      ? {
          weeklyGoalHours: validGoal,
          completedHours: last7DaysHours,
          remainingHours: remainingGoalHours,
        }
      : null;

  return {
    todayISO,
    windowStartISO,
    totalAllTimeMinutes,
    totalAllTimeHours,
    totalSessionsCount: sessions.length,
    last7DaysMinutes,
    last7DaysHours,
    last7DaysSessionsCount,
    weeklyGoalHours: validGoal,
    goalProgressPercent,
    rawGoalPercent,
    remainingGoalHours,
    isGoalReached,
    weakestSubject,
    weakestSubjectTies,
    subjectSummaries: [...subjectSummaries].sort((a, b) => b.totalMinutes - a.totalMinutes),
    dailyLast7Days: last7DaysArray.map((iso) => dailyMap.get(iso)!),
    neglectedSubjects,
    weeklyGoalAlert,
  };
}
