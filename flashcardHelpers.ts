import type {
  FlashcardCardType,
  FlashcardDashboardStats,
  FlashcardDeck,
  FlashcardExamCategory,
  FlashcardItem,
  FlashcardRecommendation,
  FlashcardReviewEvent,
  FlashcardSubject,
  FlashcardUpcomingTask,
  FlashcardWeakChapter,
  FlashcardWeeklyActivityPoint,
} from '../types/study';
import {
  addDaysToISO,
  diffDaysISO,
  formatShortWeekdayDate,
  getLast7CalendarDaysISO,
  getLocalTodayISO,
} from './dateUtils.ts';
import { createUniqueId } from './studyCalculations.ts';

const VALID_CARD_TYPES: FlashcardCardType[] = [
  'Concept',
  'Formula',
  'Reaction',
  'Fact',
  'Problem',
];

export interface RawGeneratedFlashcard {
  front?: unknown;
  back?: unknown;
  cardType?: unknown;
}

export function normalizeGeneratedFlashcards(
  rawList: unknown[],
  deckId: string,
  todayISO: string = getLocalTodayISO()
): FlashcardItem[] {
  const now = Date.now();
  const seenFronts = new Set<string>();
  const normalized: FlashcardItem[] = [];

  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const raw = item as RawGeneratedFlashcard;
    const front = typeof raw.front === 'string' ? raw.front.trim() : '';
    const back = typeof raw.back === 'string' ? raw.back.trim() : '';
    if (!front || !back) continue;

    const dedupeKey = front.toLowerCase().replace(/\s+/g, ' ');
    if (seenFronts.has(dedupeKey)) continue;
    seenFronts.add(dedupeKey);

    const rawType = typeof raw.cardType === 'string' ? raw.cardType.trim() : '';
    const matchedType = VALID_CARD_TYPES.find(
      (t) => t.toLowerCase() === rawType.toLowerCase()
    );

    normalized.push({
      id: createUniqueId(),
      deckId,
      front,
      back,
      cardType: matchedType ?? 'Concept',
      status: 'new',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      nextReviewDate: todayISO,
      createdAt: now + i,
      updatedAt: now + i,
    });
  }

  return normalized;
}

