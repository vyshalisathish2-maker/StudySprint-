import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-3.5-flash-lite';

type LearningMode = 'simple' | 'detailed' | 'exam' | 'step_by_step';
type TutorAction =
  | 'explain_concept'
  | 'give_example'
  | 'test_understanding'
  | 'give_hint'
  | 'simplify_answer'
  | 'explain_mistake';

interface ClientMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface TutorRequestBody {
  messages?: ClientMessage[];
  subject?: string;
  mode?: LearningMode;
  action?: TutorAction;
}

const MODE_INSTRUCTIONS: Record<LearningMode, string> = {
  simple:
    'LEARNING MODE — Simple Explanation: Explain as if teaching a curious beginner. Use plain everyday language, intuitive analogies, short paragraphs, and avoid unnecessary jargon unless you define it immediately.',
  detailed:
    'LEARNING MODE — Detailed Learning: Provide a thorough, well-structured academic explanation. Cover core definitions, underlying principles, how concepts connect, edge cases, and key takeaways.',
  exam:
    'LEARNING MODE — Exam Preparation: Focus on high-yield exam concepts, key definitions/formulas to remember, common student mistakes or traps, and include 1–2 targeted practice/exam-style questions when helpful.',
  step_by_step:
    'LEARNING MODE — Step-by-Step Solver: Break numerical problems, proofs, derivations, and logical tasks into numbered sequential steps. State known values, show each transformation clearly, include units, and verify the final answer.',
};

const ACTION_INSTRUCTIONS: Record<TutorAction, string> = {
  explain_concept:
    'SPECIAL ACTION — Explain This Concept: Give a crisp, structured explanation of the concept under discussion, highlighting why it works and how it fits into the topic.',
  give_example:
    'SPECIAL ACTION — Give Me an Example: Provide a concrete, relatable worked example that illustrates the current concept clearly.',
  test_understanding:
    'SPECIAL ACTION — Test My Understanding: Ask the student 1–2 thoughtful check-for-understanding questions (or a short mini-problem) on the current topic without immediately giving away the full answer, and invite them to try.',
  give_hint:
    'SPECIAL ACTION — Give Me a Hint: Give a helpful nudge or partial next step so the student can solve the problem themselves, without spoiling the final answer.',
  simplify_answer:
    'SPECIAL ACTION — Simplify This Answer: Rewrite the previous explanation in much simpler, shorter, beginner-friendly terms using an everyday analogy.',
  explain_mistake:
    'SPECIAL ACTION — Explain My Mistake: Carefully identify what went wrong in the student’s reasoning, calculation, or code, explain why that misconception happens, and show the corrected approach kindly.',
};

function buildSystemInstruction(
  subject: string,
  mode: LearningMode,
  action?: TutorAction
): string {
  const subjectLine = subject
    ? `ACTIVE SUBJECT: ${subject}. Tailor terminology, formulas, notation, and examples to ${subject}.`
    : 'ACTIVE SUBJECT: No specific subject locked. Adapt naturally to whatever topic the student asks about.';

  const parts = [
    'You are StudySprint AI Tutor, a patient, accurate, encouraging personal tutor for students.',
    subjectLine,
    MODE_INSTRUCTIONS[mode] || MODE_INSTRUCTIONS.simple,
    action && ACTION_INSTRUCTIONS[action] ? ACTION_INSTRUCTIONS[action] : '',
    [
      'CORE TUTORING RULES:',
      '- Remember and build naturally on the current conversation context and follow-up questions.',
      '- Be strictly accurate. If a question is ambiguous, lacks needed values, or exceeds what can be stated with certainty, admit uncertainty clearly and ask for the missing information instead of guessing or fabricating facts.',
      '- Format responses cleanly with Markdown headings/lists when helpful.',
      '- Wrap inline mathematical expressions in single dollar signs ($...$) and standalone equations in double dollar signs ($$...$$) using standard LaTeX.',
      '- Wrap programming code in fenced Markdown code blocks with the language name (e.g. ```python).',
    ].join('\n'),
  ].filter(Boolean);

  return parts.join('\n\n');
}

function formatConversationInput(messages: ClientMessage[]) {
  const recent = messages.slice(-24);
  if (recent.length === 1) {
    return recent[0].content;
  }
  return recent.map((msg) => ({
    type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: msg.content }],
  }));
}

import { normalizeGeneratedChapter } from './src/utils/textbookHelpers.ts';
import { normalizeGeneratedQuestions } from './src/utils/examHelpers.ts';
import { normalizeGeneratedFlashcards } from './src/utils/flashcardHelpers.ts';
import { createUniqueId } from './src/utils/studyCalculations.ts';
import type {
  ExamDifficulty,
  ExamId,
  ExamQuestion,
  ExamQuestionType,
  FlashcardExamCategory,
  FlashcardSubject,
} from './src/types/study.ts';

function getAiClient(timeoutMs = 30000): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: timeoutMs,
    },
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getStatusCodeFromError(err: unknown): number {
  if (err && typeof err === 'object') {
    const e = err as Record<string, unknown>;
    if (typeof e.status === 'number') return e.status;
    if (typeof e.statusCode === 'number') return e.statusCode;
    if (e.cause && typeof e.cause === 'object') {
      const c = e.cause as Record<string, unknown>;
      if (typeof c.status === 'number') return c.status;
      if (typeof c.statusCode === 'number') return c.statusCode;
    }
  }
  return 500;
}

function getMessageFromError(err: unknown): string {
  if (err && typeof err === 'object') {
    const e = err as Record<string, unknown>;
    if (e.cause && typeof e.cause === 'object') {
      const c = e.cause as Record<string, unknown>;
      if (c.error && typeof c.error === 'object') {
        const inner = c.error as Record<string, unknown>;
        if (typeof inner.message === 'string' && inner.message.trim()) {
          return inner.message.trim();
        }
      }
      if (typeof c.message === 'string' && c.message.trim()) {
        return c.message.trim();
      }
    }
  }
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as Record<string, unknown>).message);
  }
  return 'An unexpected error occurred while contacting Gemini.';
}

