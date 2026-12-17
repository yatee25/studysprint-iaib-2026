import type {
  FlashcardCategory,
  FlashcardDifficulty,
  FlashcardDifficultySetting,
  SubjectDomain,
} from '../types/study';

export interface FlashcardCandidate {
  question: string;
  answer: string;
  concept?: string;
  topic?: string;
  reference?: string;
  category?: string;
  difficulty?: string;
}

export interface ValidatedFlashcardCandidate {
  question: string;
  answer: string;
  concept: string;
  topic: string;
  reference: string;
  category: FlashcardCategory;
  difficulty: FlashcardDifficulty;
}

export interface FlashcardAuditRejection {
  candidate: FlashcardCandidate;
  reasons: string[];
}

export interface FlashcardAuditResult {
  accepted: ValidatedFlashcardCandidate[];
  rejected: FlashcardAuditRejection[];
}

const VALID_CATEGORIES = new Set<FlashcardCategory>([
  'definition',
  'conceptual',
  'application',
  'comparison',
  'formula_fact',
  'process_sequence',
]);

const VALID_DIFFICULTIES = new Set<FlashcardDifficulty>([
  'basic',
  'intermediate',
  'advanced',
]);

// Patterns that indicate YouTube intro/outro/sponsor/chitchat filler rather than teachable knowledge
const FILLER_SENTENCE_PATTERNS: RegExp[] = [
  /\b(?:hey|hi|hello)\s+(?:guys|everyone|everybody|friends|folks|there)\b[^.!?\n]*[.!?\n]?/gi,
  /\bwelcome\s+back\s+to\s+(?:my|our|the)\s+(?:channel|video|series)\b[^.!?\n]*[.!?\n]?/gi,
  /\b(?:don'?t|do\s+not)\s+forget\s+to\s+(?:like|subscribe|comment|share|hit\s+the\s+bell)\b[^.!?\n]*[.!?\n]?/gi,
  /\b(?:smash|hit|click|tap)\s+(?:that|the)\s+(?:like|subscribe|notification|bell)\b[^.!?\n]*[.!?\n]?/gi,
  /\bthis\s+video\s+is\s+(?:sponsored|brought\s+to\s+you)\s+by\b[^.!?\n]*[.!?\n]?/gi,
  /\b(?:check\s+out|click)\s+the\s+link\s+in\s+the\s+description\b[^.!?\n]*[.!?\n]?/gi,
  /\b(?:thanks|thank\s+you)\s+(?:so\s+much\s+)?for\s+watching\b[^.!?\n]*[.!?\n]?/gi,
  /\bsee\s+you\s+(?:all\s+)?in\s+the\s+next\s+(?:video|one|lesson|episode)\b[^.!?\n]*[.!?\n]?/gi,
  /\blet\s+me\s+know\s+in\s+the\s+comments\s+below\b[^.!?\n]*[.!?\n]?/gi,
];

/**
 * Strips raw inline timestamps and common YouTube filler (greetings, ads, subscribe CTAs)
 * so downstream knowledge extraction focuses strictly on educational concepts rather than
 * transcript positions or timestamps.
 */
export function cleanTranscriptForKnowledge(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';

  // Remove bracketed timestamps like [02:50] or [1:04:12] and leading line timestamps like "02:50 - "
  let cleaned = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/g, '')
    .replace(/^\s*\d{1,2}:\d{2}(?::\d{2})?\s*(?:[-–—:]\s*|\s+)/gm, '');

  for (const pattern of FILLER_SENTENCE_PATTERNS) {
    cleaned = cleaned.replace(pattern, ' ');
  }

  return cleaned
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Strict patterns forbidden inside any educational flashcard question
const FORBIDDEN_QUESTION_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  {
    regex: /\b\d{1,2}:\d{2}(?::\d{2})?\b/,
    reason: 'Question references a video timestamp instead of testing subject knowledge.',
  },
  {
    regex: /\b(?:timestamp|time\s*stamp|minute\s+mark|second\s+mark)\b/i,
    reason: 'Question asks about a timestamp or time mark.',
  },
  {
    regex: /\b(?:in\s+(?:this|the)\s+(?:video|clip|recording|episode|youtube)|from\s+the\s+video|of\s+the\s+video|watch(?:ing)?\s+the\s+video)\b/i,
    reason: 'Question depends on referencing the video rather than standing alone as subject knowledge.',
  },
  {
    regex: /\b(?:the\s+)?(?:speaker|presenter|lecturer|narrator|host|youtuber|creator|instructor)\b/i,
    reason: 'Question asks about what the speaker/presenter says instead of testing the concept itself.',
  },
  {
    regex: /\b(?:appears|discussed|explained|covered|introduced|mentioned|taught|shown)\s+(?:next|after\s+that|before\s+that|earlier|later|first|last)\b/i,
    reason: 'Question tests video sequence/position instead of conceptual knowledge.',
  },
  {
    regex: /\b(?:towards?\s+the\s+end|at\s+the\s+(?:beginning|start|end)\s+of|in\s+the\s+(?:first|second|final)\s+(?:half|part|minute))\b/i,
    reason: 'Question references positional location in the transcript instead of subject concepts.',
  },
  {
    regex: /\b(?:which|what)\s+topic\s+(?:is|was)\s+(?:introduced|discussed|covered|explained|mentioned)\b/i,
    reason: 'Question is a generic meta-question about video topics rather than testing knowledge.',
  },
  {
    regex: /\bwhat\s+(?:is|was)\s+(?:discussed|covered|mentioned|talked\s+about)\s+(?:at|in|during)\b/i,
    reason: 'Question is a vague meta-question rather than testing actual knowledge.',
  },
  {
    regex: /\bwhat\s+does\s+(?:he|she|they)\s+(?:say|explain|mention|discuss|introduce)\b/i,
    reason: 'Question references the presenter instead of testing subject knowledge.',
  },
];

