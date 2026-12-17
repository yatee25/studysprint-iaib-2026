import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Layers,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ExtractedKnowledgeProfile,
  FlashcardCategory,
  FlashcardDifficulty,
  FlashcardDifficultySetting,
  LibraryFlashcard,
  LibraryMaterial,
} from '../../types/study';
import {
  FlashcardQualityReport,
  requestAiFlashcards,
  requestFlashcardKnowledgeAnalysis,
  requestRegenerateFlashcard,
} from '../../utils/aiLibraryClient';
import {
  formatDifficultyLabel,
  formatFlashcardCategoryLabel,
} from '../../utils/flashcardQuality';
import { createStableId } from '../../utils/storage';

interface FlashcardsStudioProps {
  material: LibraryMaterial;
  sourceText: string;
  scopeLabel: string;
  scopeError?: string;
  disabled?: boolean;
  onSaveDeck: (
    cards: LibraryFlashcard[],
    knowledgeProfile?: ExtractedKnowledgeProfile | null
  ) => Promise<void>;
}

const DIFFICULTY_OPTIONS: Array<{
  id: FlashcardDifficultySetting;
  label: string;
  desc: string;
}> = [
  { id: 'basic', label: 'Basic', desc: 'Definitions & recall' },
  { id: 'intermediate', label: 'Intermediate', desc: 'Why/how & understanding' },
  { id: 'advanced', label: 'Advanced', desc: 'Application & comparisons' },
  { id: 'mixed', label: 'Mixed', desc: 'Balanced deck' },
];

const CATEGORY_OPTIONS: FlashcardCategory[] = [
  'definition',
  'conceptual',
  'application',
  'comparison',
  'formula_fact',
  'process_sequence',
];

function getCategoryStyle(category?: FlashcardCategory): string {
  switch (category) {
    case 'definition':
      return 'border-[#C8B6FF]/35 bg-[#8B5CF6]/18 text-[#C8B6FF]';
    case 'conceptual':
      return 'border-[#FF7A3D]/35 bg-[#FF7A3D]/15 text-[#FF7A3D]';
    case 'application':
      return 'border-[#D8F078]/40 bg-[#D8F078]/14 text-[#D8F078]';
    case 'comparison':
      return 'border-[#FF5470]/40 bg-[#FF5470]/15 text-[#FF5470]';
    case 'formula_fact':
      return 'border-sky-400/35 bg-sky-400/12 text-sky-300';
    case 'process_sequence':
      return 'border-emerald-400/35 bg-emerald-400/12 text-emerald-300';
    default:
      return 'border-[#C8B6FF]/30 bg-[#8B5CF6]/16 text-[#C8B6FF]';
  }
}

function getDifficultyStyle(difficulty?: FlashcardDifficulty): string {
  switch (difficulty) {
    case 'basic':
      return 'border-[#D8F078]/35 bg-[#D8F078]/12 text-[#D8F078]';
    case 'advanced':
      return 'border-[#FF5470]/40 bg-[#FF5470]/14 text-[#FF5470]';
    case 'intermediate':
    default:
      return 'border-[#FF7A3D]/35 bg-[#FF7A3D]/12 text-[#FF7A3D]';
  }
}