function isTimeoutError(err: unknown): boolean {
  const msg = getMessageFromError(err).toLowerCase();
  const name = err instanceof Error ? err.name.toLowerCase() : '';
  return (
    name.includes('timeout') ||
    name.includes('abort') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('aborted')
  );
}

function repairLatexJsonEscapes(input: string): string {
  let out = '';
  let inString = false;
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (!inString) {
      if (ch === '"') {
        inString = true;
      }
      out += ch;
      i += 1;
      continue;
    }

    // Inside a JSON string literal
    if (ch === '"') {
      inString = false;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === '\\') {
      const next = input[i + 1];
      if (next === undefined) {
        out += '\\\\';
        i += 1;
        continue;
      }

      if (next === '"' || next === '\\' || next === '/') {
        out += ch + next;
        i += 2;
        continue;
      }

      if (next === 'u') {
        const hex = input.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += input.slice(i, i + 6);
          i += 6;
          continue;
        }
        out += '\\\\u';
        i += 2;
        continue;
      }

      if (next === 'n' || next === 'r' || next === 't' || next === 'b' || next === 'f') {
        const after = input[i + 2] ?? '';
        const isLatexMacro =
          next === 'n' ? /^[a-z]$/.test(after) : /^[a-zA-Z]$/.test(after);
        // If followed by a letter (e.g. \theta, \frac, \beta, \right, \nu, \neq), treat as LaTeX macro
        if (isLatexMacro) {
          out += '\\\\' + next;
          i += 2;
          continue;
        }
        out += ch + next;
        i += 2;
        continue;
      }

      // Any other escaped character (e.g. \vec, \alpha, \sin, \cos, \{, \}) must be double-escaped for valid JSON
      out += '\\\\' + next;
      i += 2;
      continue;
    }

    // Raw unescaped newline/tab inside string
    if (ch === '\n') {
      out += '\\n';
      i += 1;
      continue;
    }
    if (ch === '\r') {
      out += '\\r';
      i += 1;
      continue;
    }
    if (ch === '\t') {
      out += '\\t';
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

function stripTrailingJsonCommas(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    if (ch === ',') {
      let j = i + 1;
      while (j < input.length && /\s/.test(input[j])) j += 1;
      if (input[j] === '}' || input[j] === ']') {
        continue;
      }
    }

    out += ch;
  }

  return out;
}

function parseJsonObjectSafely(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const candidates = [trimmed];
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    candidates.push(fenceMatch[1].trim());
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    const repaired = stripTrailingJsonCommas(repairLatexJsonEscapes(candidate));
    for (const attemptText of [candidate, stripTrailingJsonCommas(candidate), repaired]) {
      try {
        const parsed = JSON.parse(attemptText) as unknown;
        if (Array.isArray(parsed)) {
          return { questions: parsed };
        }
        if (parsed && typeof parsed === 'object') {
          return parsed as Record<string, unknown>;
        }
      } catch {
        // Try next candidate or repaired variant
      }
    }
  }
  return null;
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  params: {
    input: ReturnType<typeof formatConversationInput>;
    systemInstruction: string;
    thinkingLevel: 'minimal' | 'low';
    responseFormat?: {
      type: 'text';
      mime_type: 'application/json';
      schema?: Record<string, unknown>;
    };
  }
) {
  let lastError: unknown;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const attemptStart = Date.now();
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: params.input,
        system_instruction: params.systemInstruction,
        generation_config: {
          thinking_level: params.thinkingLevel,
        },
        ...(params.responseFormat ? { response_format: params.responseFormat } : {}),
        store: false,
      });
      return interaction;
    } catch (err) {
      lastError = err;
      const status = getStatusCodeFromError(err);
      const msg = getMessageFromError(err).toLowerCase();
      const elapsedMs = Date.now() - attemptStart;
      const isDailyLimit = msg.includes('per day') || msg.includes('daily');
      const isRetryable =
        !isTimeoutError(err) &&
        !isDailyLimit &&
        elapsedMs < 15000 &&
        (status === 503 || status === 502 || status === 429);
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      await sleep(1500 * attempt);
    }
  }

  throw lastError;
}

type TextbookExplainStyle =
  | 'simpler'
  | 'example'
  | 'step_by_step'
  | 'analogy'
  | 'jee_prep'
  | 'derivation';

const SUBJECT_TEXTBOOK_GUIDANCE: Record<string, string> = {
  Physics:
    'PHYSICS RULES: Explain physical intuition first, then present rigorous mathematical derivations, formulas with variable definitions, SI units and dimensional formulas (e.g., $[M L T^{-2}]$), conceptual examples, and step-by-step numerical problems. For diagrams, use coordinate_plot for motion/wave/field graphs or labeled_schematic for ray, circuit, or free-body diagrams.',
  Chemistry:
    'CHEMISTRY RULES: Explain chemical concepts step by step, include balanced chemical equations (with states/conditions), reaction mechanisms where relevant, important exceptions clearly flagged, molecular/orbital geometry insights, and numerical problems. Use flow_diagram for reaction mechanisms/pathways or labeled_schematic/coordinate_plot for energy profiles and molecular geometry.',
  Mathematics:
    'MATHEMATICS RULES: Build from foundational definitions to theorems and step-by-step proofs/derivations. Provide worked problems, include alternative solving methods where genuinely helpful, and craft progressively challenging practice questions. Use coordinate_plot for function graphs/curves or labeled_schematic for geometric figures.',
  'Computer Science':
    'COMPUTER SCIENCE RULES: Explain underlying theory clearly, provide clean syntax and well-commented code examples in fenced Markdown blocks, walk through algorithms step by step with time/space complexity, include practical examples, and highlight common programming bugs/edge cases. Use flow_diagram for algorithm flowcharts.',
};

