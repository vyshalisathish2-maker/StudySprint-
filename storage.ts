import type {
  ActiveExamSession,
  ConfidenceRating,
  ExamAttemptResult,
  ExamId,
  ExamPatternConfig,
  FlashcardDeck,
  FlashcardReviewEvent,
  FocusSessionRecord,
  StudySession,
  TestPaper,
  TextbookChapter,
  TextbookReadingState,
  TutorConversation,
  TutorMessage,
} from '../types/study';
import { DEFAULT_EXAM_PATTERNS } from '../data/examCatalog';
import { addDaysToISO, getLocalTodayISO, isValidISODate } from './dateUtils';
import { createUniqueId } from './studyCalculations';

export const STORAGE_KEYS = {
  SESSIONS: 'studysprint_sessions_v1',
  WEEKLY_GOAL: 'studysprint_weekly_goal_v1',
  CUSTOM_SUBJECTS: 'studysprint_custom_subjects_v1',
  TUTOR_CONVERSATIONS: 'studysprint_tutor_conversations_v1',
  TEXTBOOK_CHAPTERS: 'studysprint_textbook_chapters_v1',
  TEXTBOOK_PROGRESS: 'studysprint_textbook_progress_v1',
  TEST_SERIES_PATTERNS: 'studysprint_exam_patterns_v1',
  TEST_SERIES_PAPERS: 'studysprint_test_papers_v1',
  TEST_SERIES_ATTEMPTS: 'studysprint_test_attempts_v1',
  ACTIVE_EXAM_SESSION: 'studysprint_active_exam_session_v1',
  FOCUS_SESSIONS: 'studysprint_focus_sessions_v1',
  FOCUS_DAILY_GOAL: 'studysprint_focus_daily_goal_v1',
  FLASHCARD_DECKS: 'studysprint_flashcard_decks_v1',
  FLASHCARD_REVIEWS: 'studysprint_flashcard_reviews_v1',
} as const;

export const DEFAULT_DAILY_FOCUS_GOAL_MINUTES = 100;

export const DEFAULT_WEEKLY_GOAL_HOURS = 10;

function isLocalStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const probeKey = '__studysprint_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

function isValidSessionRecord(item: unknown): item is StudySession {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.date === 'string' &&
    isValidISODate(candidate.date) &&
    typeof candidate.subject === 'string' &&
    candidate.subject.trim().length > 0 &&
    typeof candidate.minutes === 'number' &&
    Number.isInteger(candidate.minutes) &&
    candidate.minutes > 0 &&
    typeof candidate.confidence === 'number' &&
    Number.isInteger(candidate.confidence) &&
    candidate.confidence >= 1 &&
    candidate.confidence <= 5
  );
}

export function loadSessions(): StudySession[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SESSIONS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSessionRecord);
  } catch {
    return [];
  }
}

export function saveSessions(sessions: StudySession[]): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
    return true;
  } catch {
    return false;
  }
}

export function loadWeeklyGoal(): number | null {
  if (!isLocalStorageAvailable()) return DEFAULT_WEEKLY_GOAL_HOURS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.WEEKLY_GOAL);
    if (raw === null) return DEFAULT_WEEKLY_GOAL_HOURS;
    if (raw === 'null') return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 168) {
      return DEFAULT_WEEKLY_GOAL_HOURS;
    }
    return Math.round(parsed * 10) / 10;
  } catch {
    return DEFAULT_WEEKLY_GOAL_HOURS;
  }
}

export function saveWeeklyGoal(goalHours: number | null): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.WEEKLY_GOAL,
      goalHours === null ? 'null' : String(goalHours)
    );
    return true;
  } catch {
    return false;
  }
}

export function loadCustomSubjects(): string[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.CUSTOM_SUBJECTS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim());
  } catch {
    return [];
  }
}

export function saveCustomSubjects(subjects: string[]): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(STORAGE_KEYS.CUSTOM_SUBJECTS, JSON.stringify(subjects));
    return true;
  } catch {
    return false;
  }
}

/**
 * Generates clearly labelled fictional sample sessions anchored to today's calendar date
 * so users/evaluators can immediately inspect weekly hours, subject chart, weakest subject,
 * and both smart alerts, then remove them cleanly with one click.
 */
