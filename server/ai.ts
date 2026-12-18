import {GoogleGenAI} from '@google/genai';
import type {AiPredictionInsight} from '../src/types';

function getConfiguredApiKey(): string | null {
  const raw = (process.env.GEMINI_API_KEY || '').trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY' || raw === '123') {
    return null;
  }
  return raw;
}

function createAiClient(): GoogleGenAI {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured in server environment secrets. Add your Gemini API key in Settings > Secrets.',
    );
    (err as Error & {statusCode?: number}).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.toLowerCase().includes('timeout') ||
        msg.toLowerCase().includes('unavailable');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const backoffMs = 500 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }
  throw lastError;
}

export interface StudentAttendanceContext {
  studentName: string;
  targetPct: number;
  totalClasses: number;
  attendedClasses: number;
  absentClasses: number;
  currentPercentage: number;
  safeAbsences: number;
  classesNeeded: number;
  subjects: Array<{
    name: string;
    totalClasses: number;
    attendedClasses: number;
    percentage: number;
    targetPct: number;
    safeAbsences: number;
    classesNeeded: number;
  }>;
}

export async function chatWithAttendAI(params: {
  message: string;
  history: Array<{role: 'user' | 'assistant'; text: string}>;
  context: StudentAttendanceContext;
}): Promise<string> {
  const ai = createAiClient();

  const subjectSummary =
    params.context.subjects.length > 0
      ? params.context.subjects
          .map(
            (s) =>
              `- ${s.name}: ${s.attendedClasses}/${s.totalClasses} (${s.percentage.toFixed(1)}%, target ${s.targetPct}%, ${
                s.classesNeeded > 0
                  ? `needs ${s.classesNeeded} classes`
                  : `safe to miss ${s.safeAbsences}`
              })`,
          )
          .join('\n')
      : 'No subjects recorded yet.';

  const systemInstruction = `You are AttendAI, an encouraging, mathematically precise academic attendance advisor for students.

LIVE STUDENT DATA:
- Student Name: ${params.context.studentName}
- Overall Attendance: ${params.context.attendedClasses}/${params.context.totalClasses} (${params.context.currentPercentage.toFixed(2)}%)
- Absences so far: ${params.context.absentClasses}
- Target Percentage: ${params.context.targetPct}%
- Status Margin: ${
    params.context.classesNeeded > 0
      ? `Needs ${params.context.classesNeeded} consecutive attended classes to reach ${params.context.targetPct}%`
      : `Can safely miss ${params.context.safeAbsences} upcoming classes without dropping below ${params.context.targetPct}%`
  }

SUBJECT BREAKDOWN:
${subjectSummary}

RULES:
1. Always ground every number in the student's live data above—never invent numbers.
2. Explain formulas simply when asked (Percentage = Attended / Total × 100; Classes Needed = ceil((Target × Total - Attended) / (1 - Target))).
3. Warn clearly if missing upcoming classes will push them below 75% (At Risk) or 85% (On Track).
4. Keep responses concise, structured, and directly actionable (use short bullet points where helpful).`;

  const recentTurns = params.history.slice(-8);
  const formattedTranscript =
    recentTurns.length > 0
      ? `Previous conversation:\n${recentTurns
          .map((t) => `${t.role === 'user' ? 'Student' : 'AttendAI'}: ${t.text}`)
          .join('\n')}\n\nStudent: ${params.message}`
      : params.message;

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: formattedTranscript,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    }),
  );

  const reply = interaction.output_text?.trim();
  if (!reply) {
    throw new Error('AttendAI returned an empty response. Please try again.');
  }
  return reply;
}

export async function generatePredictionInsight(params: {
  context: StudentAttendanceContext;
  upcomingClasses: number;
  plannedAttend: number;
  projectedPct: number;
  scopeName: string;
}): Promise<AiPredictionInsight> {
  const ai = createAiClient();

  const prompt = `Analyze this student's upcoming attendance forecast and return structured guidance:
- Student: ${params.context.studentName}
- Scope: ${params.scopeName}
- Current Attendance: ${params.context.attendedClasses}/${params.context.totalClasses} (${params.context.currentPercentage.toFixed(2)}%)
- Target Requirement: ${params.context.targetPct}%
- Upcoming Planned Schedule: ${params.upcomingClasses} upcoming classes, planning to attend ${params.plannedAttend} and miss ${params.upcomingClasses - params.plannedAttend}
- Projected Final Attendance: ${params.projectedPct.toFixed(2)}%
- Status Bands: Green >= 85%, Yellow 75-84%, Red < 75%

Provide:
1. A crisp headline summarizing the forecast.
2. verdict: "safe" if projected >= 85% or comfortably above target, "caution" if 75-84% or close to boundary, "critical" if < 75% or below target.
3. A 2-sentence plain-English analysis referencing their exact numbers.
4. 3 specific, actionable recommendations for the upcoming ${params.upcomingClasses} classes.`;

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      system_instruction:
        'You are AttendAI, a precision attendance forecasting engine. Give practical, encouraging advice grounded strictly in the provided math.',
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: {type: 'string'},
            verdict: {type: 'string', enum: ['safe', 'caution', 'critical']},
            analysis: {type: 'string'},
            recommendations: {
              type: 'array',
              items: {type: 'string'},
            },
          },
          required: ['headline', 'verdict', 'analysis', 'recommendations'],
        },
      },
    }),
  );

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Prediction AI returned an empty response.');
  }
  return JSON.parse(raw) as AiPredictionInsight;
}