const TEXTBOOK_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    disclaimer: { type: 'string' },
    introduction: { type: 'string' },
    learningObjectives: { type: 'array', items: { type: 'string' } },
    prerequisites: { type: 'array', items: { type: 'string' } },
    topics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          explanation: { type: 'string' },
          definitions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                term: { type: 'string' },
                definition: { type: 'string' },
              },
              required: ['term', 'definition'],
            },
          },
          principles: { type: 'array', items: { type: 'string' } },
          derivations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                steps: { type: 'array', items: { type: 'string' } },
              },
              required: ['title', 'steps'],
            },
          },
          formulas: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                expression: { type: 'string' },
                variables: { type: 'string' },
                unitsAndDimensions: { type: 'string' },
              },
              required: ['name', 'expression'],
            },
          },
          workedExamples: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                problem: { type: 'string' },
                given: { type: 'string' },
                solutionSteps: { type: 'array', items: { type: 'string' } },
                finalAnswer: { type: 'string' },
                alternativeMethod: { type: 'string' },
              },
              required: ['title', 'problem', 'solutionSteps', 'finalAnswer'],
            },
          },
          applications: { type: 'array', items: { type: 'string' } },
          commonMistakes: { type: 'array', items: { type: 'string' } },
          examPoints: { type: 'array', items: { type: 'string' } },
          diagram: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              title: { type: 'string' },
              caption: { type: 'string' },
              xLabel: { type: 'string' },
              yLabel: { type: 'string' },
              xMin: { type: 'number' },
              xMax: { type: 'number' },
              yMin: { type: 'number' },
              yMax: { type: 'number' },
              series: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    colorRole: { type: 'string' },
                    points: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          x: { type: 'number' },
                          y: { type: 'number' },
                        },
                        required: ['x', 'y'],
                      },
                    },
                  },
                  required: ['label', 'points'],
                },
              },
              nodes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    detail: { type: 'string' },
                  },
                  required: ['id', 'label'],
                },
              },
              edges: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    from: { type: 'string' },
                    to: { type: 'string' },
                    label: { type: 'string' },
                  },
                  required: ['from', 'to'],
                },
              },
              elements: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    kind: { type: 'string' },
                    x1: { type: 'number' },
                    y1: { type: 'number' },
                    x2: { type: 'number' },
                    y2: { type: 'number' },
                    x: { type: 'number' },
                    y: { type: 'number' },
                    r: { type: 'number' },
                    width: { type: 'number' },
                    height: { type: 'number' },
                    label: { type: 'string' },
                    style: { type: 'string' },
                  },
                  required: ['kind'],
                },
              },
            },
            required: ['type', 'title', 'caption'],
          },
          practiceQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string' },
                question: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correctIndex: { type: 'integer' },
                expectedAnswer: { type: 'string' },
                unit: { type: 'string' },
                explanation: { type: 'string' },
              },
              required: ['type', 'question', 'explanation'],
            },
          },
        },
        required: [
          'title',
          'summary',
          'explanation',
          'definitions',
          'principles',
          'formulas',
          'workedExamples',
          'applications',
          'commonMistakes',
          'examPoints',
          'practiceQuestions',
        ],
      },
    },
    chapterSummary: { type: 'string' },
    revisionNotes: {
      type: 'object',
      properties: {
        keyConcepts: { type: 'array', items: { type: 'string' } },
        importantDefinitions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              term: { type: 'string' },
              definition: { type: 'string' },
            },
            required: ['term', 'definition'],
          },
        },
        importantFormulas: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              expression: { type: 'string' },
            },
            required: ['name', 'expression'],
          },
        },
        frequentlyConfused: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              pair: { type: 'string' },
              distinction: { type: 'string' },
            },
            required: ['pair', 'distinction'],
          },
        },
        keyDerivations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              summary: { type: 'string' },
            },
            required: ['title', 'summary'],
          },
        },
        quickBullets: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'keyConcepts',
        'importantDefinitions',
        'importantFormulas',
        'frequentlyConfused',
        'keyDerivations',
        'quickBullets',
      ],
    },
  },
  required: [
    'disclaimer',
    'introduction',
    'learningObjectives',
    'prerequisites',
    'topics',
    'chapterSummary',
    'revisionNotes',
  ],
};

