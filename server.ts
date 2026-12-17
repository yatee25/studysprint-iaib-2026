import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ExtractedKnowledgeProfile,
  ExtractedKnowledgeTopic,
  FlashcardDifficulty,
  FlashcardDifficultySetting,
} from './src/types/study.ts';
import {
  auditFlashcardDeck,
  cleanTranscriptForKnowledge,
  detectSubjectDomain,
  getDifficultyRubric,
  getSubjectPedagogyInstructions,
} from './src/utils/flashcardQuality.ts';
import type { FlashcardCandidate } from './src/utils/flashcardQuality.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';
const MAX_SINGLE_PASS_CHARS = 85000;
const CHUNK_SIZE_CHARS = 65000;

interface ApiErrorShape {
  status: number;
  code: string;
  message: string;
}

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown): ApiErrorShape {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'The AI service is temporarily busy or rate-limited. Please wait a moment and try again.',
    };
  }
  if (lower.includes('403') || lower.includes('permission') || lower.includes('api key')) {
    return {
      status: 403,
      code: 'API_FORBIDDEN',
      message: 'The configured Gemini API key was rejected or lacks permission for this model.',
    };
  }
  if (lower.includes('400') || lower.includes('invalid')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: 'The AI request could not be processed. Try narrowing the selected pages or chapters.',
    };
  }
  return {
    status: 500,
    code: 'AI_ERROR',
    message: 'AI processing failed unexpectedly. Please try again in a moment.',
  };
}

async function withTransientRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('temporarily');
      if (!isTransient || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1200 * attempt));
    }
  }
  throw lastError;
}

function splitIntoChunks(text: string, maxChunkSize = CHUNK_SIZE_CHARS): string[] {
  if (text.length <= maxChunkSize) return [text];
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    let end = Math.min(text.length, cursor + maxChunkSize);
    if (end < text.length) {
      const breakAt = text.lastIndexOf('\n\n', end);
      if (breakAt > cursor + maxChunkSize * 0.5) {
        end = breakAt;
      }
    }
    chunks.push(text.slice(cursor, end).trim());
    cursor = end;
  }
  return chunks.filter(Boolean);
}

const SUMMARY_MODE_PROMPTS: Record<string, { label: string; instructions: string }> = {
  quick: {
    label: 'Quick Summary',
    instructions:
      'Produce a concise Quick Summary with three clear markdown sections: ## Overview (2-4 sentences), ## Main Argument & Focus, and ## Essential Key Points (4-6 bullets). Keep it crisp and faithful to the source.',
  },
  detailed: {
    label: 'Detailed Summary',
    instructions:
      'Produce a thorough Detailed Summary organized section-by-section using ## headings. Include exact definitions, core concepts, mechanisms, and concrete examples directly present in the source. Cite page, slide, or chapter markers wherever they appear in the source.',
  },
  exam_notes: {
    label: 'Exam Revision Notes',
    instructions:
      'Produce structured, high-yield Exam Revision Notes with these markdown headings: ## Core Concepts & Terminology, ## Key Facts, Formulas & Principles, ## Crucial Distinctions & Comparisons, and ## High-Probability Exam Points. Use concise bullets and bold key terms.',
  },
  takeaways: {
    label: 'Key Takeaways',
    instructions:
      'Produce a clear numbered list (1., 2., 3., ...) of the 8-12 most important Key Takeaways from the source material. Each takeaway should state the core insight clearly and include the source page/chapter/section marker when available.',
  },
  chapter_summary: {
    label: 'Chapter-by-Chapter Summary',
    instructions:
      'Summarise each chapter, section, or slide group separately under its own ## heading matching the source structure. For each section give the central idea, key terms, and important details without skipping any section provided.',
  },
};

