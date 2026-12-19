import assert from 'node:assert/strict';
import type { FlashcardDeck, FlashcardReviewEvent } from '../src/types/study';
import {
  applySpacedRepetitionOutcome,
  buildSmartRevisionQueue,
  computeFlashcardDashboardStats,
  normalizeGeneratedFlashcards,
} from '../src/utils/flashcardHelpers';

const today = '2026-12-18';

// 1. Normalization & deduplication
const raw = [
  { front: 'What is Gauss Law?', back: '$\\Phi_E = q_{in}/\\varepsilon_0$', cardType: 'Formula' },
  { front: 'What is Gauss Law?', back: 'Duplicate front should drop', cardType: 'Concept' },
  { front: '  ', back: 'Empty front should drop' },
  { front: 'State Lenz Law', back: 'Induced EMF opposes the change in flux.', cardType: 'Concept' },
];

const normalized = normalizeGeneratedFlashcards(raw, 'deck-1', today);
assert.equal(normalized.length, 2);
assert.equal(normalized[0].cardType, 'Formula');
assert.equal(normalized[0].status, 'new');
assert.equal(normalized[1].cardType, 'Concept');

// 2. Spaced repetition progression: Known -> 1d -> 3d -> Mastered
let c1 = normalized[0];
c1 = applySpacedRepetitionOutcome(c1, 'known', today, 1000);
assert.equal(c1.status, 'learning');
assert.equal(c1.intervalDays, 1);
assert.equal(c1.nextReviewDate, '2026-12-19');

c1 = applySpacedRepetitionOutcome(c1, 'known', '2026-12-19', 2000);
assert.equal(c1.status, 'learning');
assert.equal(c1.intervalDays, 3);
assert.equal(c1.nextReviewDate, '2026-12-22');

c1 = applySpacedRepetitionOutcome(c1, 'known', '2026-12-22', 3000);
assert.equal(c1.status, 'mastered');
assert.ok(c1.intervalDays >= 7);

// 3. Needs Revision resets reps, increments lapses, schedules for today
let c2 = normalized[1];
c2 = applySpacedRepetitionOutcome(c2, 'needs_revision', today, 4000);
assert.equal(c2.status, 'needs_revision');
assert.equal(c2.lapses, 1);
assert.equal(c2.repetitions, 0);
assert.equal(c2.nextReviewDate, today);

// 4. Smart queue prioritizes needs_revision cards ahead of future cards
const deck: FlashcardDeck = {
  id: 'deck-1',
  title: 'Physics · Electrostatics',
  exam: 'JEE Main',
  subject: 'Physics',
  chapter: 'Electrostatics',
  sourceType: 'ai_chapter',
  cards: [c1, c2],
  createdAt: 1000,
  updatedAt: 4000,
};

const queue = buildSmartRevisionQueue([deck], today, { mode: 'all_due' });
assert.equal(queue.length, 1);
assert.equal(queue[0].card.id, c2.id);

// 5. Dashboard stats
const reviews: FlashcardReviewEvent[] = [
  { id: 'r1', date: today, deckId: 'deck-1', cardId: c2.id, outcome: 'needs_revision', timestamp: 4000 },
  { id: 'r2', date: today, deckId: 'deck-1', cardId: c1.id, outcome: 'known', timestamp: 3000 },
];
const stats = computeFlashcardDashboardStats([deck], reviews, today);
assert.equal(stats.totalCards, 2);
assert.equal(stats.masteredCards, 1);
assert.equal(stats.needsRevisionCards, 1);
assert.equal(stats.completionPercent, 50);
assert.equal(stats.todayReviewed, 2);
assert.equal(stats.weakChapters.length, 1);
assert.equal(stats.weakChapters[0].chapter, 'Electrostatics');
assert.equal(stats.weeklyActivity.length, 7);

console.log('All Flashcard & Spaced Repetition tests passed!');