export function createManualFlashcard(
  deckId: string,
  front: string,
  back: string,
  cardType: FlashcardCardType = 'Concept',
  todayISO: string = getLocalTodayISO()
): FlashcardItem {
  const now = Date.now();
  return {
    id: createUniqueId(),
    deckId,
    front: front.trim(),
    back: back.trim(),
    cardType,
    status: 'new',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    nextReviewDate: todayISO,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Applies SM-2 inspired spaced repetition scheduling when a student marks
 * a flashcard as "Known" or "Needs Revision".
 */
export function applySpacedRepetitionOutcome(
  card: FlashcardItem,
  outcome: 'known' | 'needs_revision',
  todayISO: string = getLocalTodayISO(),
  nowMs: number = Date.now()
): FlashcardItem {
  if (outcome === 'needs_revision') {
    const nextEase = Math.max(
      1.3,
      Math.round((card.easeFactor - 0.2) * 100) / 100
    );
    return {
      ...card,
      status: 'needs_revision',
      easeFactor: nextEase,
      intervalDays: 0,
      repetitions: 0,
      lapses: card.lapses + 1,
      lastReviewedAt: nowMs,
      nextReviewDate: todayISO,
      updatedAt: nowMs,
    };
  }

  // Known outcome
  const nextReps = card.repetitions + 1;
  let nextInterval = 1;
  let nextStatus: FlashcardItem['status'] = 'learning';
  const nextEase = Math.min(
    2.8,
    Math.round((card.easeFactor + 0.08) * 100) / 100
  );

  if (nextReps === 1) {
    nextInterval = 1;
    nextStatus = 'learning';
  } else if (nextReps === 2) {
    nextInterval = 3;
    nextStatus = 'learning';
  } else {
    const base = Math.max(3, card.intervalDays || 3);
    nextInterval = Math.min(45, Math.round(base * nextEase));
    nextStatus = 'mastered';
  }

  return {
    ...card,
    status: nextStatus,
    easeFactor: nextEase,
    intervalDays: nextInterval,
    repetitions: nextReps,
    lastReviewedAt: nowMs,
    nextReviewDate: addDaysToISO(todayISO, nextInterval),
    updatedAt: nowMs,
  };
}

export interface SmartQueueCard {
  card: FlashcardItem;
  deck: FlashcardDeck;
  priorityScore: number;
  reason: string;
}

/**
 * Orders flashcards so struggling / forgotten concepts and overdue reviews
 * always surface first, followed by due learning cards, new cards, and future cards.
 */
export function buildSmartRevisionQueue(
  decks: FlashcardDeck[],
  todayISO: string = getLocalTodayISO(),
  filter?: {
    mode?: 'all_due' | 'needs_revision' | 'deck' | 'all_cards';
    deckId?: string;
    exam?: FlashcardExamCategory | 'ALL';
    subject?: FlashcardSubject | 'ALL';
  }
): SmartQueueCard[] {
  const mode = filter?.mode ?? 'all_due';
  const queue: SmartQueueCard[] = [];

  for (const deck of decks) {
    if (filter?.deckId && deck.id !== filter.deckId) continue;
    if (filter?.exam && filter.exam !== 'ALL' && deck.exam !== filter.exam) {
      continue;
    }
    if (
      filter?.subject &&
      filter.subject !== 'ALL' &&
      deck.subject !== filter.subject
    ) {
      continue;
    }

    for (const card of deck.cards) {
      if (mode === 'needs_revision' && card.status !== 'needs_revision') {
        continue;
      }
      const isDue = card.nextReviewDate <= todayISO;
      if (
        mode === 'all_due' &&
        !isDue &&
        card.status !== 'needs_revision' &&
        card.status !== 'new'
      ) {
        continue;
      }

      let priorityScore = 0;
      let reason = 'Scheduled review';

      if (card.status === 'needs_revision') {
        priorityScore = 1000 + card.lapses * 50;
        reason =
          card.lapses > 1
            ? `Needs revision (${card.lapses}× missed)`
            : 'Marked needs revision';
      } else if (card.status !== 'new' && isDue) {
        const overdueDays = Math.max(0, diffDaysISO(todayISO, card.nextReviewDate));
        priorityScore = 600 + overdueDays * 15 + card.lapses * 20;
        reason =
          overdueDays > 0
            ? `Overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`
            : 'Due for review today';
      } else if (card.status === 'new') {
        priorityScore = 300;
        reason = 'New card to learn';
      } else {
        const daysUntil = Math.max(1, diffDaysISO(card.nextReviewDate, todayISO));
        priorityScore = Math.max(1, 100 - daysUntil);
        reason = `Scheduled in ${daysUntil} day${daysUntil === 1 ? '' : 's'}`;
      }

      queue.push({ card, deck, priorityScore, reason });
    }
  }

  return queue.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    return (a.card.lastReviewedAt ?? 0) - (b.card.lastReviewedAt ?? 0);
  });
}

