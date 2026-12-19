import assert from 'node:assert/strict';
import type { FocusSessionRecord } from '../src/types/study';
import {
  computeFocusDailyMetrics,
  FIXED_BREAK_MINUTES,
  FIXED_FOCUS_MINUTES,
  formatTimerClock,
  getPhaseDurationSeconds,
} from '../src/utils/focusHelpers';

// 1. Fixed Pomodoro cycle constants
assert.equal(FIXED_FOCUS_MINUTES, 25);
assert.equal(FIXED_BREAK_MINUTES, 5);
assert.equal(getPhaseDurationSeconds('focus'), 1500);
assert.equal(getPhaseDurationSeconds('break'), 300);
assert.equal(formatTimerClock(1500), '25:00');
assert.equal(formatTimerClock(65), '01:05');
assert.equal(formatTimerClock(0), '00:00');

// 2. Daily & Weekly focus aggregation
const today = '2026-12-18';
const records: FocusSessionRecord[] = [
  { id: 'f1', date: '2026-12-18', minutes: 25, phase: 'focus', completedAt: 3000, ambienceUsed: 'rain' },
  { id: 'f2', date: '2026-12-18', minutes: 25, phase: 'focus', completedAt: 2000, ambienceUsed: 'library' },
  { id: 'f3', date: '2026-12-17', minutes: 50, phase: 'focus', completedAt: 1500, ambienceUsed: 'white_noise' },
  { id: 'f4', date: '2026-12-01', minutes: 25, phase: 'focus', completedAt: 1000, ambienceUsed: 'silence' },
];

const metrics = computeFocusDailyMetrics(records, 100, today);
assert.equal(metrics.todayMinutes, 50);
assert.equal(metrics.todaySessions, 2);
assert.equal(metrics.dailyGoalMinutes, 100);
assert.equal(metrics.progressPercent, 50);
assert.equal(metrics.remainingMinutes, 50);
assert.equal(metrics.isGoalReached, false);
assert.equal(metrics.totalAllTimeMinutes, 125);
assert.equal(metrics.totalAllTimeSessions, 4);
assert.equal(metrics.weeklyHistory.length, 7);
assert.equal(metrics.weeklyHistory[6].date, '2026-12-18');
assert.equal(metrics.weeklyHistory[6].minutes, 50);
assert.equal(metrics.weeklyHistory[5].date, '2026-12-17');
assert.equal(metrics.weeklyHistory[5].minutes, 50);

const metGoal = computeFocusDailyMetrics(records, 50, today);
assert.equal(metGoal.isGoalReached, true);
assert.equal(metGoal.progressPercent, 100);
assert.equal(metGoal.remainingMinutes, 0);

console.log('All Focus Room helper tests passed!');