export function FlashcardsStudio({
  material,
  sourceText,
  scopeLabel,
  scopeError,
  disabled,
  onSaveDeck,
}: FlashcardsStudioProps) {
  // Draft deck state allows full curation (generate, edit, regenerate, delete) + explicit Save to AI Study Library
  const [cards, setCards] = useState<LibraryFlashcard[]>(material.flashcards);
  const [knowledgeProfile, setKnowledgeProfile] = useState<ExtractedKnowledgeProfile | null>(
    material.knowledgeProfile ?? null
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [savingDeck, setSavingDeck] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Generation controls
  const [cardCount, setCardCount] = useState<number>(8);
  const [difficulty, setDifficulty] = useState<FlashcardDifficultySetting>('mixed');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');

  // Loading & feedback states
  const [analyzingTopics, setAnalyzingTopics] = useState(false);
  const [generatingDeck, setGeneratingDeck] = useState(false);
  const [regeneratingCardId, setRegeneratingCardId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qualityReport, setQualityReport] = useState<FlashcardQualityReport | null>(null);

  // Active card & editor state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    question: string;
    answer: string;
    topic: string;
    category: FlashcardCategory;
    difficulty: FlashcardDifficulty;
  } | null>(null);

  // Keep local state in sync when switching between different library materials
  useEffect(() => {
    setCards(material.flashcards);
    setKnowledgeProfile(material.knowledgeProfile ?? null);
    setHasUnsavedChanges(false);
    setCurrentIdx(0);
    setIsFlipped(false);
    setEditingCardId(null);
    setEditDraft(null);
    setSelectedTopicId('all');
    setQualityReport(null);
    setError(null);
  }, [material.id]);

  const safeIdx = cards.length > 0 ? Math.min(currentIdx, cards.length - 1) : 0;
  const activeCard = cards[safeIdx] ?? null;
  const masteredCount = cards.filter((c) => c.mastered).length;
  const selectedTopic =
    knowledgeProfile?.topics.find((t) => t.id === selectedTopicId) ?? null;

  const handleAnalyzeTopics = async () => {
    setError(null);
    setSavedNotice(null);
    if (scopeError || !sourceText.trim()) {
      setError(scopeError ?? 'No readable source text is available to analyse.');
      return;
    }

    setAnalyzingTopics(true);
    try {
      const res = await requestFlashcardKnowledgeAnalysis({
        title: material.title,
        kind: material.kind,
        subjectHint: material.subject,
        sourceText,
      });
      setKnowledgeProfile(res.knowledgeProfile);
      setSelectedTopicId('all');
      // Persist extracted topics right away so they stay cached for future study sessions
      await onSaveDeck(cards, res.knowledgeProfile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not extract topics right now.');
    } finally {
      setAnalyzingTopics(false);
    }
  };

  const handleGenerateDeck = async () => {
    setError(null);
    setSavedNotice(null);
    if (scopeError || !sourceText.trim()) {
      setError(scopeError ?? 'No readable source text is available in the selected scope.');
      return;
    }

    setGeneratingDeck(true);
    setEditingCardId(null);
    setEditDraft(null);

    try {
      const res = await requestAiFlashcards({
        title: material.title,
        kind: material.kind,
        subjectHint: material.subject,
        sourceText,
        scopeLabel,
        count: cardCount,
        difficulty,
        selectedTopicId,
        knowledgeProfile,
        existingQuestions: cards.map((c) => c.question),
      });

      setKnowledgeProfile(res.knowledgeProfile);
      setQualityReport(res.qualityReport);

      const newCards: LibraryFlashcard[] = res.flashcards.map((c) => ({
        id: createStableId('fc'),
        question: c.question,
        answer: c.answer,
        concept: c.concept,
        topic: c.topic,
        reference: c.reference,
        category: c.category,
        difficulty: c.difficulty,
        mastered: false,
      }));

      if (newCards.length > 0) {
        const updatedDeck = [...newCards, ...cards];
        setCards(updatedDeck);
        setCurrentIdx(0);
        setIsFlipped(false);
        setHasUnsavedChanges(true);
      } else {
        setError(
          res.qualityReport.fewerThanRequestedReason ??
            'No new distinct educational flashcards could be generated from this scope.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate flashcards right now.');
    } finally {
      setGeneratingDeck(false);
    }
  };

  const handleRegenerateCard = async (card: LibraryFlashcard) => {
    setError(null);
    setSavedNotice(null);
    if (scopeError || !sourceText.trim()) {
      setError(scopeError ?? 'No readable source text available.');
      return;
    }

    setRegeneratingCardId(card.id);
    try {
      const avoidQuestions = cards.filter((c) => c.id !== card.id).map((c) => c.question);
      const res = await requestRegenerateFlashcard({
        title: material.title,
        kind: material.kind,
        subjectHint: material.subject,
        sourceText,
        difficulty,
        selectedTopicId,
        knowledgeProfile,
        currentQuestion: card.question,
        avoidQuestions,
      });

      setKnowledgeProfile(res.knowledgeProfile);
      const replacement: LibraryFlashcard = {
        id: card.id,
        question: res.flashcard.question,
        answer: res.flashcard.answer,
        concept: res.flashcard.concept,
        topic: res.flashcard.topic,
        reference: res.flashcard.reference,
        category: res.flashcard.category,
        difficulty: res.flashcard.difficulty,
        mastered: false,
      };

      setCards((prev) => prev.map((c) => (c.id === card.id ? replacement : c)));
      setIsFlipped(false);
      setHasUnsavedChanges(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not regenerate this card.');
    } finally {
      setRegeneratingCardId(null);
    }
  };

  const handleStartEdit = (card: LibraryFlashcard) => {
    setEditingCardId(card.id);
    setEditDraft({
      question: card.question,
      answer: card.answer,
      topic: card.topic || card.concept || 'Core Concept',
      category: card.category || 'conceptual',
      difficulty: card.difficulty || 'intermediate',
    });
  };

  const handleCommitEdit = () => {
    if (!editingCardId || !editDraft) return;
    const q = editDraft.question.trim();
    const a = editDraft.answer.trim();
    if (q.length < 5 || a.length < 2) {
      setError('Both question and answer must be filled in before saving edits.');
      return;
    }
    setError(null);
    setCards((prev) =>
      prev.map((c) =>
        c.id === editingCardId
          ? {
              ...c,
              question: q,
              answer: a,
              topic: editDraft.topic.trim() || c.topic,
              concept: editDraft.topic.trim() || c.concept,
              category: editDraft.category,
              difficulty: editDraft.difficulty,
              isEdited: true,
            }
          : c
      )
    );
    setEditingCardId(null);
    setEditDraft(null);
    setIsFlipped(false);
    setHasUnsavedChanges(true);
  };

  const handleDeleteCard = (cardId: string) => {
    setCards((prev) => {
      const idx = prev.findIndex((c) => c.id === cardId);
      const next = prev.filter((c) => c.id !== cardId);
      if (idx !== -1 && idx <= currentIdx && currentIdx > 0) {
        setCurrentIdx((i) => Math.max(0, Math.min(i - 1, next.length - 1)));
      }
      return next;
    });
    if (editingCardId === cardId) {
      setEditingCardId(null);
      setEditDraft(null);
    }
    setIsFlipped(false);
    setHasUnsavedChanges(true);
  };

  const handleToggleMastered = (cardId: string) => {
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, mastered: !c.mastered } : c))
    );
    setHasUnsavedChanges(true);
  };

  const handleSaveDeckToLibrary = async () => {
    setSavingDeck(true);
    setError(null);
    try {
      await onSaveDeck(cards, knowledgeProfile);
      setHasUnsavedChanges(false);
      setSavedNotice(`Saved ${cards.length} flashcard${cards.length === 1 ? '' : 's'} to your AI Study Library.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save flashcard deck.');
    } finally {
      setSavingDeck(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Stage 1 + Generation Control Panel */}
      <div className="rounded-[26px] liquid-glass-strong p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8B6FF]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#D8F078]" />
              <span>Knowledge-First Flashcard Engine · Quality Audited</span>
            </p>
            <h2 className="font-display text-xl font-extrabold text-[#F5F1E8]">
              Conceptual Revision Flashcards
            </h2>
            <p className="text-xs text-[#F5F1E8]/70 max-w-xl">
              Extracts core concepts, definitions, formulas, mechanisms, and comparisons first so
              every card stands alone as focused exam revision.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={analyzingTopics || generatingDeck || Boolean(disabled)}
              data-testid="analyze-topics-btn"
              onClick={() => void handleAnalyzeTopics()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#C8B6FF]/30 bg-white/[0.04] px-3.5 py-2 font-mono text-[11px] font-semibold text-[#C8B6FF] hover:border-[#C8B6FF]/60 hover:bg-[#8B5CF6]/15 transition-colors disabled:opacity-45"
            >
              {analyzingTopics ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Extracting Topics…</span>
                </>
              ) : (
                <>
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{knowledgeProfile ? 'Refresh Topics' : 'Extract Topics First'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={savingDeck || (!hasUnsavedChanges && cards.length === 0)}
              data-testid="save-flashcard-deck-btn"
              onClick={() => void handleSaveDeckToLibrary()}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider transition-all disabled:opacity-45 ${
                hasUnsavedChanges
                  ? 'bg-gradient-to-r from-[#FF7A3D] to-[#FF5470] text-[#0B0A12] shadow-lg'
                  : 'border border-[#D8F078]/40 bg-[#D8F078]/12 text-[#D8F078] hover:bg-[#D8F078]/20'
              }`}
            >
              {savingDeck ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : hasUnsavedChanges ? (
                <Save className="h-3.5 w-3.5" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>
                {hasUnsavedChanges ? 'Save Deck to Library' : 'Saved in AI Library'}
              </span>
            </button>
          </div>
        </div>

        {/* Extracted Knowledge Topics Selector */}
        {knowledgeProfile && knowledgeProfile.topics.length > 0 && (
          <div className="rounded-2xl border border-[#C8B6FF]/18 bg-[#0B0A12]/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C8B6FF]/80">
                  Target Topic / Chapter
                </span>
                <span className="rounded-md border border-[#FF7A3D]/35 bg-[#FF7A3D]/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FF7A3D]">
                  Subject: {knowledgeProfile.detectedSubject}
                </span>
                <span className="rounded-md border border-[#C8B6FF]/25 bg-[#8B5CF6]/14 px-2 py-0.5 font-mono text-[10px] text-[#C8B6FF]">
                  Up to ~{knowledgeProfile.maxRecommendedCards} distinct concepts
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2" data-testid="flashcard-topic-selector">
              <button
                type="button"
                onClick={() => setSelectedTopicId('all')}
                className={`rounded-xl px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                  selectedTopicId === 'all'
                    ? 'bg-[#D8F078] text-[#0B0A12]'
                    : 'border border-[#C8B6FF]/20 text-[#C8B6FF]/85 hover:border-[#C8B6FF]/45'
                }`}
              >
                All Topics ({knowledgeProfile.topics.length})
              </button>
              {knowledgeProfile.topics.map((topic) => {
                const active = selectedTopicId === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedTopicId(topic.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#C8B6FF] text-[#0B0A12] font-bold'
                        : 'border border-[#C8B6FF]/20 bg-white/[0.03] text-[#F5F1E8]/82 hover:border-[#C8B6FF]/45'
                    }`}
                  >
                    {topic.name}
                  </button>
                );
              })}
            </div>

            {selectedTopic && (
              <p className="text-xs leading-relaxed text-[#F5F1E8]/75 border-t border-[#C8B6FF]/12 pt-2.5">
                <strong className="text-[#C8B6FF]">{selectedTopic.name}:</strong>{' '}
                {selectedTopic.summary}
              </p>
            )}
          </div>
        )}

        {/* Difficulty + Card Count + Generate CTA */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-end">
          <div className="lg:col-span-7 space-y-1.5">
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#C8B6FF]/75">
              Difficulty Level
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" data-testid="difficulty-selector">
              {DIFFICULTY_OPTIONS.map((opt) => {
                const active = difficulty === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`difficulty-${opt.id}`}
                    onClick={() => setDifficulty(opt.id)}
                    className={`rounded-xl border px-3 py-2 text-left transition-all ${
                      active
                        ? 'border-[#FF7A3D] bg-[#FF7A3D]/18 text-[#F5F1E8]'
                        : 'border-[#C8B6FF]/18 bg-[#0B0A12]/55 text-[#C8B6FF]/80 hover:border-[#C8B6FF]/40'
                    }`}
                  >
                    <p className="font-mono text-xs font-bold text-[#F5F1E8]">{opt.label}</p>
                    <p className="text-[10px] text-[#C8B6FF]/70 leading-tight mt-0.5">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-wrap sm:flex-nowrap items-end gap-3">
            <div className="w-full sm:w-32 space-y-1.5">
              <label
                htmlFor="flashcard-count-select"
                className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#C8B6FF]/75"
              >
                Card Count
              </label>
              <select
                id="flashcard-count-select"
                data-testid="flashcard-count-select"
                value={cardCount}
                onChange={(e) => setCardCount(Number(e.target.value))}
                className="w-full min-h-[46px] rounded-xl border border-[#C8B6FF]/25 bg-[#0B0A12] px-3 py-2 font-mono text-xs text-[#F5F1E8]"
              >
                <option value={4}>4 cards</option>
                <option value={6}>6 cards</option>
                <option value={8}>8 cards</option>
                <option value={10}>10 cards</option>
                <option value={12}>12 cards</option>
              </select>
            </div>

            <button
              type="button"
              disabled={generatingDeck || analyzingTopics || Boolean(disabled)}
              data-testid="generate-flashcards-btn"
              onClick={() => void handleGenerateDeck()}
              className="liquid-btn flex-1 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-45 whitespace-nowrap"
            >
              {generatingDeck ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Building Audited Deck…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Flashcards</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Quality Report & Save Feedback Banners */}
        {qualityReport && (
          <div
            data-testid="flashcard-quality-report"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D8F078]/30 bg-[#D8F078]/8 px-4 py-3 text-xs text-[#F5F1E8]/90"
          >
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#D8F078]" />
              <div>
                <span className="font-semibold text-[#D8F078]">
                  Quality Control Passed ({qualityReport.generatedCount} cards ·{' '}
                  {qualityReport.detectedSubject})
                </span>
                {qualityReport.fewerThanRequestedReason && (
                  <p className="mt-0.5 text-[#F5F1E8]/75">
                    {qualityReport.fewerThanRequestedReason}
                  </p>
                )}
              </div>
            </div>
            {qualityReport.rejectedCount > 0 && (
              <span className="font-mono text-[10px] text-[#C8B6FF]">
                Filtered {qualityReport.rejectedCount} low-quality draft
                {qualityReport.rejectedCount === 1 ? '' : 's'}
                {qualityReport.regeneratedCount > 0
                  ? ` · regenerated ${qualityReport.regeneratedCount}`
                  : ''}
              </span>
            )}
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-[#D8F078]/40 bg-[#D8F078]/12 px-4 py-2.5 text-xs text-[#D8F078]"
          >
            <span>{savedNotice}</span>
            <button
              type="button"
              onClick={() => setSavedNotice(null)}
              className="font-mono text-[10px] uppercase underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[#FF5470]/45 bg-[#FF5470]/12 p-4 text-xs text-[#F5F1E8]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5470]" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Interactive Flashcard Study Stage */}
      {activeCard ? (
        <div className="space-y-6">
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-xs text-[#C8B6FF]/75">
              <span>
                Card {safeIdx + 1} of {cards.length} · {masteredCount} mastered
              </span>
              {hasUnsavedChanges && (
                <span className="text-[#FF7A3D]">Unsaved deck changes — click Save Deck above</span>
              )}
            </div>

            {/* Inline Edit Form OR Flip Card Stage */}
            {editingCardId === activeCard.id && editDraft ? (
              <div
                data-testid="flashcard-editor"
                className="rounded-[28px] liquid-glass-strong p-6 space-y-4 border border-[#D8F078]/40"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#F5F1E8]">
                    Edit Flashcard
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCardId(null);
                      setEditDraft(null);
                    }}
                    className="rounded-lg p-1 text-[#C8B6FF]/70 hover:text-[#F5F1E8]"
                    aria-label="Cancel editing"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="edit-fc-question"
                      className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#C8B6FF]"
                    >
                      Question
                    </label>
                    <textarea
                      id="edit-fc-question"
                      data-testid="edit-fc-question"
                      rows={2}
                      value={editDraft.question}
                      onChange={(e) =>
                        setEditDraft((prev) =>
                          prev ? { ...prev, question: e.target.value } : prev
                        )
                      }
                      className="w-full rounded-xl border border-[#C8B6FF]/25 bg-[#0B0A12]/90 p-3 text-sm text-[#F5F1E8] focus:border-[#FF7A3D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="edit-fc-answer"
                      className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#C8B6FF]"
                    >
                      Answer
                    </label>
                    <textarea
                      id="edit-fc-answer"
                      data-testid="edit-fc-answer"
                      rows={3}
                      value={editDraft.answer}
                      onChange={(e) =>
                        setEditDraft((prev) =>
                          prev ? { ...prev, answer: e.target.value } : prev
                        )
                      }
                      className="w-full rounded-xl border border-[#C8B6FF]/25 bg-[#0B0A12]/90 p-3 text-sm text-[#D8F078] focus:border-[#D8F078] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#C8B6FF]">
                        Topic
                      </label>
                      <input
                        type="text"
                        value={editDraft.topic}
                        onChange={(e) =>
                          setEditDraft((prev) =>
                            prev ? { ...prev, topic: e.target.value } : prev
                          )
                        }
                        className="w-full rounded-xl border border-[#C8B6FF]/25 bg-[#0B0A12] px-3 py-2 text-xs text-[#F5F1E8]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#C8B6FF]">
                        Category
                      </label>
                      <select
                        value={editDraft.category}
                        onChange={(e) =>
                          setEditDraft((prev) =>
                            prev
                              ? { ...prev, category: e.target.value as FlashcardCategory }
                              : prev
                          )
                        }
                        className="w-full rounded-xl border border-[#C8B6FF]/25 bg-[#0B0A12] px-3 py-2 font-mono text-xs text-[#F5F1E8]"
                      >
                        {CATEGORY_OPTIONS.map((cat) => (
                          <option key={cat} value={cat}>
                            {formatFlashcardCategoryLabel(cat)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#C8B6FF]">
                        Difficulty
                      </label>
                      <select
                        value={editDraft.difficulty}
                        onChange={(e) =>
                          setEditDraft((prev) =>
                            prev
                              ? { ...prev, difficulty: e.target.value as FlashcardDifficulty }
                              : prev
                          )
                        }
                        className="w-full rounded-xl border border-[#C8B6FF]/25 bg-[#0B0A12] px-3 py-2 font-mono text-xs text-[#F5F1E8]"
                      >
                        <option value="basic">Basic</option>
                        <option value="intermediate">Intermediate</option>
                        <option value="advanced">Advanced</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCardId(null);
                      setEditDraft(null);
                    }}
                    className="rounded-xl border border-[#C8B6FF]/25 px-4 py-2 font-mono text-xs text-[#C8B6FF] hover:bg-white/8"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="commit-fc-edit-btn"
                    onClick={handleCommitEdit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#D8F078] px-4 py-2 font-mono text-xs font-bold text-[#0B0A12]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Apply Changes</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                data-testid="flashcard-stage"
                onClick={() => setIsFlipped((f) => !f)}
                className="group relative flex min-h-[275px] w-full flex-col justify-between rounded-[28px] liquid-glass-strong p-6 sm:p-8 text-left transition-transform duration-150 hover:scale-[1.004] focus-visible:outline-2 focus-visible:outline-[#FF7A3D]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-lg border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${getCategoryStyle(
                        activeCard.category
                      )}`}
                    >
                      {formatFlashcardCategoryLabel(activeCard.category)}
                    </span>
                    <span
                      className={`rounded-lg border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${getDifficultyStyle(
                        activeCard.difficulty
                      )}`}
                    >
                      {formatDifficultyLabel(activeCard.difficulty)}
                    </span>
                    {(activeCard.topic || activeCard.concept) && (
                      <span className="rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10px] text-[#F5F1E8]/80">
                        {activeCard.topic || activeCard.concept}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#FF7A3D]">
                    {isFlipped ? 'Answer · Click to flip' : 'Question · Click to reveal'}
                  </span>
                </div>

                <div className="my-6">
                  {regeneratingCardId === activeCard.id ? (
                    <div className="flex items-center gap-3 font-mono text-sm text-[#C8B6FF]">
                      <Loader2 className="h-5 w-5 animate-spin text-[#FF7A3D]" />
                      <span>Regenerating a fresh, quality-checked card…</span>
                    </div>
                  ) : isFlipped ? (
                    <p
                      data-testid="flashcard-answer-text"
                      className="text-base sm:text-lg leading-relaxed text-[#D8F078]"
                    >
                      {activeCard.answer}
                    </p>
                  ) : (
                    <p
                      data-testid="flashcard-question-text"
                      className="font-display text-xl sm:text-2xl font-bold leading-snug text-[#F5F1E8]"
                    >
                      {activeCard.question}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C8B6FF]/14 pt-3 font-mono text-[11px] text-[#C8B6FF]/70">
                  <span>
                    Reference: {activeCard.reference || activeCard.topic || 'Source Knowledge'}
                    {activeCard.isEdited ? ' · Edited' : ''}
                  </span>
                  <span>
                    Card {safeIdx + 1} / {cards.length}
                  </span>
                </div>
              </button>
            )}

            {/* Full Card Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => {
                    setCurrentIdx((i) => Math.max(0, i - 1));
                    setIsFlipped(false);
                    setEditingCardId(null);
                  }}
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#C8B6FF]/25 px-3.5 font-mono text-xs text-[#F5F1E8] hover:bg-white/8 disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={safeIdx >= cards.length - 1}
                  onClick={() => {
                    setCurrentIdx((i) => Math.min(cards.length - 1, i + 1));
                    setIsFlipped(false);
                    setEditingCardId(null);
                  }}
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#C8B6FF]/25 px-3.5 font-mono text-xs text-[#F5F1E8] hover:bg-white/8 disabled:opacity-35"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsFlipped((f) => !f)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#C8B6FF]/25 px-3.5 font-mono text-xs text-[#C8B6FF] hover:bg-white/8"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isFlipped ? 'Question' : 'Reveal'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={regeneratingCardId !== null || generatingDeck}
                  data-testid="regenerate-card-btn"
                  onClick={() => void handleRegenerateCard(activeCard)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#C8B6FF]/28 px-3.5 font-mono text-xs text-[#C8B6FF] hover:bg-[#8B5CF6]/15 disabled:opacity-45"
                  title="Regenerate this individual card"
                >
                  {regeneratingCardId === activeCard.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>Regenerate</span>
                </button>

                <button
                  type="button"
                  data-testid="edit-card-btn"
                  onClick={() => handleStartEdit(activeCard)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#C8B6FF]/28 px-3.5 font-mono text-xs text-[#F5F1E8] hover:bg-white/8"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  data-testid="delete-card-btn"
                  onClick={() => handleDeleteCard(activeCard.id)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#FF5470]/35 px-3.5 font-mono text-xs text-[#FF5470] hover:bg-[#FF5470]/14"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleMastered(activeCard.id)}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 font-mono text-xs font-bold transition-colors ${
                    activeCard.mastered
                      ? 'bg-[#D8F078] text-[#0B0A12]'
                      : 'border border-[#D8F078]/40 text-[#D8F078] hover:bg-[#D8F078]/12'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{activeCard.mastered ? 'Mastered' : 'Mastered?'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* All Cards Deck Overview List */}
          <div className="rounded-[24px] liquid-glass p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C8B6FF]/80">
                Full Deck Overview ({cards.length} cards)
              </p>
              <span className="font-mono text-[10px] text-[#C8B6FF]/60">
                Click any card to study or edit
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {cards.map((card, index) => {
                const isSelected = index === safeIdx;
                return (
                  <div
                    key={card.id}
                    data-testid={`deck-item-${index}`}
                    className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                      isSelected
                        ? 'border-[#FF7A3D]/60 bg-[#FF7A3D]/10'
                        : 'border-[#C8B6FF]/14 bg-[#0B0A12]/55 hover:border-[#C8B6FF]/35'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIdx(index);
                        setIsFlipped(false);
                        setEditingCardId(null);
                      }}
                      className="min-w-0 flex-1 text-left space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[#C8B6FF]/60">
                          #{index + 1}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${getCategoryStyle(
                            card.category
                          )}`}
                        >
                          {formatFlashcardCategoryLabel(card.category)}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] uppercase ${getDifficultyStyle(
                            card.difficulty
                          )}`}
                        >
                          {formatDifficultyLabel(card.difficulty)}
                        </span>
                        {card.mastered && (
                          <span className="font-mono text-[9px] text-[#D8F078] uppercase">
                            ✓ Mastered
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#F5F1E8] line-clamp-2">
                        {card.question}
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit card ${index + 1}`}
                        onClick={() => {
                          setCurrentIdx(index);
                          handleStartEdit(card);
                        }}
                        className="rounded-lg p-1.5 text-[#C8B6FF]/65 hover:bg-white/10 hover:text-[#F5F1E8]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete card ${index + 1}`}
                        onClick={() => handleDeleteCard(card.id)}
                        className="rounded-lg p-1.5 text-[#C8B6FF]/55 hover:bg-[#FF5470]/15 hover:text-[#FF5470]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-[26px] liquid-glass p-10 text-center space-y-3">
          <Layers className="mx-auto h-9 w-9 text-[#C8B6FF]/50" />
          <h3 className="font-display text-lg font-bold text-[#F5F1E8]">
            Ready to build knowledge-based flashcards
          </h3>
          <p className="mx-auto max-w-lg text-xs leading-relaxed text-[#C8B6FF]/75">
            Select your preferred difficulty and card count above (or extract topics first to target
            a specific concept). Every card is audited to ensure it tests real standalone
            understanding from your study material.
          </p>
        </div>
      )}
    </div>
  );
}
