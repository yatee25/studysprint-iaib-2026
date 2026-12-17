import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditFlashcardDeck,
  cleanTranscriptForKnowledge,
  computeQuestionSimilarity,
  detectSubjectDomain,
  getDifficultyRubric,
  getSubjectPedagogyInstructions,
  normalizeCategory,
  normalizeDifficulty,
  validateFlashcardCandidate,
} from './flashcardQuality';

test('cleanTranscriptForKnowledge strips timestamps and YouTube filler while preserving academic content', () => {
  const raw = [
    '[00:00] Hey guys, welcome back to my channel! Before we start, smash that like button and don\'t forget to subscribe!',
    '[00:18] This video is sponsored by StudySnacks. Check out the link in the description.',
    '[00:35] Today we examine reaction rates. A catalyst increases the rate of a chemical reaction by lowering the activation energy without being consumed.',
    '02:50 - Increasing temperature gives reactant particles more kinetic energy, so collisions happen more frequently and with greater energy.',
    '[04:30] Thanks so much for watching! Let me know in the comments below and see you in the next video.',
  ].join('\n');

  const cleaned = cleanTranscriptForKnowledge(raw);
  assert.doesNotMatch(cleaned, /\b\d{1,2}:\d{2}\b/);
  assert.doesNotMatch(cleaned, /welcome back to my channel/i);
  assert.doesNotMatch(cleaned, /smash that like/i);
  assert.doesNotMatch(cleaned, /sponsored by/i);
  assert.doesNotMatch(cleaned, /thanks so much for watching/i);
  assert.match(cleaned, /catalyst increases the rate of a chemical reaction/i);
  assert.match(cleaned, /lowering the activation energy/i);
  assert.match(cleaned, /Increasing temperature gives reactant particles more kinetic energy/i);
});

test('validateFlashcardCandidate rejects timestamp, speaker, positional, multi-question, and terse cards', () => {
  const forbiddenQuestions = [
    'At 02:50, which topic is introduced in the video?',
    'What is discussed at 04:30?',
    'Which concept appears next?',
    "At what timestamp is Newton's second law introduced?",
    'What is mentioned towards the end of the video?',
    'Which example does the presenter give at 05:20?',
    'What does the speaker say about activation energy?',
    'What is a catalyst? How does temperature affect it?',
  ];

  for (const question of forbiddenQuestions) {
    const verdict = validateFlashcardCandidate({
      question,
      answer: 'A detailed explanation of a chemical principle that should still fail because the question is invalid.',
      category: 'conceptual',
      difficulty: 'intermediate',
    });
    assert.equal(verdict.passed, false, `Expected rejection for: "${question}"`);
    assert.ok(verdict.reasons.length > 0);
  }

  const badAnswers = ['Yes.', 'As shown in the video, the rate goes up.'];
  for (const answer of badAnswers) {
    const verdict = validateFlashcardCandidate({
      question: 'Why does a catalyst increase the rate of a chemical reaction?',
      answer,
      category: 'conceptual',
      difficulty: 'intermediate',
    });
    assert.equal(verdict.passed, false, `Expected rejection for answer: "${answer}"`);
  }
});

test('validateFlashcardCandidate accepts standalone knowledge-based flashcards', () => {
  const goodCards = [
    {
      question: "What is Newton's second law of motion?",
      answer: 'Force equals mass multiplied by acceleration (F = ma).',
      topic: "Newton's Laws of Motion",
      category: 'formula_fact',
      difficulty: 'basic',
    },
    {
      question: 'What is the function of a catalyst?',
      answer:
        'A catalyst increases the rate of a chemical reaction by providing an alternative pathway with a lower activation energy, without being consumed.',
      topic: 'Catalysis and Activation Energy',
      category: 'definition',
      difficulty: 'basic',
    },
    {
      question: 'Why does increasing temperature increase reaction rate?',
      answer:
        'Particles move faster, increasing collision frequency and the proportion of collisions with energy equal to or greater than the activation energy.',
      topic: 'Collision Theory',
      category: 'conceptual',
      difficulty: 'intermediate',
    },
  ];

  for (const candidate of goodCards) {
    const verdict = validateFlashcardCandidate(candidate);
    assert.equal(verdict.passed, true, `Expected acceptance for: "${candidate.question}" (${verdict.reasons.join('; ')})`);
    assert.ok(verdict.card);
    assert.equal(verdict.card.question, candidate.question);
    assert.equal(verdict.card.category, candidate.category);
    assert.equal(verdict.card.difficulty, candidate.difficulty);
  }
});