export function computeFlashcardDashboardStats(
  decks: FlashcardDeck[],
  reviews: FlashcardReviewEvent[],
  todayISO: string = getLocalTodayISO()
): FlashcardDashboardStats {
  let totalCards = 0;
  let masteredCards = 0;
  let needsRevisionCards = 0;
  let learningCards = 0;
  let newCards = 0;
  let dueTodayCards = 0;

  const weakChapters: FlashcardWeakChapter[] = [];
  const upcomingMap = new Map<string, number>();

  const tomorrowISO = addDaysToISO(todayISO, 1);
  const weekEndISO = addDaysToISO(todayISO, 7);

  let dueTomorrowCount = 0;
  let dueLaterThisWeekCount = 0;

  for (const deck of decks) {
    let deckNeedsRev = 0;
    let deckLapses = 0;

    for (const card of deck.cards) {
      totalCards += 1;
      if (card.status === 'mastered') masteredCards += 1;
      else if (card.status === 'needs_revision') {
        needsRevisionCards += 1;
        deckNeedsRev += 1;
      } else if (card.status === 'learning') learningCards += 1;
      else newCards += 1;

      deckLapses += card.lapses;

      if (card.status === 'needs_revision' || card.nextReviewDate <= todayISO) {
        dueTodayCards += 1;
      } else if (card.nextReviewDate === tomorrowISO) {
        dueTomorrowCount += 1;
      } else if (
        card.nextReviewDate > tomorrowISO &&
        card.nextReviewDate <= weekEndISO
      ) {
        dueLaterThisWeekCount += 1;
      }

      upcomingMap.set(
        card.nextReviewDate,
        (upcomingMap.get(card.nextReviewDate) ?? 0) + 1
      );
    }

    if (deck.cards.length > 0 && (deckNeedsRev > 0 || deckLapses > 0)) {
      weakChapters.push({
        deckId: deck.id,
        exam: deck.exam,
        subject: deck.subject,
        chapter: deck.chapter,
        totalCards: deck.cards.length,
        needsRevisionCount: deckNeedsRev,
        totalLapses: deckLapses,
      });
    }
  }

  weakChapters.sort((a, b) => {
    if (b.needsRevisionCount !== a.needsRevisionCount) {
      return b.needsRevisionCount - a.needsRevisionCount;
    }
    return b.totalLapses - a.totalLapses;
  });

  const completionPercent =
    totalCards > 0 ? Math.round((masteredCards / totalCards) * 100) : 0;

  const upcomingSchedule: FlashcardUpcomingTask[] = [
    {
      label: 'Due Today & Overdue',
      dateISO: todayISO,
      count: dueTodayCards,
    },
    {
      label: 'Scheduled Tomorrow',
      dateISO: tomorrowISO,
      count: dueTomorrowCount,
    },
    {
      label: 'Next 2–7 Days',
      dateISO: weekEndISO,
      count: dueLaterThisWeekCount,
    },
  ];

  const dailyRecommendations: FlashcardRecommendation[] = [];
  if (needsRevisionCards > 0) {
    dailyRecommendations.push({
      id: 'rec-needs-rev',
      title: `Revise ${needsRevisionCards} flagged difficult card${needsRevisionCards === 1 ? '' : 's'}`,
      subtitle:
        'Spaced repetition prioritizes cards marked Needs Revision so you reinforce weak concepts before forgetting.',
      actionLabel: 'Revise Flagged Cards',
      mode: 'needs_revision',
    });
  }
  if (dueTodayCards > 0) {
    dailyRecommendations.push({
      id: 'rec-due-today',
      title: `Complete today's ${dueTodayCards}-card smart queue`,
      subtitle:
        'Includes overdue reviews, items due today, and fresh unreviewed cards in priority order.',
      actionLabel: 'Start Smart Queue',
      mode: 'smart_due',
    });
  }
  if (weakChapters.length > 0) {
    const topWeak = weakChapters[0];
    dailyRecommendations.push({
      id: `rec-weak-${topWeak.deckId}`,
      title: `Focus on ${topWeak.chapter}`,
      subtitle: `${topWeak.exam} · ${topWeak.subject} has ${topWeak.needsRevisionCount} card(s) needing revision.`,
      actionLabel: 'Study Chapter Deck',
      deckId: topWeak.deckId,
      mode: 'deck',
    });
  }

  // Daily & Weekly activity
  const last7Days = getLast7CalendarDaysISO(todayISO);
  const byDate = new Map<
    string,
    { reviewed: number; known: number; needsRevision: number }
  >();

  let todayReviewed = 0;
  for (const ev of reviews) {
    if (ev.date === todayISO) {
      todayReviewed += 1;
    }
    const bucket = byDate.get(ev.date) ?? {
      reviewed: 0,
      known: 0,
      needsRevision: 0,
    };
    bucket.reviewed += 1;
    if (ev.outcome === 'known') bucket.known += 1;
    else bucket.needsRevision += 1;
    byDate.set(ev.date, bucket);
  }

  const weeklyActivity: FlashcardWeeklyActivityPoint[] = last7Days.map(
    (iso) => {
      const entry = byDate.get(iso) ?? {
        reviewed: 0,
        known: 0,
        needsRevision: 0,
      };
      return {
        date: iso,
        shortLabel: formatShortWeekdayDate(iso),
        reviewed: entry.reviewed,
        known: entry.known,
        needsRevision: entry.needsRevision,
      };
    }
  );

  return {
    totalCards,
    masteredCards,
    needsRevisionCards,
    learningCards,
    newCards,
    dueTodayCards,
    completionPercent,
    todayReviewed,
    weakChapters: weakChapters.slice(0, 5),
    upcomingSchedule,
    dailyRecommendations: dailyRecommendations.slice(0, 3),
    weeklyActivity,
  };
}