function mapGeminiErrorResponse(err: unknown) {
  const status = getStatusCodeFromError(err);
  const rawMessage = getMessageFromError(err);
  const lower = rawMessage.toLowerCase();
  const timedOut = isTimeoutError(err);

  const logLine = `[Gemini upstream] status=${timedOut ? 504 : status} model=${MODEL_NAME} msg=${rawMessage.slice(0, 180)}`;
  console.warn(logLine);

  let httpStatus = status >= 400 && status < 600 ? status : 500;
  let userMessage =
    'Unable to reach Gemini right now. Please try again in a moment.';

  if (timedOut) {
    httpStatus = 504;
    userMessage =
      'Gemini took too long to generate this batch. Please try again or use fewer questions.';
  } else if (status === 400 || rawMessage.includes('API_KEY_INVALID')) {
    userMessage =
      'The Gemini API key appears invalid. Please verify your API key in Settings > Secrets.';
  } else if (status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    userMessage =
      'Permission denied by Gemini API. Please verify your API key permissions in Settings > Secrets.';
  } else if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    userMessage =
      'Gemini is temporarily rate-limited. Please wait a few seconds and try again.';
  } else if (
    status === 503 ||
    lower.includes('high demand') ||
    lower.includes('service_unavailable')
  ) {
    httpStatus = 503;
    userMessage =
      'Gemini is experiencing temporary high demand right now. Please wait a few seconds and try again.';
  } else if (status === 404) {
    userMessage = `Model configuration error: ${rawMessage}`;
  }

  return {
    httpStatus,
    userMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: MODEL_NAME });
  });

  app.post('/api/tutor', async (req, res) => {
    try {
      const body = (req.body ?? {}) as TutorRequestBody;
      const rawMessages = Array.isArray(body.messages) ? body.messages : [];
      const cleanedMessages: ClientMessage[] = rawMessages
        .filter(
          (m): m is ClientMessage =>
            Boolean(m) &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim().length > 0
        )
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, 12000),
        }));

      if (cleanedMessages.length === 0) {
        res.status(400).json({
          error: 'Please enter a question or message before sending.',
        });
        return;
      }

      const lastMessage = cleanedMessages[cleanedMessages.length - 1];
      if (lastMessage.role !== 'user') {
        res.status(400).json({
          error: 'The latest message in the conversation must be from the student.',
        });
        return;
      }

      const ai = getAiClient(55000);
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please check Settings > Secrets.',
        });
        return;
      }

      const subject =
        typeof body.subject === 'string' ? body.subject.trim().slice(0, 60) : '';
      const validModes: LearningMode[] = [
        'simple',
        'detailed',
        'exam',
        'step_by_step',
      ];
      const mode: LearningMode = validModes.includes(body.mode as LearningMode)
        ? (body.mode as LearningMode)
        : 'simple';

      const validActions: TutorAction[] = [
        'explain_concept',
        'give_example',
        'test_understanding',
        'give_hint',
        'simplify_answer',
        'explain_mistake',
      ];
      const action: TutorAction | undefined = validActions.includes(
        body.action as TutorAction
      )
        ? (body.action as TutorAction)
        : undefined;

      const systemInstruction = buildSystemInstruction(subject, mode, action);
      const input = formatConversationInput(cleanedMessages);
      const thinkingLevel =
        mode === 'simple' && !action ? 'minimal' : 'low';

      const interaction = await callGeminiWithRetry(ai, {
        input,
        systemInstruction,
        thinkingLevel,
      });

      const reply = (interaction.output_text ?? '').trim();
      if (!reply) {
        res.status(502).json({
          error: 'Gemini returned an empty response. Please try rephrasing your question.',
        });
        return;
      }

      res.json({
        reply,
        model: MODEL_NAME,
      });
    } catch (err) {
      const mapped = mapGeminiErrorResponse(err);
      res.status(mapped.httpStatus).json({ error: mapped.userMessage });
    }
  });

  app.post('/api/textbook/generate', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const classLevel =
        typeof body.classLevel === 'string' ? body.classLevel.trim() : '';
      const subject =
        typeof body.subject === 'string' ? body.subject.trim() : '';
      const curriculum =
        typeof body.curriculum === 'string' ? body.curriculum.trim() : '';
      const chapterTitle =
        typeof body.chapterTitle === 'string' ? body.chapterTitle.trim() : '';
      const learningLevel =
        typeof body.learningLevel === 'string'
          ? body.learningLevel.trim()
          : 'Intermediate';

      if (!classLevel || !subject || !curriculum || !chapterTitle) {
        res.status(400).json({
          error:
            'Please select Class, Subject, Curriculum, and Chapter before generating.',
        });
        return;
      }

      const validLevels = new Set([
        'Beginner',
        'Intermediate',
        'Advanced',
        'JEE Main',
        'JEE Advanced',
      ]);
      const normalizedLevel = (
        validLevels.has(learningLevel) ? learningLevel : 'Intermediate'
      ) as 'Beginner' | 'Intermediate' | 'Advanced' | 'JEE Main' | 'JEE Advanced';

      const ai = getAiClient(90000);
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please check Settings > Secrets.',
        });
        return;
      }

      const subjectGuidance =
        SUBJECT_TEXTBOOK_GUIDANCE[subject] ||
        'SUBJECT RULES: Provide rigorous, domain-authentic educational explanations, clear examples, key terminology, and exam-relevant practice questions.';

      const systemInstruction = [
        'You are an expert textbook author and curriculum designer creating original, deeply educational study chapters.',
        `TARGET: ${classLevel} · ${subject} · Curriculum: ${curriculum} · Learning Level: ${normalizedLevel}.`,
        subjectGuidance,
        [
          'ACCURACY & CURRICULUM QUALITY CONTROL:',
          '- Create 100% original explanations. NEVER copy copyrighted NCERT or commercial textbook prose verbatim, and NEVER claim this is an official NCERT publication (state clearly in disclaimer that it is an original AI-generated study guide aligned with the syllabus).',
          '- Follow the selected curriculum scope faithfully and explicitly label any optional competitive/advanced extensions.',
          '- NEVER invent formulas, theorems, constants, or historical/scientific facts. Double-check every numerical calculation step by step before writing the final answer.',
          '- Use LaTeX math ($...$ inline and $$...$$ display) inside text fields and formula expressions. Use fenced Markdown code blocks for programming code.',
          '- Generate 3 comprehensive topics progressing from fundamental principles to advanced applications.',
          '- In each topic, include at least 2 worked examples and 3 practice questions mixing types: "mcq", "numerical", "assertion_reason", "conceptual", "jee_main", or "jee_advanced". For mcq/assertion_reason/jee_main/jee_advanced include 4 options and 0-based correctIndex. For numerical include expectedAnswer (and unit if applicable). For conceptual include expectedAnswer.',
          '- Include a meaningful diagram inside topics where visual intuition helps, using ONLY one of these exact diagram structures:',
          '  1) type="coordinate_plot": xLabel, yLabel, xMin, xMax, yMin, yMax, series: [{label, colorRole: "primary"|"secondary", points: [{x, y}]}] (at least 5 points per curve).',
          '  2) type="flow_diagram": nodes: [{id, label, detail}], edges: [{from, to, label}].',
          '  3) type="labeled_schematic": elements using a 520x260 coordinate canvas with kind in ["line","arrow","rect","circle","text"], numeric x1/y1/x2/y2 or x/y/width/height/r, label, and style ("solid"|"dashed"|"accent"). Keep coordinates within x: 20..500, y: 20..240.',
        ].join('\n'),
      ].join('\n\n');

      const prompt = `Generate a complete, structured, high-depth textbook chapter for "${chapterTitle}" (${classLevel} ${subject}, ${curriculum}, ${normalizedLevel} level). Ensure thorough explanations, accurate derivations, solved examples, clear diagrams, common mistakes, exam points, revision notes, and end-of-topic practice questions.`;

      const interaction = await callGeminiWithRetry(ai, {
        input: prompt,
        systemInstruction,
        thinkingLevel: 'low',
        responseFormat: {
          type: 'text',
          mime_type: 'application/json',
          schema: TEXTBOOK_JSON_SCHEMA,
        },
      });

      const rawJson = (interaction.output_text ?? '').trim();
      if (!rawJson) {
        res.status(502).json({
          error: 'Gemini returned an empty textbook response. Please try again.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        res.status(502).json({
          error: 'Generated textbook output could not be parsed cleanly. Please try again.',
        });
        return;
      }

      const chapter = normalizeGeneratedChapter(parsed, {
        classLevel,
        subject,
        curriculum,
        chapterTitle,
        learningLevel: normalizedLevel,
      });

      if (!chapter) {
        res.status(502).json({
          error:
            'Generated chapter was missing required educational sections. Please try generating again.',
        });
        return;
      }

      res.json({ chapter, model: MODEL_NAME });
    } catch (err) {
      const mapped = mapGeminiErrorResponse(err);
      res.status(mapped.httpStatus).json({ error: mapped.userMessage });
    }
  });

  app.post('/api/textbook/explain', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const topicTitle =
        typeof body.topicTitle === 'string' ? body.topicTitle.trim() : '';
      const topicContext =
        typeof body.topicContext === 'string'
          ? body.topicContext.trim().slice(0, 6000)
          : '';
      const subject =
        typeof body.subject === 'string' ? body.subject.trim() : '';
      const classLevel =
        typeof body.classLevel === 'string' ? body.classLevel.trim() : '';
      const curriculum =
        typeof body.curriculum === 'string' ? body.curriculum.trim() : '';
      const explainStyle =
        typeof body.explainStyle === 'string'
          ? (body.explainStyle.trim() as TextbookExplainStyle)
          : 'simpler';
      const customQuestion =
        typeof body.customQuestion === 'string'
          ? body.customQuestion.trim().slice(0, 1000)
          : '';

      if (!topicTitle) {
        res.status(400).json({ error: 'Topic title is required.' });
        return;
      }

      const ai = getAiClient(55000);
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please check Settings > Secrets.',
        });
        return;
      }

      const stylePrompts: Record<TextbookExplainStyle, string> = {
        simpler:
          'Explain ONLY this selected topic in much simpler, beginner-friendly language without skipping accuracy.',
        example:
          'Explain ONLY this selected topic through a concrete, worked real-world or numerical example.',
        step_by_step:
          'Break down ONLY this selected topic into clear numbered sequential steps from basics to conclusion.',
        analogy:
          'Explain ONLY this selected topic using a memorable everyday analogy, then map each part of the analogy back to the real concept.',
        jee_prep:
          'Explain ONLY this selected topic specifically for JEE Main / JEE Advanced preparation: highlight key traps, edge cases, shortcut insights, and high-yield exam takeaways.',
        derivation:
          'Walk through the complete mathematical derivation for ONLY this selected topic, justifying every step, assumption, and boundary condition.',
      };

      const systemInstruction = [
        `You are StudySprint AI Textbook Assistant helping a ${classLevel || 'high school'} student studying ${subject || 'this topic'} (${curriculum || 'standard syllabus'}).`,
        stylePrompts[explainStyle] || stylePrompts.simpler,
        'Focus strictly on the selected topic below. Use clean Markdown, LaTeX math ($...$ / $$...$$), and fenced code blocks if relevant. Admit uncertainty if anything is outside known assumptions.',
      ].join('\n\n');

      const userPrompt = customQuestion
        ? `Topic: ${topicTitle}\n\nTopic Excerpt:\n${topicContext}\n\nStudent Question about this topic: ${customQuestion}`
        : `Topic: ${topicTitle}\n\nTopic Content:\n${topicContext}\n\nPlease explain this topic according to the requested mode.`;

      const interaction = await callGeminiWithRetry(ai, {
        input: userPrompt,
        systemInstruction,
        thinkingLevel: explainStyle === 'simpler' ? 'minimal' : 'low',
      });

      const explanation = (interaction.output_text ?? '').trim();
      if (!explanation) {
        res.status(502).json({
          error: 'Gemini returned an empty explanation. Please try again.',
        });
        return;
      }

      res.json({ explanation, model: MODEL_NAME });
    } catch (err) {
      const mapped = mapGeminiErrorResponse(err);
      res.status(mapped.httpStatus).json({ error: mapped.userMessage });
    }
  });

  const EXAM_ALLOWED_SUBJECTS: Record<ExamId, string[]> = {
    jee_main: ['Physics', 'Chemistry', 'Mathematics'],
    jee_advanced: ['Physics', 'Chemistry', 'Mathematics'],
    neet_ug: ['Physics', 'Chemistry', 'Botany', 'Zoology'],
  };

  const EXAM_ALLOWED_TYPES: Record<ExamId, ExamQuestionType[]> = {
    jee_main: ['single_mcq', 'numerical', 'assertion_reason', 'statement_based'],
    jee_advanced: [
      'single_mcq',
      'multiple_correct',
      'numerical',
      'matching',
      'passage_based',
    ],
    neet_ug: [
      'single_mcq',
      'statement_based',
      'assertion_reason',
      'passage_based',
      'numerical',
    ],
  };

  const EXAM_SYSTEM_GUIDELINES: Record<ExamId, string> = {
    jee_main: [
      'EXAMINATION: JEE Main (Paper 1 · Engineering Entrance).',
      'SUBJECTS ALLOWED: ONLY Physics, Chemistry, Mathematics.',
      'FORMATS ALLOWED: ONLY "single_mcq", "numerical", "assertion_reason", "statement_based". NEVER generate "multiple_correct", "matching", or Biology questions.',
      'STYLE: NTA JEE Main conceptual + speed numerical questions grounded in Class 11 & 12 syllabus. Numerical questions must have exact clean integer or 2-decimal answers.',
    ].join('\n'),
    jee_advanced: [
      'EXAMINATION: JEE Advanced (IIT Entrance · Multi-Concept Rigor).',
      'SUBJECTS ALLOWED: ONLY Physics, Chemistry, Mathematics.',
      'FORMATS ALLOWED: "single_mcq", "multiple_correct", "numerical", "matching", "passage_based".',
      'STYLE: High-depth multi-concept analytical reasoning, graph interpretation, synthesis, and edge-case analysis. For "multiple_correct", provide 4 options where 1, 2, 3, or 4 options may be correct via correctOptionIndices (0-based array). For "matching", provide matchingPairs (4 rows) and 4 options.',
    ].join('\n'),
    neet_ug: [
      'EXAMINATION: NEET-UG (Medical Entrance · Strictly NCERT Aligned).',
      'SUBJECTS ALLOWED: ONLY Physics, Chemistry, Botany, Zoology. NEVER generate Mathematics or "multiple_correct" questions.',
      'FORMATS ALLOWED: "single_mcq", "statement_based", "assertion_reason", "passage_based", "numerical" (concise Physics/Physical Chemistry calculations).',
      'STYLE: NCERT Class 11 & 12 line-by-line conceptual precision, Statement I & Statement II traps, Assertion & Reason logic, and include optional clean SVG diagrams (diagram field) for Botany/Zoology/Physics/Chemistry conceptual visuals where helpful.',
    ].join('\n'),
  };

  app.post('/api/test-series/generate', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawExamId = typeof body.examId === 'string' ? body.examId.trim() : '';
      if (
        rawExamId !== 'jee_main' &&
        rawExamId !== 'jee_advanced' &&
        rawExamId !== 'neet_ug'
      ) {
        res.status(400).json({
          error: 'Please select a valid examination (JEE Main, JEE Advanced, or NEET-UG).',
        });
        return;
      }
      const examId: ExamId = rawExamId;
      const examAllowedSubjects = EXAM_ALLOWED_SUBJECTS[examId];
      const examAllowedTypes = EXAM_ALLOWED_TYPES[examId];

      const rawSubjects = Array.isArray(body.subjects)
        ? body.subjects
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim())
        : [];

      const expandedSubjects: string[] = [];
      for (const s of rawSubjects) {
        if (examId === 'neet_ug' && s.toLowerCase() === 'biology') {
          expandedSubjects.push('Botany', 'Zoology');
        } else if (examAllowedSubjects.includes(s)) {
          expandedSubjects.push(s);
        }
      }
      const selectedSubjects =
        expandedSubjects.length > 0
          ? Array.from(new Set(expandedSubjects))
          : examAllowedSubjects;

      const rawTypes = Array.isArray(body.questionTypes)
        ? body.questionTypes.filter(
            (t): t is ExamQuestionType =>
              typeof t === 'string' &&
              examAllowedTypes.includes(t as ExamQuestionType)
          )
        : [];
      const selectedTypes =
        rawTypes.length > 0 ? Array.from(new Set(rawTypes)) : examAllowedTypes;

      const classScope =
        typeof body.classScope === 'string' && body.classScope.trim()
          ? body.classScope.trim()
          : 'Class 11 & 12';
      const chapters = Array.isArray(body.chapters)
        ? body.chapters
            .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
            .map((c) => c.trim())
            .slice(0, 20)
        : [];
      const topicFocus =
        typeof body.topicFocus === 'string'
          ? body.topicFocus.trim().slice(0, 300)
          : '';
      const textbookContext =
        typeof body.textbookContext === 'string'
          ? body.textbookContext.trim().slice(0, 2500)
          : '';
      const existingStems = Array.isArray(body.existingStems)
        ? body.existingStems
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .slice(0, 60)
        : [];

      const rawCount =
        typeof body.questionCount === 'number'
          ? Math.round(body.questionCount)
          : 10;
      const questionCount = Math.max(3, Math.min(60, rawCount));

      const validDiffs: ExamDifficulty[] = [
        'Easy',
        'Moderate',
        'Difficult',
        'Mixed',
        'Exam-level',
      ];
      const difficulty: ExamDifficulty = validDiffs.includes(
        body.difficulty as ExamDifficulty
      )
        ? (body.difficulty as ExamDifficulty)
        : 'Exam-level';

      const positiveMarksDefault =
        typeof body.positiveMarksDefault === 'number' &&
        Number.isFinite(body.positiveMarksDefault) &&
        body.positiveMarksDefault > 0
          ? body.positiveMarksDefault
          : 4;
      const negativeMarksMcq =
        typeof body.negativeMarksMcq === 'number' &&
        Number.isFinite(body.negativeMarksMcq) &&
        body.negativeMarksMcq >= 0
          ? body.negativeMarksMcq
          : 1;
      const negativeMarksNumerical =
        typeof body.negativeMarksNumerical === 'number' &&
        Number.isFinite(body.negativeMarksNumerical) &&
        body.negativeMarksNumerical >= 0
          ? body.negativeMarksNumerical
          : examId === 'jee_advanced'
          ? 0
          : 1;

      const ai = getAiClient(58000);
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please check Settings > Secrets.',
        });
        return;
      }

      // Batch into compact chunks of up to 5 questions so each Gemini call stays fast (<25s) and avoids proxy/JSON timeouts
      const batches: Array<{ subjects: string[]; count: number }> = [];
      if (questionCount <= 5) {
        batches.push({ subjects: selectedSubjects, count: questionCount });
      } else {
        const perSubjectBase = Math.floor(questionCount / selectedSubjects.length);
        let remainder = questionCount % selectedSubjects.length;
        for (const subj of selectedSubjects) {
          let subTarget = perSubjectBase + (remainder > 0 ? 1 : 0);
          if (remainder > 0) remainder -= 1;
          while (subTarget > 0) {
            const chunk = Math.min(5, subTarget);
            batches.push({ subjects: [subj], count: chunk });
            subTarget -= chunk;
          }
        }
      }

      const systemInstruction = [
        'You are an expert competitive examination paper setter creating 100% original, mathematically and scientifically verified questions.',
        EXAM_SYSTEM_GUIDELINES[examId],
        [
          'OUTPUT FORMAT — RETURN ONLY VALID JSON:',
          'Return a JSON object: { "questions": [ ... ] } where every question object has:',
          '- subject (string), chapter (string), topic (string), type (string), difficulty (string), isMultiConcept (boolean), questionText (string)',
          '- Optional context fields when required by type: passageText, statementA, statementB, matchingPairs ([{left, right}])',
          '- For "single_mcq", "assertion_reason", "statement_based", "matching", "passage_based": options (4 strings), correctOptionIndex (integer 0..3)',
          '- For "multiple_correct" (JEE Advanced only): options (4 strings), correctOptionIndices (array of 0-based integers)',
          '- For "numerical": expectedNumericalAnswer (string like "12" or "2.5"), unit (string, optional)',
          '- answerKeyUncertain (boolean, true ONLY if a unique exact answer cannot be verified)',
          '- solution: { correctAnswerSummary (string), detailedExplanation (1-2 crisp sentences), numericalSteps (2-3 short step strings), importantFormulas (1-2 LaTeX strings), conceptualBackground (1 brief sentence), incorrectOptionReasons (brief reason per wrong option) }',
          'RULES:',
          `- Class Scope: ${classScope}. Difficulty: ${difficulty}. Allowed question types ONLY: ${selectedTypes.join(', ')}.`,
          '- Verify calculations carefully before choosing the answer index or numerical value. Never invent an unverified key.',
          '- Use $...$ inline and $$...$$ display LaTeX, and ALWAYS escape backslashes inside JSON strings as \\\\ (e.g. "$\\\\frac{1}{2}$", "$\\\\theta$"). Keep text concise so JSON finishes quickly.',
        ].join('\n'),
      ].join('\n\n');

      const generateBatch = async (
        batchSubjects: string[],
        count: number,
        batchIdx: number,
        priorStems: string[]
      ): Promise<unknown[]> => {
        const avoidList = [...existingStems, ...priorStems].slice(-20);
        const promptParts = [
          `Generate exactly ${count} original ${examId.toUpperCase()} question${count === 1 ? '' : 's'}.`,
          `Subjects for this batch: ${batchSubjects.join(', ')}.`,
          `Class scope: ${classScope}. Difficulty: ${difficulty}.`,
          chapters.length > 0
            ? `Prioritize these chapters: ${chapters.join(', ')}.`
            : 'Cover a balanced mix of high-yield syllabus chapters.',
          topicFocus ? `Specific topic / weak-concept focus: ${topicFocus}.` : '',
          textbookContext
            ? `Reference saved study notes context:\n${textbookContext}`
            : '',
          avoidList.length > 0
            ? `Do NOT repeat or paraphrase any of these question stems:\n- ${avoidList.join('\n- ')}`
            : '',
          `Batch #${batchIdx + 1}: Mix ONLY allowed formats (${selectedTypes.join(', ')}). Return valid JSON object { "questions": [...] }.`,
        ].filter(Boolean);

        const interaction = await callGeminiWithRetry(ai, {
          input: promptParts.join('\n\n'),
          systemInstruction,
          thinkingLevel: 'minimal',
          responseFormat: {
            type: 'text',
            mime_type: 'application/json',
          },
        });

        const rawJson = (interaction.output_text ?? '').trim();
        const parsed = parseJsonObjectSafely(rawJson);
        if (!parsed || !Array.isArray(parsed.questions)) {
          console.warn('[TestSeries JSON parse miss]', {
            examId,
            batchIdx,
            rawLen: rawJson.length,
            preview: rawJson.slice(0, 220),
          });
          return [];
        }
        return parsed.questions;
      };

      // Run batches sequentially so we never trigger concurrent burst 503 throttling on Gemini
      const rawCollected: unknown[] = [];
      const collectedStems: string[] = [];
      for (let i = 0; i < batches.length; i += 1) {
        const b = batches[i];
        const list = await generateBatch(b.subjects, b.count, i, collectedStems);
        for (const item of list) {
          rawCollected.push(item);
          if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).questionText === 'string') {
            collectedStems.push(String((item as Record<string, unknown>).questionText));
          }
        }
      }

      const questions: ExamQuestion[] = normalizeGeneratedQuestions(rawCollected, {
        examId,
        allowedSubjects: selectedSubjects,
        allowedQuestionTypes: selectedTypes,
        positiveMarksDefault,
        negativeMarksMcq,
        negativeMarksNumerical,
        defaultDifficulty: difficulty,
        existingStems,
      }).slice(0, questionCount);

      // Renumber sequentially 1..N
      const numberedQuestions = questions.map((q, idx) => ({
        ...q,
        questionNumber: idx + 1,
      }));

      if (numberedQuestions.length === 0) {
        res.status(502).json({
          error:
            'Unable to validate generated test questions. Please try again or adjust the chapter selection.',
        });
        return;
      }

      res.json({
        questions: numberedQuestions,
        model: MODEL_NAME,
      });
    } catch (err) {
      const mapped = mapGeminiErrorResponse(err);
      res.status(mapped.httpStatus).json({ error: mapped.userMessage });
    }
  });

  app.post('/api/flashcards/generate', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        exam?: string;
        subject?: string;
        chapter?: string;
        sourceType?: 'ai_chapter' | 'ai_notes';
        notesText?: string;
        cardCount?: number;
        deckId?: string;
      };

      const validExams: FlashcardExamCategory[] = [
        'JEE Main',
        'JEE Advanced',
        'NEET UG',
      ];
      const exam: FlashcardExamCategory = validExams.includes(
        body.exam as FlashcardExamCategory
      )
        ? (body.exam as FlashcardExamCategory)
        : 'JEE Main';

      const validSubjects: FlashcardSubject[] = [
        'Physics',
        'Chemistry',
        'Mathematics',
        'Biology',
      ];
      const subject: FlashcardSubject = validSubjects.includes(
        body.subject as FlashcardSubject
      )
        ? (body.subject as FlashcardSubject)
        : 'Physics';

      const sourceType =
        body.sourceType === 'ai_notes' ? 'ai_notes' : 'ai_chapter';
      const chapter =
        typeof body.chapter === 'string' && body.chapter.trim()
          ? body.chapter.trim().slice(0, 140)
          : '';
      const notesText =
        typeof body.notesText === 'string' ? body.notesText.trim().slice(0, 8000) : '';

      if (sourceType === 'ai_chapter' && !chapter) {
        res.status(400).json({ error: 'Please select or enter a chapter name.' });
        return;
      }
      if (sourceType === 'ai_notes' && notesText.length < 20) {
        res.status(400).json({
          error:
            'Please paste at least a short paragraph of study notes (20+ characters) to generate flashcards.',
        });
        return;
      }

      const rawCount =
        typeof body.cardCount === 'number' && Number.isFinite(body.cardCount)
          ? Math.round(body.cardCount)
          : 8;
      const cardCount = Math.max(4, Math.min(15, rawCount));

      const ai = getAiClient(55000);
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please check Settings > Secrets.',
        });
        return;
      }

      const systemInstruction = [
        'You are an expert competitive exam mentor for JEE Main, JEE Advanced, and NEET-UG.',
        'Create high-yield, crisp, scientifically accurate active-recall flashcards.',
        'OUTPUT FORMAT — RETURN ONLY VALID JSON:',
        'Return a JSON object: { "cards": [ { "front": "...", "back": "...", "cardType": "Concept" | "Formula" | "Reaction" | "Fact" | "Problem" } ] }',
        'CARD DESIGN RULES:',
        '- "front": Clear question, high-yield concept prompt, reaction condition, or formula recall cue (1–2 crisp lines).',
        '- "back": Concise, accurate explanation, formula with variable meanings, or step-by-step memory anchor (1–3 crisp sentences).',
        '- Use $...$ for inline LaTeX math and $$...$$ for key equations. Escape backslashes properly inside JSON strings as \\\\ (e.g. "$\\\\Delta G = \\\\Delta H - T\\\\Delta S$").',
        '- Tailor depth to the exam: JEE Main (speed + standard formulas/concepts), JEE Advanced (multi-concept edge cases & derivations), NEET UG (NCERT lines, exceptions, mechanisms & biological accuracy).',
      ].join('\n');

      const prompt =
        sourceType === 'ai_notes'
          ? [
              `Generate exactly ${cardCount} high-yield ${exam} (${subject}) flashcards strictly distilled from the student notes below.`,
              chapter ? `Chapter / Topic context: ${chapter}` : '',
              `STUDENT NOTES:\n${notesText}`,
              'Return valid JSON object { "cards": [...] }.',
            ]
              .filter(Boolean)
              .join('\n\n')
          : [
              `Generate exactly ${cardCount} high-yield active-recall flashcards for ${exam}.`,
              `Subject: ${subject}`,
              `Chapter: ${chapter}`,
              'Cover a balanced mix of core concepts, essential formulas/equations, common exam traps/exceptions, and quick problem cues.',
              'Return valid JSON object { "cards": [...] }.',
            ].join('\n\n');

      const interaction = await callGeminiWithRetry(ai, {
        input: prompt,
        systemInstruction,
        thinkingLevel: 'minimal',
        responseFormat: {
          type: 'text',
          mime_type: 'application/json',
        },
      });

      const rawJson = (interaction.output_text ?? '').trim();
      const parsed = parseJsonObjectSafely(rawJson);
      const rawArray =
        parsed && Array.isArray(parsed.cards)
          ? parsed.cards
          : parsed && Array.isArray(parsed.flashcards)
          ? parsed.flashcards
          : parsed && Array.isArray(parsed.questions)
          ? parsed.questions
          : [];

      const deckId =
        typeof body.deckId === 'string' && body.deckId.trim()
          ? body.deckId.trim()
          : createUniqueId();

      const cards = normalizeGeneratedFlashcards(rawArray, deckId).slice(0, cardCount);
      if (cards.length === 0) {
        res.status(502).json({
          error:
            'Gemini returned an empty or unreadable flashcard set. Please try generating again.',
        });
        return;
      }

      res.json({
        deckId,
        cards,
        model: MODEL_NAME,
      });
    } catch (err) {
      const mapped = mapGeminiErrorResponse(err);
      res.status(mapped.httpStatus).json({ error: mapped.userMessage });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudySprint server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudySprint server:', err);
  process.exit(1);
});