const STRICT_GROUNDING_SYSTEM = `You are StudySprint's academic summarisation engine.
STRICT GROUNDING RULES:
1. Base your entire response strictly on the source material supplied by the student.
2. NEVER invent facts, statistics, quotes, formulas, page numbers, or chapter titles that are not present in the source text.
3. Preserve real page markers (e.g., [Page 3]), slide markers (e.g., [Slide 4]), and chapter headings accurately when referencing them.
4. Do not pretend the source covers topics that are absent. If the source text is partial or brief, reflect only what is actually there.
5. Output clean, well-structured Markdown (headings ##, bullet lists -, numbered lists 1., bold **term**). Write mathematical formulas in clean readable Unicode/plain-text notation inside backticks (e.g., \`v = u + at\`, \`s = ut + ½at²\`) instead of raw LaTeX commands. Do not output raw HTML tags.`;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  // --------------------------------------------------------------------------
  // GET /api/health — Render / load balancer health check
  // --------------------------------------------------------------------------
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      status: 'ok',
      service: 'studysprint',
    });
  });

  // --------------------------------------------------------------------------
  // GET /api/ai/status
  // --------------------------------------------------------------------------
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    res.json({
      configured: Boolean(getConfiguredApiKey()),
      model: GEMINI_MODEL,
    });
  });

  // --------------------------------------------------------------------------
  // POST /api/ai/summarize
  // --------------------------------------------------------------------------
  app.post('/api/ai/summarize', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error:
          'Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in the Secrets panel to run AI summarisation.',
      });
      return;
    }

    const { title, mode, sourceText, scopeLabel } = req.body ?? {};
    if (typeof sourceText !== 'string' || sourceText.trim().length < 20) {
      res.status(400).json({
        code: 'INSUFFICIENT_SOURCE',
        error:
          'Source content is too short or empty. Upload a readable study document before summarising.',
      });
      return;
    }

    const modeSpec = SUMMARY_MODE_PROMPTS[String(mode)];
    if (!modeSpec) {
      res.status(400).json({
        code: 'INVALID_MODE',
        error: 'Unsupported summary mode requested.',
      });
      return;
    }

    const safeTitle = typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : 'Study Material';
    const safeScope = typeof scopeLabel === 'string' && scopeLabel.trim() ? scopeLabel.trim().slice(0, 140) : 'Full material';
    const safeKind = 'Uploaded Study Document';

    try {
      const cleanedSource = sourceText.trim();
      if (cleanedSource.length <= MAX_SINGLE_PASS_CHARS) {
        const response = await withTransientRetry(() =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: `Material Title: ${safeTitle}\nSource Type: ${safeKind}\nSelected Scope: ${safeScope}\nRequested Output: ${modeSpec.label}\n\nTask Instructions:\n${modeSpec.instructions}\n\n--- BEGIN SOURCE MATERIAL ---\n${cleanedSource}\n--- END SOURCE MATERIAL ---`,
            config: {
              systemInstruction: STRICT_GROUNDING_SYSTEM,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );

        const text = response.text?.trim();
        if (!text) {
          res.status(502).json({
            code: 'EMPTY_RESPONSE',
            error: 'Gemini returned an empty summary. Please try again.',
          });
          return;
        }

        res.json({
          content: text,
          model: GEMINI_MODEL,
          chunked: false,
          chunkCount: 1,
        });
        return;
      }

      // Large document / book map-reduce synthesis so no pages or chapters are dropped
      const chunks = splitIntoChunks(cleanedSource, CHUNK_SIZE_CHARS).slice(0, 12);
      const partialSummaries: string[] = [];

      for (let i = 0; i < chunks.length; i += 1) {
        const partNum = i + 1;
        const partResponse = await withTransientRetry(() =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: `Material Title: ${safeTitle} (Part ${partNum} of ${chunks.length})\nSource Type: ${safeKind}\nRequested Final Format: ${modeSpec.label}\n\nExtract all key ideas, definitions, chapters, examples, and exact page/slide/chapter markers from this part without omitting important concepts.\n\n--- BEGIN PART ${partNum} ---\n${chunks[i]}\n--- END PART ${partNum} ---`,
            config: {
              systemInstruction: STRICT_GROUNDING_SYSTEM,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );
        const partText = partResponse.text?.trim();
        if (partText) {
          partialSummaries.push(`### Extracted Notes — Part ${partNum} of ${chunks.length}\n${partText}`);
        }
      }

      const finalResponse = await withTransientRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: `Material Title: ${safeTitle}\nSource Type: ${safeKind}\nSelected Scope: ${safeScope} (${chunks.length} sequential parts processed without omission)\nRequested Output: ${modeSpec.label}\n\nSynthesise all part notes below into one cohesive final response following these instructions:\n${modeSpec.instructions}\n\n--- BEGIN PART NOTES ---\n${partialSummaries.join('\n\n')}\n--- END PART NOTES ---`,
          config: {
            systemInstruction: STRICT_GROUNDING_SYSTEM,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const finalText = finalResponse.text?.trim();
      if (!finalText) {
        res.status(502).json({
          code: 'EMPTY_RESPONSE',
          error: 'Gemini returned an empty combined summary. Please try again.',
        });
        return;
      }

      res.json({
        content: finalText,
        model: GEMINI_MODEL,
        chunked: true,
        chunkCount: chunks.length,
      });
    } catch (err) {
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // --------------------------------------------------------------------------
  // Helper: Stage 1 — Deep Educational Knowledge Extraction
  // --------------------------------------------------------------------------
  async function extractEducationalKnowledge(
    ai: GoogleGenAI,
    params: {
      title: string;
      subjectHint: string;
      cleanedSource: string;
    }
  ): Promise<ExtractedKnowledgeProfile> {
    const sourceSnippet = params.cleanedSource.slice(0, MAX_SINGLE_PASS_CHARS);

    const response = await withTransientRetry(() =>
      ai.models.generateContent({
        model: GEMINI_FAST_MODEL,
        contents: `Analyse this study document to understand the actual academic knowledge taught BEFORE creating any flashcards.

Material Title: ${params.title}
User Subject Tag: ${params.subjectHint || 'Not specified'}

EXTRACTION INSTRUCTIONS:
1. Identify the true academic subject (e.g., Physics, Chemistry, Mathematics, Computer Science, Biology, History, Economics, etc.).
2. Strip away and ignore ALL boilerplate headers, disclaimers, filler chatter, and off-topic remarks.
3. Organise the real teachable knowledge into 1 to 6 meaningful thematic topics (NEVER organise by arbitrary page numbers or order like "First 2 pages").
4. For each topic, extract only real facts present in the source:
   - summary: 1-2 sentence synthesis of the core idea taught
   - keyConcepts: important conceptual ideas & relationships
   - definitions: exact terms and their meanings from the source
   - formulasAndFacts: equations, laws, units, variables, or key facts (use clean Unicode notation like v = u + at, ½at², not raw LaTeX)
   - processes: step-by-step mechanisms, pathways, or algorithms
   - comparisons: explicit contrasts or differences between concepts
   - examples: concrete worked examples or real-world illustrations from the source
5. Assess educationalDensity ("rich", "moderate", or "sparse") and set maxRecommendedCards honestly to the number of genuinely distinct, high-value flashcards this source can support (1 to 16). If the source only teaches 2-3 concepts, set maxRecommendedCards to 2 or 3 — NEVER inflate it.
6. NEVER invent information that is absent from the source.

--- BEGIN CLEANED SOURCE ---
${sourceSnippet}
--- END CLEANED SOURCE ---`,
        config: {
          systemInstruction: STRICT_GROUNDING_SYSTEM,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedSubject: { type: Type.STRING },
              educationalDensity: { type: Type.STRING },
              maxRecommendedCards: { type: Type.INTEGER },
              topics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    keyConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                    definitions: { type: Type.ARRAY, items: { type: Type.STRING } },
                    formulasAndFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
                    processes: { type: Type.ARRAY, items: { type: Type.STRING } },
                    comparisons: { type: Type.ARRAY, items: { type: Type.STRING } },
                    examples: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: [
                    'name',
                    'summary',
                    'keyConcepts',
                    'definitions',
                    'formulasAndFacts',
                    'processes',
                    'comparisons',
                    'examples',
                  ],
                },
              },
            },
            required: ['detectedSubject', 'educationalDensity', 'maxRecommendedCards', 'topics'],
          },
        },
      })
    );

    const parsed = JSON.parse(response.text?.trim() ?? '{}') as {
      detectedSubject?: string;
      educationalDensity?: string;
      maxRecommendedCards?: number;
      topics?: Array<Partial<ExtractedKnowledgeTopic>>;
    };

    const toStringList = (arr: unknown): string[] =>
      Array.isArray(arr)
        ? arr
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .map((v) => v.trim())
        : [];

    const rawTopics = Array.isArray(parsed.topics) ? parsed.topics : [];
    const topics: ExtractedKnowledgeTopic[] = rawTopics
      .filter((t) => t && typeof t.name === 'string' && t.name.trim().length > 0)
      .slice(0, 8)
      .map((t, idx) => ({
        id: `topic-${idx + 1}`,
        name: String(t.name).trim(),
        summary: typeof t.summary === 'string' ? t.summary.trim() : '',
        keyConcepts: toStringList(t.keyConcepts),
        definitions: toStringList(t.definitions),
        formulasAndFacts: toStringList(t.formulasAndFacts),
        processes: toStringList(t.processes),
        comparisons: toStringList(t.comparisons),
        examples: toStringList(t.examples),
      }));

    const detectedSubject =
      typeof parsed.detectedSubject === 'string' && parsed.detectedSubject.trim()
        ? parsed.detectedSubject.trim()
        : params.subjectHint || 'General Study';

    const topicsText = topics
      .map((t) => `${t.name} ${t.summary} ${t.keyConcepts.join(' ')}`)
      .join(' ');
    const subjectDomain = detectSubjectDomain(
      `${detectedSubject} ${params.subjectHint}`,
      topicsText,
      sourceSnippet
    );

    const densityRaw = String(parsed.educationalDensity ?? 'moderate').toLowerCase();
    const educationalDensity: 'rich' | 'moderate' | 'sparse' =
      densityRaw === 'rich' || densityRaw === 'sparse' ? densityRaw : 'moderate';

    const maxRecommendedCards = Math.min(
      16,
      Math.max(1, Number.isFinite(Number(parsed.maxRecommendedCards)) ? Number(parsed.maxRecommendedCards) : 8)
    );

    return {
      detectedSubject,
      subjectDomain,
      topics,
      educationalDensity,
      maxRecommendedCards,
      extractedAt: new Date().toISOString(),
    };
  }

  function formatKnowledgeTopicsForPrompt(topics: ExtractedKnowledgeTopic[]): string {
    return topics
      .map((t, idx) => {
        const lines: string[] = [`### Topic ${idx + 1}: ${t.name}`];
        if (t.summary) lines.push(`Summary: ${t.summary}`);
        if (t.keyConcepts.length) lines.push(`Key Concepts: ${t.keyConcepts.join(' | ')}`);
        if (t.definitions.length) lines.push(`Definitions: ${t.definitions.join(' | ')}`);
        if (t.formulasAndFacts.length) lines.push(`Formulas & Facts: ${t.formulasAndFacts.join(' | ')}`);
        if (t.processes.length) lines.push(`Processes & Sequences: ${t.processes.join(' | ')}`);
        if (t.comparisons.length) lines.push(`Comparisons: ${t.comparisons.join(' | ')}`);
        if (t.examples.length) lines.push(`Examples: ${t.examples.join(' | ')}`);
        return lines.join('\n');
      })
      .join('\n\n');
  }

  async function generateFlashcardBatch(
    ai: GoogleGenAI,
    params: {
      title: string;
      detectedSubject: string;
      pedagogyGuidance: string;
      difficultyRubric: string;
      knowledgeText: string;
      cleanedSource: string;
      count: number;
      avoidQuestions: string[];
      rejectionFeedback?: string;
    }
  ): Promise<FlashcardCandidate[]> {
    const avoidBlock =
      params.avoidQuestions.length > 0
        ? `\nEXISTING / DO-NOT-REPEAT QUESTIONS (every new card MUST test a genuinely different concept):\n${params.avoidQuestions
            .slice(0, 24)
            .map((q, i) => `${i + 1}. ${q}`)
            .join('\n')}\n`
        : '';

    const feedbackBlock = params.rejectionFeedback
      ? `\nQUALITY AUDIT CORRECTIONS FROM PREVIOUS PASS (FIX THESE ISSUES STRICTLY):\n${params.rejectionFeedback}\n`
      : '';

    const response = await withTransientRetry(() =>
      ai.models.generateContent({
        model: GEMINI_FAST_MODEL,
        contents: `Create up to ${params.count} exceptional, knowledge-based educational flashcards for a student revising "${params.title}" (${params.detectedSubject}).

${params.pedagogyGuidance}

${params.difficultyRubric}

FLASHCARD CATEGORIES (generate a balanced selection using ONLY categories actually supported by the extracted knowledge):
- "definition": What a term or concept means.
- "conceptual": Why something happens, how a mechanism works, or how two concepts relate.
- "application": Apply a principle to a new situation, predict what happens when a variable changes, or solve a brief problem.
- "comparison": How two concepts, processes, or principles differ.
- "formula_fact": State an important equation, identify variables/units, or recall an essential fact.
- "process_sequence": Describe the steps of a process or what occurs before/after a stage.

GOOD EDUCATIONAL FLASHCARD EXAMPLES (emulate this depth and standalone clarity):
- Q: "What is Newton's second law of motion?" -> A: "The resultant force equals the rate of change of momentum (F = ma for constant mass)."
- Q: "What is the function of a catalyst?" -> A: "It increases reaction rate by providing an alternative pathway with lower activation energy."
- Q: "Why does increasing temperature increase reaction rate?" -> A: "Particles have greater kinetic energy, so more collisions exceed the activation energy."

STRICTLY FORBIDDEN (ANY card violating these will be automatically rejected):
- NEVER ask vague sequence or meta-questions (e.g., "What topic appears next?", "What is discussed in the first section?").
- NEVER reference "the speaker", "the presenter", "what appears next", or "towards the end".
- NEVER ask multiple unrelated questions on one card.
- Every question MUST make complete sense on its own as a standalone exam revision flashcard without re-reading the source file.
- Every answer MUST be accurate, concise yet complete, and strictly supported by the source knowledge below (never invent outside facts).
- If the material genuinely supports fewer than ${params.count} distinct educational cards, return fewer cards instead of writing filler.
- For "topic", use the exact Topic Name from the extracted knowledge.
- For "reference", put the Topic Name or real page/section marker.
${avoidBlock}${feedbackBlock}
--- BEGIN EXTRACTED EDUCATIONAL KNOWLEDGE ---
${params.knowledgeText}
--- END EXTRACTED EDUCATIONAL KNOWLEDGE ---

--- BEGIN CLEANED SOURCE EXCERPT FOR FACT VERIFICATION ---
${params.cleanedSource.slice(0, 45000)}
--- END CLEANED SOURCE EXCERPT ---`,
        config: {
          systemInstruction: STRICT_GROUNDING_SYSTEM,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                answer: { type: Type.STRING },
                topic: { type: Type.STRING },
                concept: { type: Type.STRING },
                category: { type: Type.STRING },
                difficulty: { type: Type.STRING },
                reference: { type: Type.STRING },
              },
              required: ['question', 'answer', 'topic', 'concept', 'category', 'difficulty', 'reference'],
            },
          },
        },
      })
    );

    const rawJson = response.text?.trim() ?? '[]';
    const parsed = JSON.parse(rawJson);
    return Array.isArray(parsed) ? (parsed as FlashcardCandidate[]) : [];
  }

  // --------------------------------------------------------------------------
  // POST /api/ai/flashcards/analyze — Stage 1 Knowledge & Topic Extraction
  // --------------------------------------------------------------------------
  app.post('/api/ai/flashcards/analyze', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error:
          'Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in the Secrets panel to analyse study topics.',
      });
      return;
    }

    const { title, subjectHint, sourceText } = req.body ?? {};
    if (typeof sourceText !== 'string' || sourceText.trim().length < 20) {
      res.status(400).json({
        code: 'INSUFFICIENT_SOURCE',
        error: 'Provide readable study material text before analysing topics.',
      });
      return;
    }

    const cleanedSource = cleanTranscriptForKnowledge(sourceText);
    if (cleanedSource.length < 20) {
      res.status(400).json({
        code: 'INSUFFICIENT_EDUCATIONAL_CONTENT',
        error: 'No substantive educational content remained in the provided text.',
      });
      return;
    }

    const safeTitle =
      typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : 'Study Material';
    const safeSubject = typeof subjectHint === 'string' ? subjectHint.trim().slice(0, 100) : '';

    try {
      const knowledgeProfile = await extractEducationalKnowledge(ai, {
        title: safeTitle,
        subjectHint: safeSubject,
        cleanedSource,
      });
      res.json({ knowledgeProfile, model: GEMINI_MODEL });
    } catch (err) {
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // --------------------------------------------------------------------------
  // POST /api/ai/flashcards — 3-Stage Knowledge-First, Audited Flashcard Pipeline
  // --------------------------------------------------------------------------
  app.post('/api/ai/flashcards', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error:
          'Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in the Secrets panel to generate flashcards.',
      });
      return;
    }

    const {
      title,
      subjectHint,
      sourceText,
      count,
      difficulty,
      selectedTopicId,
      knowledgeProfile: providedProfile,
      existingQuestions,
    } = req.body ?? {};

    if (typeof sourceText !== 'string' || sourceText.trim().length < 20) {
      res.status(400).json({
        code: 'INSUFFICIENT_SOURCE',
        error: 'Provide readable study material text before generating flashcards.',
      });
      return;
    }

    const cleanedSource = cleanTranscriptForKnowledge(sourceText);
    if (cleanedSource.length < 20) {
      res.status(400).json({
        code: 'INSUFFICIENT_EDUCATIONAL_CONTENT',
        error: 'The provided material does not contain enough educational content to build meaningful flashcards.',
      });
      return;
    }

    const requestedCount = Math.min(16, Math.max(2, Number(count) || 8));
    const safeTitle =
      typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : 'Study Material';
    const safeSubject = typeof subjectHint === 'string' ? subjectHint.trim().slice(0, 100) : '';
    const diffRaw = String(difficulty ?? 'mixed').toLowerCase();
    const difficultySetting: FlashcardDifficultySetting =
      diffRaw === 'basic' || diffRaw === 'intermediate' || diffRaw === 'advanced'
        ? diffRaw
        : 'mixed';
    const defaultDifficulty: FlashcardDifficulty =
      difficultySetting === 'mixed' ? 'intermediate' : difficultySetting;
    const avoidList: string[] = Array.isArray(existingQuestions)
      ? existingQuestions.filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
      : [];

    try {
      // STAGE 1: Understand the material & extract structured educational knowledge
      let knowledgeProfile: ExtractedKnowledgeProfile;
      if (
        providedProfile &&
        typeof providedProfile === 'object' &&
        Array.isArray(providedProfile.topics) &&
        providedProfile.topics.length > 0
      ) {
        knowledgeProfile = providedProfile as ExtractedKnowledgeProfile;
      } else {
        knowledgeProfile = await extractEducationalKnowledge(ai, {
          title: safeTitle,
          subjectHint: safeSubject,
          cleanedSource,
        });
      }

      if (knowledgeProfile.topics.length === 0) {
        res.json({
          flashcards: [],
          knowledgeProfile,
          qualityReport: {
            requestedCount,
            targetCount: 0,
            generatedCount: 0,
            rejectedCount: 0,
            regeneratedCount: 0,
            detectedSubject: knowledgeProfile.detectedSubject,
            subjectDomain: knowledgeProfile.subjectDomain,
            fewerThanRequestedReason:
              'Not enough substantive educational concepts were found in this material to generate quality flashcards.',
          },
          model: GEMINI_MODEL,
        });
        return;
      }

      const activeTopics =
        typeof selectedTopicId === 'string' && selectedTopicId && selectedTopicId !== 'all'
          ? knowledgeProfile.topics.filter((t) => t.id === selectedTopicId)
          : knowledgeProfile.topics;
      const topicsToUse = activeTopics.length > 0 ? activeTopics : knowledgeProfile.topics;

      const honestCap =
        selectedTopicId && selectedTopicId !== 'all'
          ? Math.max(2, Math.min(requestedCount, Math.ceil(knowledgeProfile.maxRecommendedCards * 0.75)))
          : Math.min(requestedCount, knowledgeProfile.maxRecommendedCards);
      const targetCount = Math.max(1, honestCap);

      const pedagogyGuidance = getSubjectPedagogyInstructions(
        knowledgeProfile.subjectDomain,
        knowledgeProfile.detectedSubject
      );
      const difficultyRubric = getDifficultyRubric(difficultySetting);
      const knowledgeText = formatKnowledgeTopicsForPrompt(topicsToUse);

      // STAGE 2: Generate knowledge-based flashcards from structured topics
      const initialCandidates = await generateFlashcardBatch(ai, {
        title: safeTitle,
        detectedSubject: knowledgeProfile.detectedSubject,
        pedagogyGuidance,
        difficultyRubric,
        knowledgeText,
        cleanedSource,
        count: targetCount,
        avoidQuestions: avoidList,
      });

      // STAGE 3: Deterministic 7-Point Quality Control Audit + Targeted Regeneration
      const firstAudit = auditFlashcardDeck(initialCandidates, avoidList, defaultDifficulty);
      const finalCards = [...firstAudit.accepted];
      let rejectedCount = firstAudit.rejected.length;
      let regeneratedCount = 0;

      const deficit = targetCount - finalCards.length;
      if (deficit > 0 && firstAudit.rejected.length > 0) {
        const feedbackLines = firstAudit.rejected
          .slice(0, 6)
          .map(
            (r, idx) =>
              `${idx + 1}. Rejected question "${String(r.candidate.question ?? '').slice(0, 120)}" — Reason: ${r.reasons.join(' ')}`
          )
          .join('\n');

        const retryCandidates = await generateFlashcardBatch(ai, {
          title: safeTitle,
          detectedSubject: knowledgeProfile.detectedSubject,
          pedagogyGuidance,
          difficultyRubric,
          knowledgeText,
          cleanedSource,
          count: deficit,
          avoidQuestions: [...avoidList, ...finalCards.map((c) => c.question)],
          rejectionFeedback: feedbackLines,
        });

        const secondAudit = auditFlashcardDeck(
          retryCandidates,
          [...avoidList, ...finalCards.map((c) => c.question)],
          defaultDifficulty
        );
        rejectedCount += secondAudit.rejected.length;
        regeneratedCount = secondAudit.accepted.length;
        finalCards.push(...secondAudit.accepted.slice(0, deficit));
      }

      const trimmedFinal = finalCards.slice(0, requestedCount);
      const fewerThanRequestedReason =
        trimmedFinal.length < requestedCount
          ? `Generated ${trimmedFinal.length} high-quality knowledge flashcard${trimmedFinal.length === 1 ? '' : 's'} (requested ${requestedCount}) because the source only supports ${trimmedFinal.length} distinct verifiable concepts without padding.`
          : null;

      res.json({
        flashcards: trimmedFinal,
        knowledgeProfile,
        qualityReport: {
          requestedCount,
          targetCount,
          generatedCount: trimmedFinal.length,
          rejectedCount,
          regeneratedCount,
          detectedSubject: knowledgeProfile.detectedSubject,
          subjectDomain: knowledgeProfile.subjectDomain,
          fewerThanRequestedReason,
        },
        model: GEMINI_MODEL,
      });
    } catch (err) {
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // --------------------------------------------------------------------------
  // POST /api/ai/flashcards/regenerate-card — Regenerate One Card Cleanly
  // --------------------------------------------------------------------------
  app.post('/api/ai/flashcards/regenerate-card', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error:
          'Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in the Secrets panel to regenerate flashcards.',
      });
      return;
    }

    const {
      title,
      subjectHint,
      sourceText,
      difficulty,
      selectedTopicId,
      knowledgeProfile: providedProfile,
      currentQuestion,
      avoidQuestions,
    } = req.body ?? {};

    if (typeof sourceText !== 'string' || sourceText.trim().length < 20) {
      res.status(400).json({
        code: 'INSUFFICIENT_SOURCE',
        error: 'Readable source text is required to regenerate a flashcard.',
      });
      return;
    }

    const cleanedSource = cleanTranscriptForKnowledge(sourceText);
    const safeTitle =
      typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : 'Study Material';
    const safeSubject = typeof subjectHint === 'string' ? subjectHint.trim().slice(0, 100) : '';
    const diffRaw = String(difficulty ?? 'mixed').toLowerCase();
    const difficultySetting: FlashcardDifficultySetting =
      diffRaw === 'basic' || diffRaw === 'intermediate' || diffRaw === 'advanced'
        ? diffRaw
        : 'mixed';
    const defaultDifficulty: FlashcardDifficulty =
      difficultySetting === 'mixed' ? 'intermediate' : difficultySetting;

    const avoidList: string[] = [
      ...(typeof currentQuestion === 'string' && currentQuestion.trim() ? [currentQuestion.trim()] : []),
      ...(Array.isArray(avoidQuestions)
        ? avoidQuestions.filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
        : []),
    ];

    try {
      const knowledgeProfile: ExtractedKnowledgeProfile =
        providedProfile &&
        typeof providedProfile === 'object' &&
        Array.isArray(providedProfile.topics) &&
        providedProfile.topics.length > 0
          ? (providedProfile as ExtractedKnowledgeProfile)
          : await extractEducationalKnowledge(ai, {
              title: safeTitle,
              subjectHint: safeSubject,
              cleanedSource,
            });

      const activeTopics =
        typeof selectedTopicId === 'string' && selectedTopicId && selectedTopicId !== 'all'
          ? knowledgeProfile.topics.filter((t) => t.id === selectedTopicId)
          : knowledgeProfile.topics;
      const topicsToUse = activeTopics.length > 0 ? activeTopics : knowledgeProfile.topics;

      const candidates = await generateFlashcardBatch(ai, {
        title: safeTitle,
        detectedSubject: knowledgeProfile.detectedSubject,
        pedagogyGuidance: getSubjectPedagogyInstructions(
          knowledgeProfile.subjectDomain,
          knowledgeProfile.detectedSubject
        ),
        difficultyRubric: getDifficultyRubric(difficultySetting),
        knowledgeText: formatKnowledgeTopicsForPrompt(topicsToUse),
        cleanedSource,
        count: 3,
        avoidQuestions: avoidList,
        rejectionFeedback: currentQuestion
          ? `Generate a brand-new, distinct knowledge flashcard that tests a different concept or deeper angle than: "${String(currentQuestion).slice(0, 140)}".`
          : undefined,
      });

      const audit = auditFlashcardDeck(candidates, avoidList, defaultDifficulty);
      const replacement = audit.accepted[0];

      if (!replacement) {
        res.status(422).json({
          code: 'NO_UNIQUE_REPLACEMENT',
          error:
            'No additional unique concept could be extracted without duplicating existing cards. Try selecting another topic or editing this card manually.',
        });
        return;
      }

      res.json({
        flashcard: replacement,
        knowledgeProfile,
        model: GEMINI_MODEL,
      });
    } catch (err) {
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // --------------------------------------------------------------------------
  // POST /api/ai/chat
  // --------------------------------------------------------------------------
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error:
          'Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in the Secrets panel to ask AI questions about your materials.',
      });
      return;
    }

    const { title, sourceText, question, history } = req.body ?? {};
    if (typeof sourceText !== 'string' || sourceText.trim().length < 20) {
      res.status(400).json({
        code: 'INSUFFICIENT_SOURCE',
        error: 'This study material does not contain readable source text to answer from.',
      });
      return;
    }
    if (typeof question !== 'string' || question.trim().length < 2) {
      res.status(400).json({
        code: 'EMPTY_QUESTION',
        error: 'Please enter a question about your study material.',
      });
      return;
    }

    const safeTitle = typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : 'Study Material';
    const safeKind = 'Uploaded Study Document';
    const trimmedSource = sourceText.trim().slice(0, MAX_SINGLE_PASS_CHARS);

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter(
            (m): m is { role: string; content: string } =>
              Boolean(m) && typeof m.role === 'string' && typeof m.content === 'string'
          )
          .map((m) => `${m.role === 'user' ? 'Student' : 'Study AI'}: ${m.content.slice(0, 600)}`)
          .join('\n')
      : '';

    try {
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: `Material Title: ${safeTitle}\nSource Type: ${safeKind}\n\n${
            recentHistory ? `Recent Conversation:\n${recentHistory}\n\n` : ''
          }Student Question: ${question.trim()}\n\nINSTRUCTIONS:\n1. Use the source material below as the primary truth.\n2. Put everything directly supported by the source material in "fromSource", citing exact page/chapter/slide markers found in the source.\n3. If the answer is NOT in the provided source material, set "notFoundInSource" to true and explicitly state in "fromSource" that this information is not covered in the uploaded document.\n4. Only put general background analogies, simpler rephrasing, or extra examples in "additionalExplanation" — keep it clearly separate from "fromSource" (or empty string if unnecessary).\n5. List only real references found in the source inside "references" (e.g., "Page 4", "Chapter 2", "Slide 3"). NEVER invent page numbers or quotes.\n\n--- BEGIN SOURCE MATERIAL ---\n${trimmedSource}\n--- END SOURCE MATERIAL ---`,
          config: {
            systemInstruction: STRICT_GROUNDING_SYSTEM,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                fromSource: { type: Type.STRING },
                additionalExplanation: { type: Type.STRING },
                references: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                notFoundInSource: { type: Type.BOOLEAN },
              },
              required: ['fromSource', 'additionalExplanation', 'references', 'notFoundInSource'],
            },
          },
        })
      );

      const parsed = JSON.parse(response.text?.trim() ?? '{}');
      res.json({
        fromSource:
          typeof parsed.fromSource === 'string' && parsed.fromSource.trim()
            ? parsed.fromSource.trim()
            : 'The requested information could not be found in the provided source material.',
        additionalExplanation:
          typeof parsed.additionalExplanation === 'string' ? parsed.additionalExplanation.trim() : '',
        references: Array.isArray(parsed.references)
          ? parsed.references.filter((r: unknown): r is string => typeof r === 'string' && r.trim().length > 0)
          : [],
        notFoundInSource: Boolean(parsed.notFoundInSource),
        model: GEMINI_MODEL,
      });
    } catch (err) {
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // --------------------------------------------------------------------------
  // POST /api/ai/ocr — Optional OCR for scanned PDF pages via Gemini Vision
  // --------------------------------------------------------------------------
  app.post('/api/ai/ocr', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        error:
          'Gemini AI is not configured on the server, so automatic OCR is unavailable. Please upload a PDF with selectable text.',
      });
      return;
    }

    const { pages } = req.body ?? {};
    if (!Array.isArray(pages) || pages.length === 0 || pages.length > 8) {
      res.status(400).json({
        code: 'INVALID_OCR_PAGES',
        error: 'Provide between 1 and 8 rendered PDF pages for OCR.',
      });
      return;
    }

    try {
      const results: Array<{ pageNumber: number; text: string }> = [];
      for (const page of pages) {
        const pageNumber = Number(page?.pageNumber);
        const imageBase64 = typeof page?.imageBase64 === 'string' ? page.imageBase64 : '';
        if (!Number.isInteger(pageNumber) || pageNumber < 1 || !imageBase64 || imageBase64.length > 6_000_000) {
          continue;
        }
        const cleanedBase64 = imageBase64.replace(/^data:image\/(png|jpeg);base64,/, '');
        const response = await withTransientRetry(() =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: [
              {
                inlineData: {
                  mimeType: 'image/png',
                  data: cleanedBase64,
                },
              },
              {
                text: 'Transcribe all readable text from this scanned study document page accurately in reading order. Preserve headings and lists. Do not invent or guess unreadable text — omit unreadable marks instead of fabricating content.',
              },
            ],
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );
        results.push({
          pageNumber,
          text: response.text?.trim() ?? '',
        });
      }

      res.json({ pages: results, model: GEMINI_MODEL });
    } catch (err) {
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // Ensure unknown /api/* routes return JSON 404 instead of falling through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      code: 'NOT_FOUND',
      error: 'API route not found.',
    });
  });

  // --------------------------------------------------------------------------
  // Vite Middleware (Dev) / Static Dist Serving (Prod)
  // --------------------------------------------------------------------------
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && process.env.RENDER === 'true');
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudySprint server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down StudySprint server...`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start StudySprint server:', err);
  process.exit(1);
});
