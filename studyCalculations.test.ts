import assert from 'node:assert/strict';
import type { StudySession } from '../src/types/study';
import {
  addDaysToISO,
  diffDaysISO,
  getLast7CalendarDaysISO,
  isFutureDate,
  isValidISODate,
} from '../src/utils/dateUtils';
import {
  computeDashboardMetrics,
  createUniqueId,
  filterSessions,
  sortSessionsNewestFirst,
  validateSessionInput,
  validateWeeklyGoalInput,
} from '../src/utils/studyCalculations';

const TODAY = '2026-12-18';

function makeSession(overrides: Partial<StudySession>): StudySession {
  return {
    id: createUniqueId(),
    date: TODAY,
    subject: 'Mathematics',
    minutes: 60,
    confidence: 3,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

// 1. Date validation & calendar math
assert.equal(isValidISODate('2026-12-18'), true);
assert.equal(isValidISODate('2026-02-30'), false, 'Reject invalid calendar date Feb 30');
assert.equal(isValidISODate('2024-02-29'), true, 'Accept leap year Feb 29');
assert.equal(isFutureDate('2026-12-19', TODAY), true, 'Reject tomorrow as future date');
assert.equal(isFutureDate('2026-12-18', TODAY), false, 'Allow today');
assert.equal(diffDaysISO('2026-12-18', '2026-12-15'), 3);
assert.deepEqual(getLast7CalendarDaysISO(TODAY), [
  '2026-12-12',
  '2026-12-13',
  '2026-12-14',
  '2026-12-15',
  '2026-12-16',
  '2026-12-17',
  '2026-12-18',
]);

// 2. F1 Validation: rejects future date, empty subject, decimal/zero/negative minutes, invalid confidence
const badFuture = validateSessionInput(
  { date: '2026-12-19', subject: 'Math', minutesRaw: '45', confidenceRaw: 4 },
  TODAY
);
assert.equal(badFuture.valid, false);
assert.ok(badFuture.errors.date);

const badMinutesDecimal = validateSessionInput(
  { date: TODAY, subject: 'Math', minutesRaw: '45.5', confidenceRaw: 4 },
  TODAY
);
assert.equal(badMinutesDecimal.valid, false);
assert.ok(badMinutesDecimal.errors.minutes);

const badMinutesZero = validateSessionInput(
  { date: TODAY, subject: 'Math', minutesRaw: '0', confidenceRaw: 4 },
  TODAY
);
assert.equal(badMinutesZero.valid, false);
assert.ok(badMinutesZero.errors.minutes);

const badSubject = validateSessionInput(
  { date: TODAY, subject: '   ', minutesRaw: '30', confidenceRaw: 3 },
  TODAY
);
assert.equal(badSubject.valid, false);
assert.ok(badSubject.errors.subject);

const badConfidence = validateSessionInput(
  { date: TODAY, subject: 'Biology', minutesRaw: '30', confidenceRaw: 6 },
  TODAY
);
assert.equal(badConfidence.valid, false);
assert.ok(badConfidence.errors.confidence);

const goodEntry = validateSessionInput(
  { date: TODAY, subject: '  Organic   Chemistry ', minutesRaw: '50', confidenceRaw: 5 },
  TODAY
);
assert.equal(goodEntry.valid, true);
assert.deepEqual(goodEntry.normalized, {
  date: TODAY,
  subject: 'Organic Chemistry',
  minutes: 50,
  confidence: 5,
});

// 3. Weekly Goal Validation
assert.equal(validateWeeklyGoalInput('0').valid, false);
assert.equal(validateWeeklyGoalInput('-4').valid, false);
assert.equal(validateWeeklyGoalInput('200').valid, false);
assert.equal(validateWeeklyGoalInput('12.5').value, 12.5);

// 4. F2 Sorting newest first
const unsorted: StudySession[] = [
  makeSession({ id: 'a', date: '2026-12-15', createdAt: 100 }),
  makeSession({ id: 'b', date: '2026-12-18', createdAt: 100 }),
  makeSession({ id: 'c', date: '2026-12-18', createdAt: 300 }),
];
assert.deepEqual(
  sortSessionsNewestFirst(unsorted).map((s) => s.id),
  ['c', 'b', 'a']
);

// 5. F4 Filtering by subject, date range, and search
const pool: StudySession[] = [
  makeSession({ id: '1', date: '2026-12-18', subject: 'Physics', minutes: 45, confidence: 2 }),
  makeSession({ id: '2', date: '2026-12-16', subject: 'Mathematics', minutes: 90, confidence: 5 }),
  makeSession({ id: '3', date: '2026-12-10', subject: 'Physics', minutes: 30, confidence: 1 }),
];
assert.deepEqual(
  filterSessions(pool, { subject: 'Physics', dateFrom: '2026-12-12', dateTo: '', search: '' }).map(
    (s) => s.id
  ),
  ['1']
);
assert.deepEqual(
  filterSessions(pool, { subject: 'ALL', dateFrom: '', dateTo: '', search: 'mastered' }).map(
    (s) => s.id
  ),
  ['2']
);

// 6. F5 & F6 Empty State: Zero division guard & NO false reminders
const emptyMetrics = computeDashboardMetrics([], 10, TODAY);
assert.equal(emptyMetrics.last7DaysHours, 0);
assert.equal(emptyMetrics.goalProgressPercent, 0);
assert.equal(emptyMetrics.weakestSubject, null);
assert.equal(emptyMetrics.neglectedSubjects.length, 0);
assert.equal(emptyMetrics.weeklyGoalAlert, null);

const zeroGoalMetrics = computeDashboardMetrics(pool, 0, TODAY);
assert.equal(zeroGoalMetrics.goalProgressPercent, 0);
assert.equal(zeroGoalMetrics.weeklyGoalAlert, null);

// 7. F5 & F6 Derived Metrics, Weakest Subject, 7-day Boundary, & Smart Alerts
const weeklyMix: StudySession[] = [
  // Outside 7-day window (TODAY - 7 days = 2026-12-11)
  makeSession({ id: 'old', date: addDaysToISO(TODAY, -7), subject: 'History', minutes: 120, confidence: 4 }),
  // Inside 7-day window (TODAY - 6 days = 2026-12-12)
  makeSession({ id: 'edge', date: addDaysToISO(TODAY, -6), subject: 'Physics', minutes: 60, confidence: 2 }),
  makeSession({ id: 'p2', date: addDaysToISO(TODAY, -4), subject: 'Physics', minutes: 60, confidence: 1 }),
  makeSession({ id: 'm1', date: TODAY, subject: 'Mathematics', minutes: 180, confidence: 5 }),
];
const metrics = computeDashboardMetrics(weeklyMix, 8, TODAY);
// Last 7 days minutes: 60 + 60 + 180 = 300 mins = 5.0 hrs (excludes 'old' 120 mins)
assert.equal(metrics.last7DaysMinutes, 300);
assert.equal(metrics.last7DaysHours, 5);
assert.equal(metrics.goalProgressPercent, 62.5);
assert.equal(metrics.remainingGoalHours, 3);
assert.equal(metrics.isGoalReached, false);

// Weakest subject: Physics avg = (2 + 1) / 2 = 1.5
assert.equal(metrics.weakestSubject?.subject, 'Physics');
assert.equal(metrics.weakestSubject?.averageConfidence, 1.5);

// Neglected subjects (>= 3 days): History (7 days ago) and Physics (4 days ago)
assert.deepEqual(
  metrics.neglectedSubjects.map((n) => ({ subject: n.subject, days: n.daysSince })),
  [
    { subject: 'History', days: 7 },
    { subject: 'Physics', days: 4 },
  ]
);

// Weekly Goal Alert should show 3h remaining
assert.deepEqual(metrics.weeklyGoalAlert, {
  weeklyGoalHours: 8,
  completedHours: 5,
  remainingHours: 3,
});

// 8. When goal is reached or records updated, alerts update/disappear immediately
const updatedMix = [
  ...weeklyMix,
  makeSession({ id: 'p3', date: TODAY, subject: 'Physics', minutes: 120, confidence: 4 }),
  makeSession({ id: 'h2', date: addDaysToISO(TODAY, -1), subject: 'History', minutes: 90, confidence: 4 }),
];
const updatedMetrics = computeDashboardMetrics(updatedMix, 8, TODAY);
assert.equal(updatedMetrics.isGoalReached, true);
assert.equal(updatedMetrics.weeklyGoalAlert, null, 'No remaining alert when goal is reached');
assert.equal(updatedMetrics.neglectedSubjects.length, 0, 'No neglected alerts after recent sessions');

console.log('All StudySprint core calculation, validation, filter, and alert tests passed!');
