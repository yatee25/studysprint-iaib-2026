import {
  ExtractedKnowledgeProfile,
  FlashcardCategory,
  FlashcardDifficulty,
  FlashcardDifficultySetting,
  LibraryMaterialKind,
  LibrarySummaryMode,
  SubjectDomain,
} from '../types/study';

export class AiApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'API_ERROR') {
    super(message);
    this.name = 'AiApiError';
    this.status = status;
    this.code = code;
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }
  if (!res.ok) {
    throw new AiApiError(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`,
      res.status,
      typeof data.code === 'string' ? data.code : 'REQUEST_FAILED'
    );
  }
  return data as T;
}

export async function fetchAiStatus(): Promise<{ configured: boolean; model: string }> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return { configured: false, model: 'gemini-4-hydrogen' };
    return (await res.json()) as { configured: boolean; model: string };
  } catch {
    return { configured: false, model: 'gemini-4-hydrogen' };
  }
}

export async function requestAiSummary(params: {
  title: string;
  kind: LibraryMaterialKind;
  mode: LibrarySummaryMode;
  sourceText: string;
  scopeLabel: string;
}): Promise<{ content: string; model: string; chunked: boolean; chunkCount: number }> {
  return postJson('/api/ai/summarize', params);
}

export interface GeneratedFlashcardItem {
  question: string;
  answer: string;
  reference: string;
  concept: string;
  topic: string;
  category: FlashcardCategory;
  difficulty: FlashcardDifficulty;
}

export interface FlashcardQualityReport {
  requestedCount: number;
  targetCount: number;
  generatedCount: number;
  rejectedCount: number;
  regeneratedCount: number;
  detectedSubject: string;
  subjectDomain: SubjectDomain;
  fewerThanRequestedReason: string | null;
}

export async function requestFlashcardKnowledgeAnalysis(params: {
  title: string;
  kind: LibraryMaterialKind;
  subjectHint: string;
  sourceText: string;
}): Promise<{
  knowledgeProfile: ExtractedKnowledgeProfile;
  model: string;
}> {
  return postJson('/api/ai/flashcards/analyze', params);
}

export async function requestAiFlashcards(params: {
  title: string;
  kind: LibraryMaterialKind;
  subjectHint?: string;
  sourceText: string;
  scopeLabel: string;
  count?: number;
  difficulty?: FlashcardDifficultySetting;
  selectedTopicId?: string;
  knowledgeProfile?: ExtractedKnowledgeProfile | null;
  existingQuestions?: string[];
}): Promise<{
  flashcards: GeneratedFlashcardItem[];
  knowledgeProfile: ExtractedKnowledgeProfile;
  qualityReport: FlashcardQualityReport;
  model: string;
}> {
  return postJson('/api/ai/flashcards', params);
}

export async function requestRegenerateFlashcard(params: {
  title: string;
  kind: LibraryMaterialKind;
  subjectHint?: string;
  sourceText: string;
  difficulty?: FlashcardDifficultySetting;
  selectedTopicId?: string;
  knowledgeProfile?: ExtractedKnowledgeProfile | null;
  currentQuestion: string;
  avoidQuestions: string[];
}): Promise<{
  flashcard: GeneratedFlashcardItem;
  knowledgeProfile: ExtractedKnowledgeProfile;
  model: string;
}> {
  return postJson('/api/ai/flashcards/regenerate-card', params);
}

export async function requestAiChat(params: {
  title: string;
  kind: LibraryMaterialKind;
  sourceText: string;
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<{
  fromSource: string;
  additionalExplanation: string;
  references: string[];
  notFoundInSource: boolean;
  model: string;
}> {
  return postJson('/api/ai/chat', params);
}

export async function requestAiOcr(
  pages: Array<{ pageNumber: number; imageBase64: string }>
): Promise<{ pages: Array<{ pageNumber: number; text: string }>; model: string }> {
  return postJson('/api/ai/ocr', { pages });
}