export function buildSampleSessions(todayISO: string = getLocalTodayISO()): StudySession[] {
  const now = Date.now();
  const sampleSpecs: Array<{
    offsetDays: number;
    subject: string;
    minutes: number;
    confidence: ConfidenceRating;
  }> = [
    { offsetDays: 0, subject: 'Mathematics', minutes: 75, confidence: 4 },
    { offsetDays: 0, subject: 'Computer Science', minutes: 60, confidence: 5 },
    { offsetDays: -1, subject: 'Mathematics', minutes: 55, confidence: 4 },
    { offsetDays: -2, subject: 'Literature', minutes: 50, confidence: 4 },
    { offsetDays: -4, subject: 'Physics', minutes: 65, confidence: 2 },
    { offsetDays: -5, subject: 'Physics', minutes: 45, confidence: 2 },
    { offsetDays: -5, subject: 'History', minutes: 40, confidence: 3 },
  ];

  return sampleSpecs.map((spec, index) => ({
    id: createUniqueId(),
    date: addDaysToISO(todayISO, spec.offsetDays),
    subject: spec.subject,
    minutes: spec.minutes,
    confidence: spec.confidence,
    isSample: true,
    createdAt: now - index * 60_000,
    updatedAt: now - index * 60_000,
  }));
}

function isValidTutorMessage(item: unknown): item is TutorMessage {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    (candidate.role === 'user' || candidate.role === 'assistant') &&
    typeof candidate.content === 'string' &&
    typeof candidate.timestamp === 'number'
  );
}

function isValidTutorConversation(item: unknown): item is TutorConversation {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.title === 'string' &&
    typeof candidate.subject === 'string' &&
    typeof candidate.mode === 'string' &&
    Array.isArray(candidate.messages) &&
    candidate.messages.every(isValidTutorMessage) &&
    typeof candidate.createdAt === 'number' &&
    typeof candidate.updatedAt === 'number'
  );
}

export function loadTutorConversations(): TutorConversation[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TUTOR_CONVERSATIONS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidTutorConversation)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveTutorConversations(conversations: TutorConversation[]): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.TUTOR_CONVERSATIONS,
      JSON.stringify(conversations.slice(0, 25))
    );
    return true;
  } catch {
    return false;
  }
}

function isValidTextbookChapter(item: unknown): item is TextbookChapter {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.classLevel === 'string' &&
    typeof candidate.subject === 'string' &&
    typeof candidate.curriculum === 'string' &&
    typeof candidate.chapterTitle === 'string' &&
    Array.isArray(candidate.topics) &&
    candidate.topics.length > 0 &&
    typeof candidate.createdAt === 'number'
  );
}

export function loadTextbookChapters(): TextbookChapter[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TEXTBOOK_CHAPTERS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidTextbookChapter)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveTextbookChapters(chapters: TextbookChapter[]): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.TEXTBOOK_CHAPTERS,
      JSON.stringify(chapters)
    );
    return true;
  } catch {
    return false;
  }
}

export function loadTextbookReadingStates(): Record<string, TextbookReadingState> {
  if (!isLocalStorageAvailable()) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TEXTBOOK_PROGRESS);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, TextbookReadingState>;
  } catch {
    return {};
  }
}

export function saveTextbookReadingStates(
  states: Record<string, TextbookReadingState>
): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.TEXTBOOK_PROGRESS,
      JSON.stringify(states)
    );
    return true;
  } catch {
    return false;
  }
}

export function loadExamPatterns(): Record<ExamId, ExamPatternConfig> {
  const cloneDefaults = (): Record<ExamId, ExamPatternConfig> =>
    JSON.parse(JSON.stringify(DEFAULT_EXAM_PATTERNS)) as Record<
      ExamId,
      ExamPatternConfig
    >;

  if (!isLocalStorageAvailable()) return cloneDefaults();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TEST_SERIES_PATTERNS);
    if (!raw) return cloneDefaults();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return cloneDefaults();
    const rec = parsed as Partial<Record<ExamId, ExamPatternConfig>>;
    const defaults = cloneDefaults();
    return {
      jee_main: rec.jee_main?.examId === 'jee_main' ? rec.jee_main : defaults.jee_main,
      jee_advanced:
        rec.jee_advanced?.examId === 'jee_advanced'
          ? rec.jee_advanced
          : defaults.jee_advanced,
      neet_ug: rec.neet_ug?.examId === 'neet_ug' ? rec.neet_ug : defaults.neet_ug,
    };
  } catch {
    return cloneDefaults();
  }
}

export function saveExamPatterns(
  patterns: Record<ExamId, ExamPatternConfig>
): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.TEST_SERIES_PATTERNS,
      JSON.stringify(patterns)
    );
    return true;
  } catch {
    return false;
  }
}

function isValidTestPaper(item: unknown): item is TestPaper {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    c.id.length > 0 &&
    (c.examId === 'jee_main' ||
      c.examId === 'jee_advanced' ||
      c.examId === 'neet_ug') &&
    typeof c.title === 'string' &&
    Array.isArray(c.questions) &&
    c.questions.length > 0 &&
    typeof c.createdAt === 'number'
  );
}

export function loadTestPapers(): TestPaper[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TEST_SERIES_PAPERS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidTestPaper)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export function saveTestPapers(papers: TestPaper[]): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.TEST_SERIES_PAPERS,
      JSON.stringify(papers)
    );
    return true;
  } catch {
    return false;
  }
}