const FORBIDDEN_ANSWER_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  {
    regex: /^(?:yes|no|true|false|it depends|see video|in the video|n\/a|none)\.?$/i,
    reason: 'Answer is too terse or non-explanatory.',
  },
  {
    regex: /\b(?:as\s+shown\s+in\s+the\s+video|the\s+speaker\s+(?:says|mentions|explains))\b/i,
    reason: 'Answer depends on watching the video rather than stating standalone knowledge.',
  },
];

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'to', 'of', 'in', 'on', 'at', 'for',
  'with', 'by', 'from', 'and', 'or', 'that', 'this', 'it', 'as', 'what', 'which', 'how',
  'why', 'when', 'where', 'does', 'do', 'did', 'can', 'between', 'about', 'into',
]);

function normalizeTokenStem(word: string): string {
  if (word.length >= 5 && word.endsWith('ies')) {
    return `${word.slice(0, -3)}y`;
  }
  if (
    word.length >= 5 &&
    word.endsWith('s') &&
    !word.endsWith('ss') &&
    !word.endsWith('us') &&
    !word.endsWith('is')
  ) {
    return word.slice(0, -1);
  }
  return word;
}

function tokenizeForSimilarity(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w))
    .map(normalizeTokenStem);
  return new Set(tokens);
}