test('auditFlashcardDeck filters bad cards and deduplicates overlapping questions', () => {
  const candidates = [
    {
      question: 'At 02:50, which topic is introduced in the video?',
      answer: 'Collision theory is introduced at that timestamp.',
      category: 'conceptual',
      difficulty: 'basic',
    },
    {
      question: 'What is the function of a catalyst in a chemical reaction?',
      answer: 'It lowers the activation energy pathway to accelerate the reaction without being consumed.',
      category: 'definition',
      difficulty: 'basic',
    },
    {
      question: 'What is the function of a catalyst in chemical reactions?',
      answer: 'Catalysts speed up reactions by offering a lower activation energy pathway.',
      category: 'definition',
      difficulty: 'basic',
    },
    {
      question: 'How does increasing temperature affect collision frequency and activation energy outcomes?',
      answer: 'Higher temperature increases particle kinetic energy, raising both collision frequency and the fraction of collisions exceeding activation energy.',
      category: 'conceptual',
      difficulty: 'intermediate',
    },
  ];

  const audit = auditFlashcardDeck(candidates);
  assert.equal(audit.accepted.length, 2);
  assert.equal(audit.rejected.length, 2);
  assert.ok(computeQuestionSimilarity(candidates[1].question, candidates[2].question) >= 0.68);
});

test('detectSubjectDomain classifies core academic subjects accurately', () => {
  assert.equal(
    detectSubjectDomain('Chemistry', 'Collision Theory and Catalysts', 'Activation energy and reaction rate depend on molecule collisions.'),
    'chemistry'
  );
  assert.equal(
    detectSubjectDomain('Physics', "Newton's Laws", 'Force equals mass times acceleration; momentum and kinetic energy are conserved.'),
    'physics'
  );
  assert.equal(
    detectSubjectDomain('Calculus', 'Derivatives and Integrals', 'Apply the derivative theorem to polynomial and logarithm functions.'),
    'mathematics'
  );
  assert.equal(
    detectSubjectDomain('Computer Science', 'Sorting Algorithms', 'Binary search achieves O(log n) Big-O time complexity using recursion.'),
    'computer_science'
  );
  assert.equal(
    detectSubjectDomain('Biology', 'Cellular Respiration', 'Mitochondria synthesize ATP following glycolysis inside the eukaryotic cell.'),
    'biology'
  );
  assert.equal(
    detectSubjectDomain('World History', 'Treaty of Westphalia', 'Diplomatic borders shifted across Europe during the seventeenth century.'),
    'general'
  );
});

test('category/difficulty normalization and pedagogy rubrics stay well-formed', () => {
  assert.equal(normalizeCategory('Formula & Fact'), 'formula_fact');
  assert.equal(normalizeCategory('process-sequence'), 'process_sequence');
  assert.equal(normalizeCategory('Comparison'), 'comparison');
  assert.equal(normalizeDifficulty('Hard'), 'advanced');
  assert.equal(normalizeDifficulty('Recall'), 'basic');
  assert.match(getSubjectPedagogyInstructions('chemistry', 'Reaction Kinetics'), /activation energy/i);
  assert.match(getDifficultyRubric('mixed'), /Basic.*Intermediate.*Advanced/i);
});