function isValidExamAttempt(item: unknown): item is ExamAttemptResult {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    c.id.length > 0 &&
    typeof c.testId === 'string' &&
    (c.examId === 'jee_main' ||
      c.examId === 'jee_advanced' ||
      c.examId === 'neet_ug') &&
    typeof c.submittedAt === 'number' &&
    Array.isArray(c.questionResults)
  );
}

export function loadExamAttempts(): ExamAttemptResult[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TEST_SERIES_ATTEMPTS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidExamAttempt)
      .sort((a, b) => b.submittedAt - a.submittedAt);
  } catch {
    return [];
  }
}

export function saveExamAttempts(attempts: ExamAttemptResult[]): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.TEST_SERIES_ATTEMPTS,
      JSON.stringify(attempts)
    );
    return true;
  } catch {
    return false;
  }
}

export function loadActiveExamSession(): ActiveExamSession | null {
  if (!isLocalStorageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.ACTIVE_EXAM_SESSION);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const s = parsed as Record<string, unknown>;
    if (
      typeof s.testId === 'string' &&
      typeof s.startedAt === 'number' &&
      typeof s.endsAt === 'number' &&
      s.submitted === false
    ) {
      return parsed as ActiveExamSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveExamSession(session: ActiveExamSession | null): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    if (session === null) {
      window.localStorage.removeItem(STORAGE_KEYS.ACTIVE_EXAM_SESSION);
    } else {
      window.localStorage.setItem(
        STORAGE_KEYS.ACTIVE_EXAM_SESSION,
        JSON.stringify(session)
      );
    }
    return true;
  } catch {
    return false;
  }
}

function isValidFocusSession(item: unknown): item is FocusSessionRecord {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    c.id.length > 0 &&
    typeof c.date === 'string' &&
    isValidISODate(c.date) &&
    typeof c.minutes === 'number' &&
    c.minutes > 0 &&
    typeof c.completedAt === 'number'
  );
}

export function loadFocusSessions(): FocusSessionRecord[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FOCUS_SESSIONS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidFocusSession)
      .sort((a, b) => b.completedAt - a.completedAt);
  } catch {
    return [];
  }
}

export function saveFocusSessions(sessions: FocusSessionRecord[]): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.FOCUS_SESSIONS,
      JSON.stringify(sessions)
    );
    return true;
  } catch {
    return false;
  }
}

export function loadFocusDailyGoal(): number {
  if (!isLocalStorageAvailable()) return DEFAULT_DAILY_FOCUS_GOAL_MINUTES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FOCUS_DAILY_GOAL);
    if (!raw) return DEFAULT_DAILY_FOCUS_GOAL_MINUTES;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 15 || parsed > 600) {
      return DEFAULT_DAILY_FOCUS_GOAL_MINUTES;
    }
    return Math.round(parsed);
  } catch {
    return DEFAULT_DAILY_FOCUS_GOAL_MINUTES;
  }
}

export function saveFocusDailyGoal(minutes: number): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.FOCUS_DAILY_GOAL,
      String(Math.max(15, Math.min(600, Math.round(minutes))))
    );
    return true;
  } catch {
    return false;
  }
}

function isValidFlashcardDeck(item: unknown): item is FlashcardDeck {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    c.id.length > 0 &&
    typeof c.title === 'string' &&
    typeof c.exam === 'string' &&
    typeof c.subject === 'string' &&
    typeof c.chapter === 'string' &&
    Array.isArray(c.cards) &&
    typeof c.createdAt === 'number'
  );
}

export function loadFlashcardDecks(): FlashcardDeck[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FLASHCARD_DECKS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidFlashcardDeck)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveFlashcardDecks(decks: FlashcardDeck[]): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.FLASHCARD_DECKS,
      JSON.stringify(decks)
    );
    return true;
  } catch {
    return false;
  }
}

function isValidFlashcardReviewEvent(
  item: unknown
): item is FlashcardReviewEvent {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    c.id.length > 0 &&
    typeof c.date === 'string' &&
    isValidISODate(c.date) &&
    typeof c.deckId === 'string' &&
    typeof c.cardId === 'string' &&
    (c.outcome === 'known' || c.outcome === 'needs_revision') &&
    typeof c.timestamp === 'number'
  );
}

export function loadFlashcardReviews(): FlashcardReviewEvent[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FLASHCARD_REVIEWS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidFlashcardReviewEvent)
      .sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    return [];
  }
}

export function saveFlashcardReviews(events: FlashcardReviewEvent[]): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.FLASHCARD_REVIEWS,
      JSON.stringify(events.slice(0, 1500))
    );
    return true;
  } catch {
    return false;
  }
}