export function computeQuestionSimilarity(q1: string, q2: string): number {
  const s1 = tokenizeForSimilarity(q1);
  const s2 = tokenizeForSimilarity(q2);
  if (s1.size === 0 || s2.size === 0) {
    return q1.trim().toLowerCase() === q2.trim().toLowerCase() ? 1 : 0;
  }
  let intersection = 0;
  for (const token of s1) {
    if (s2.has(token)) intersection += 1;
  }
  const union = s1.size + s2.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function normalizeCategory(raw?: string): FlashcardCategory {
  if (!raw) return 'conceptual';
  const lowered = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (VALID_CATEGORIES.has(lowered as FlashcardCategory)) {
    return lowered as FlashcardCategory;
  }
  if (lowered.includes('def')) return 'definition';
  if (lowered.includes('app') || lowered.includes('predict') || lowered.includes('prob')) {
    return 'application';
  }
  if (lowered.includes('comp') || lowered.includes('diff') || lowered.includes('contrast')) {
    return 'comparison';
  }
  if (lowered.includes('form') || lowered.includes('eq') || lowered.includes('fact')) {
    return 'formula_fact';
  }
  if (lowered.includes('proc') || lowered.includes('seq') || lowered.includes('step') || lowered.includes('stage')) {
    return 'process_sequence';
  }
  return 'conceptual';
}

export function normalizeDifficulty(
  raw?: string,
  fallback: FlashcardDifficulty = 'intermediate'
): FlashcardDifficulty {
  if (!raw) return fallback;
  const lowered = raw.trim().toLowerCase();
  if (VALID_DIFFICULTIES.has(lowered as FlashcardDifficulty)) {
    return lowered as FlashcardDifficulty;
  }
  if (lowered.includes('easy') || lowered.includes('recall') || lowered.includes('found')) {
    return 'basic';
  }
  if (lowered.includes('hard') || lowered.includes('adv') || lowered.includes('apply')) {
    return 'advanced';
  }
  return fallback;
}

export function validateFlashcardCandidate(
  candidate: FlashcardCandidate,
  existingQuestions: string[] = [],
  defaultDifficulty: FlashcardDifficulty = 'intermediate'
): { passed: boolean; card?: ValidatedFlashcardCandidate; reasons: string[] } {
  const reasons: string[] = [];
  const question = typeof candidate.question === 'string' ? candidate.question.replace(/\s+/g, ' ').trim() : '';
  const answer = typeof candidate.answer === 'string' ? candidate.answer.replace(/\s+/g, ' ').trim() : '';

  if (question.length < 14) {
    reasons.push('Question is too short or incomplete to test a meaningful concept.');
  }
  if (question.length > 260) {
    reasons.push('Question is overly verbose; flashcards should ask one concise question.');
  }
  if (answer.length < 10) {
    reasons.push('Answer is too short to be sufficiently complete.');
  }
  if (question.toLowerCase() === answer.toLowerCase()) {
    reasons.push('Answer simply repeats the question.');
  }

  // Reject multiple unrelated questions jammed onto a single card
  const questionMarkCount = (question.match(/\?/g) ?? []).length;
  if (questionMarkCount > 1) {
    reasons.push('Card asks multiple questions; keep exactly one focused question per card.');
  }

  // Check forbidden timestamp / speaker / video-sequence patterns
  for (const rule of FORBIDDEN_QUESTION_PATTERNS) {
    if (rule.regex.test(question)) {
      reasons.push(rule.reason);
    }
  }

  // Check answer standalone quality
  for (const rule of FORBIDDEN_ANSWER_PATTERNS) {
    if (rule.regex.test(answer)) {
      reasons.push(rule.reason);
    }
  }

  // Check semantic/lexical duplication against existing deck
  for (const existing of existingQuestions) {
    if (computeQuestionSimilarity(question, existing) >= 0.68) {
      reasons.push('Question duplicates or closely overlaps another flashcard in the deck.');
      break;
    }
  }

  if (reasons.length > 0) {
    return { passed: false, reasons };
  }

  const cleanTopic =
    typeof candidate.topic === 'string' && candidate.topic.trim()
      ? candidate.topic.trim().slice(0, 80)
      : typeof candidate.concept === 'string' && candidate.concept.trim()
        ? candidate.concept.trim().slice(0, 80)
        : 'Core Concept';

  const cleanConcept =
    typeof candidate.concept === 'string' && candidate.concept.trim()
      ? candidate.concept.trim().slice(0, 60)
      : cleanTopic;

  // Optional source reference: keep topic/section reference clean; never force meaningless timestamps
  const rawRef = typeof candidate.reference === 'string' ? candidate.reference.trim() : '';
  const cleanReference =
    rawRef && rawRef.toLowerCase() !== 'none' && rawRef.toLowerCase() !== 'n/a'
      ? rawRef.slice(0, 90)
      : cleanTopic;

  return {
    passed: true,
    reasons: [],
    card: {
      question,
      answer,
      concept: cleanConcept,
      topic: cleanTopic,
      reference: cleanReference,
      category: normalizeCategory(candidate.category),
      difficulty: normalizeDifficulty(candidate.difficulty, defaultDifficulty),
    },
  };
}

export function auditFlashcardDeck(
  candidates: FlashcardCandidate[],
  avoidQuestions: string[] = [],
  defaultDifficulty: FlashcardDifficulty = 'intermediate'
): FlashcardAuditResult {
  const accepted: ValidatedFlashcardCandidate[] = [];
  const rejected: FlashcardAuditRejection[] = [];
  const seenQuestions = [...avoidQuestions];

  for (const raw of candidates) {
    if (!raw || typeof raw !== 'object') continue;
    const verdict = validateFlashcardCandidate(raw, seenQuestions, defaultDifficulty);
    if (verdict.passed && verdict.card) {
      accepted.push(verdict.card);
      seenQuestions.push(verdict.card.question);
    } else {
      rejected.push({ candidate: raw, reasons: verdict.reasons });
    }
  }

  return { accepted, rejected };
}

export function detectSubjectDomain(
  subjectHint = '',
  topicsText = '',
  bodyText = ''
): SubjectDomain {
  const combined = `${subjectHint} ${topicsText} ${bodyText.slice(0, 3000)}`.toLowerCase();

  const scores: Record<Exclude<SubjectDomain, 'general'>, number> = {
    mathematics: 0,
    physics: 0,
    chemistry: 0,
    computer_science: 0,
    biology: 0,
  };

  const keywordMap: Record<Exclude<SubjectDomain, 'general'>, RegExp[]> = {
    mathematics: [
      /\bmath(?:ematics)?\b/g, /\bcalculus\b/g, /\balgebra\b/g, /\bderivative\b/g, /\bintegral\b/g,
      /\bmatrix|matrices\b/g, /\btheorem\b/g, /\bprobability\b/g, /\btrigonometry\b/g, /\bpolynomial\b/g,
      /\beigenvalue\b/g, /\blogarithm\b/g,
    ],
    physics: [
      /\bphysics\b/g, /\bnewton\b/g, /\bmomentum\b/g, /\bkinematics\b/g, /\bacceleration\b/g,
      /\bvelocity\b/g, /\bthermodynamics\b/g, /\bentropy\b/g, /\belectromagnetic\b/g, /\bquantum\b/g,
      /\bvoltage|current|resistance\b/g, /\bforce\b/g, /\bkinetic\s+energy\b/g,
    ],
    chemistry: [
      /\bchem(?:istry)?\b/g, /\bcatalyst\b/g, /\bactivation\s+energy\b/g, /\bmolecule\b/g,
      /\breaction\s+rate\b/g, /\bstoichiometry\b/g, /\bionic|covalent\b/g, /\bacid|base|ph\b/g,
      /\boxidation|reduction|redox\b/g, /\balkanes|alkenes|organic\b/g, /\bequilibrium\b/g,
    ],
    computer_science: [
      /\bcomputer\s+science\b/g, /\balgorithm\b/g, /\bdata\s+structure\b/g, /\bbig[\s-]o\b/g,
      /\brecursion\b/g, /\bbinary\s+search\b/g, /\bhash\s+table\b/g, /\bcomplexity\b/g,
      /\boperating\s+system\b/g, /\bdatabase|sql\b/g, /\bnetwork|tcp|http\b/g, /\bcompiler\b/g,
    ],
    biology: [
      /\bbiology\b/g, /\bmitochondria\b/g, /\bphotosynthesis\b/g, /\bglycolysis\b/g, /\bcell\b/g,
      /\bdna|rna\b/g, /\bmitosis|meiosis\b/g, /\benzyme\b/g, /\batp\b/g, /\bosmosis\b/g,
      /\bgenetics|allele\b/g, /\bneuron|synapse\b/g,
    ],
  };

  // Extra weight for explicit subjectHint matches
  const lowerHint = subjectHint.toLowerCase();
  if (/math|calc|algebra|geom|stat/.test(lowerHint)) scores.mathematics += 5;
  if (/phys|mech|electro|thermo|optic|astro/.test(lowerHint)) scores.physics += 5;
  if (/chem|organic|inorganic|biochem/.test(lowerHint)) scores.chemistry += 5;
  if (/comp|cs\b|coding|program|software|algorithm|data struct/.test(lowerHint)) scores.computer_science += 5;
  if (/bio|anat|physio|neuro|microbio|genet|ecol/.test(lowerHint)) scores.biology += 5;

  for (const [domain, regexes] of Object.entries(keywordMap) as Array<
    [Exclude<SubjectDomain, 'general'>, RegExp[]]
  >) {
    for (const rx of regexes) {
      const matches = combined.match(rx);
      if (matches) scores[domain] += Math.min(3, matches.length);
    }
  }

  let bestDomain: SubjectDomain = 'general';
  let bestScore = 2; // require at least minimal domain signal
  for (const [domain, score] of Object.entries(scores) as Array<
    [Exclude<SubjectDomain, 'general'>, number]
  >) {
    if (score > bestScore) {
      bestScore = score;
      bestDomain = domain;
    }
  }
  return bestDomain;
}

export function getSubjectPedagogyInstructions(
  domain: SubjectDomain,
  detectedSubject: string
): string {
  switch (domain) {
    case 'mathematics':
      return `SUBJECT ADAPTATION (Mathematics — ${detectedSubject}):
- Emphasize exact formula recall, definitions of mathematical objects, theorem conditions/assumptions, step-by-step problem-solving methods, and short worked applications.
- Use clean Unicode/plain-text math notation (e.g., f'(x), x², ½at²) rather than raw LaTeX backslashes.`;
    case 'physics':
      return `SUBJECT ADAPTATION (Physics — ${detectedSubject}):
- Emphasize precise definitions, laws and physical principles, equations with variable meanings and SI units, cause-and-effect physical explanations, and "what happens if variable X doubles/decreases?" application questions.`;
    case 'chemistry':
      return `SUBJECT ADAPTATION (Chemistry — ${detectedSubject}):
- Emphasize chemical definitions, reaction mechanisms and pathways where covered, reaction conditions and observable changes, particle/energy explanations (e.g. kinetic energy, activation energy), balanced equations, and periodic/chemical trends.`;
    case 'computer_science':
      return `SUBJECT ADAPTATION (Computer Science — ${detectedSubject}):
- Emphasize clear definitions, how algorithms and data structures operate step-by-step, time/space complexity trade-offs where covered, structured comparisons, and practical advantages vs. disadvantages.`;
    case 'biology':
      return `SUBJECT ADAPTATION (Biology — ${detectedSubject}):
- Emphasize structure-function relationships, precise biological definitions, sequential pathways/stages (inputs, outputs, cellular locations), comparisons between processes, and physiological cause-and-effect explanations.`;
    default:
      return `SUBJECT ADAPTATION (${detectedSubject || 'Academic Subject'}):
- Adapt questions naturally to the discipline: focus on key definitions, causal explanations, distinguishing frameworks/concepts, factual principles, and concrete applications grounded strictly in the material.`;
  }
}

export function getDifficultyRubric(setting: FlashcardDifficultySetting): string {
  switch (setting) {
    case 'basic':
      return `DIFFICULTY TARGET: BASIC
- Focus on clear definitions, core terminology, exact formulas/facts, and straightforward recall.
- Set every card's difficulty field to "basic".`;
    case 'intermediate':
      return `DIFFICULTY TARGET: INTERMEDIATE
- Focus on conceptual understanding: "Why does X happen?", "How does mechanism Y work?", relationships between concepts, and sequential processes.
- Set every card's difficulty field to "intermediate".`;
    case 'advanced':
      return `DIFFICULTY TARGET: ADVANCED
- Focus on application to scenarios, predicting effects when a variable changes, structured comparisons/contrasts, edge cases, and multi-step reasoning grounded in the source principles.
- Set every card's difficulty field to "advanced".`;
    case 'mixed':
    default:
      return `DIFFICULTY TARGET: MIXED (Balanced Deck)
- Distribute cards across Basic (~30%: definitions & key recall), Intermediate (~40%: conceptual mechanisms & "why/how"), and Advanced (~30%: applications, variable-change predictions & comparisons).
- Label each card accurately as "basic", "intermediate", or "advanced".`;
  }
}

export function formatFlashcardCategoryLabel(category?: FlashcardCategory): string {
  switch (category) {
    case 'definition':
      return 'Definition';
    case 'conceptual':
      return 'Conceptual';
    case 'application':
      return 'Application';
    case 'comparison':
      return 'Comparison';
    case 'formula_fact':
      return 'Formula & Fact';
    case 'process_sequence':
      return 'Process';
    default:
      return 'Concept';
  }
}

export function formatDifficultyLabel(difficulty?: FlashcardDifficulty): string {
  switch (difficulty) {
    case 'basic':
      return 'Basic';
    case 'advanced':
      return 'Advanced';
    case 'intermediate':
    default:
      return 'Intermediate';
  }
}
