import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookMarked,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Edit3,
  FileText,
  Layers,
  Loader2,
  MessageSquare,
  RefreshCw,
  Save,
  ScanText,
  Send,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { useStudy } from '../../context/StudyContext';
import {
  DocumentScopeType,
  DocumentSelectionScope,
  ExtractedKnowledgeProfile,
  LibraryChatMessage,
  LibraryFlashcard,
  LibraryMaterial,
  LibrarySummaryMode,
  SavedSummary,
} from '../../types/study';
import {
  requestAiChat,
  requestAiOcr,
  requestAiSummary,
} from '../../utils/aiLibraryClient';
import { renderPdfPagesForOcr } from '../../utils/documentExtractors';
import {
  buildPdfSectionsFromPages,
  buildSelectedSourcePayload,
  computeExamCountdown,
  countWords,
  formatFileSize,
} from '../../utils/documentLogic';
import { getLibraryFileBlob, saveLibraryMaterial } from '../../utils/libraryDb';
import { createStableId } from '../../utils/storage';
import { FlashcardsStudio } from './FlashcardsStudio';
import { MarkdownDisplay } from './MarkdownDisplay';

interface MaterialWorkspaceProps {
  material: LibraryMaterial;
  aiConfigured: boolean;
  onBack: () => void;
  onMaterialUpdated: (updated: LibraryMaterial) => void;
  onMaterialDeleted: (id: string) => void;
}

const DOC_SUMMARY_MODES: Array<{
  mode: LibrarySummaryMode;
  label: string;
  desc: string;
}> = [
  { mode: 'quick', label: 'Quick Summary', desc: 'Short overview & main argument' },
  { mode: 'detailed', label: 'Detailed Summary', desc: 'Section-by-section concepts & examples' },
  { mode: 'exam_notes', label: 'Exam Revision Notes', desc: 'High-yield formulas, terms & distinctions' },
  { mode: 'takeaways', label: 'Key Takeaways', desc: 'Clear numbered insight list' },
  { mode: 'chapter_summary', label: 'Chapter Summary', desc: 'Summarise each chapter separately' },
];

type WorkspaceTab = 'summaries' | 'flashcards' | 'chat' | 'source';

export function MaterialWorkspace({
  material,
  aiConfigured,
  onBack,
  onMaterialUpdated,
  onMaterialDeleted,
}: MaterialWorkspaceProps) {
  const {
    todayStr,
    knownSubjects,
    addJournalEntry,
    setFocusSubject,
    navigate,
  } = useStudy();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('summaries');

  // Scope selection state for documents & books
  const [scopeType, setScopeType] = useState<DocumentScopeType>('entire');
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>(() =>
    material.sections.slice(0, 2).map((s) => s.id)
  );
  const [pageStart, setPageStart] = useState<number>(1);
  const [pageEnd, setPageEnd] = useState<number>(Math.min(5, material.pageCount ?? 1));
  const [selectedPassage, setSelectedPassage] = useState<string>('');

  // Metadata link editor (subject + exam countdown)
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaSubject, setMetaSubject] = useState(material.subject);
  const [metaExamName, setMetaExamName] = useState(material.examLink?.examName ?? '');
  const [metaExamDate, setMetaExamDate] = useState(material.examLink?.examDate ?? '');

  // Summaries state
  const [activeSummaryId, setActiveSummaryId] = useState<string | null>(
    material.summaries[0]?.id ?? null
  );
  const [generatingMode, setGeneratingMode] = useState<LibrarySummaryMode | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [editingSummaryText, setEditingSummaryText] = useState<string | null>(null);
  const [copiedSummaryId, setCopiedSummaryId] = useState<string | null>(null);
  const [integrationBanner, setIntegrationBanner] = useState<string | null>(null);

  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // OCR state
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);

  // Delete confirmation
  const [confirmDelete, setConfirmDelete] = useState(false);

  const summaryModes = DOC_SUMMARY_MODES;
  const examCountdown = computeExamCountdown(material.examLink, todayStr);

  const currentScope: DocumentSelectionScope = useMemo(
    () => ({
      type: scopeType,
      chapterIds: selectedChapterIds,
      pageStart,
      pageEnd,
      selectedText: selectedPassage,
    }),
    [scopeType, selectedChapterIds, pageStart, pageEnd, selectedPassage]
  );

  const scopePayload = useMemo(
    () => buildSelectedSourcePayload(material, currentScope),
    [material, currentScope]
  );

  const activeSummary: SavedSummary | null = useMemo(() => {
    if (material.summaries.length === 0) return null;
    return material.summaries.find((s) => s.id === activeSummaryId) ?? material.summaries[0];
  }, [material.summaries, activeSummaryId]);

  const persistUpdate = async (patch: Partial<LibraryMaterial>) => {
    const nowIso = new Date().toISOString();
    const updated: LibraryMaterial = {
      ...material,
      ...patch,
      updatedAt: nowIso,
      lastOpenedAt: nowIso,
    };
    await saveLibraryMaterial(updated);
    onMaterialUpdated(updated);
    return updated;
  };

  // Save Subject + Exam Countdown Link
  const handleSaveMetaLink = async () => {
    const examLink =
      metaExamName.trim() && /^\d{4}-\d{2}-\d{2}$/.test(metaExamDate)
        ? { examName: metaExamName.trim(), examDate: metaExamDate }
        : null;
    await persistUpdate({
      subject: metaSubject.trim() || 'General Study',
      examLink,
    });
    setEditingMeta(false);
    setIntegrationBanner('Linked subject & exam countdown updated.');
  };

  // Optional Gemini OCR for scanned PDFs
  const handleRunOcr = async () => {
    setOcrError(null);
    setOcrLoading(true);
    setOcrStatus('Loading original PDF from local storage…');
    try {
      const blob = await getLibraryFileBlob(material.id);
      if (!blob) {
        throw new Error('Original PDF file is not stored locally. Re-upload the PDF to run OCR.');
      }
      const rendered = await renderPdfPagesForOcr(blob, 6, (p) => setOcrStatus(p.stage));
      if (rendered.length === 0) {
        throw new Error('Could not render PDF pages for OCR.');
      }
      setOcrStatus(`Running Gemini OCR on ${rendered.length} scanned page${rendered.length === 1 ? '' : 's'}…`);
      const ocrResult = await requestAiOcr(rendered);
      const updatedPages = (material.pages ?? []).map((p) => {
        const matched = ocrResult.pages.find((r) => r.pageNumber === p.pageNumber);
        if (!matched || !matched.text.trim()) return p;
        return {
          pageNumber: p.pageNumber,
          text: matched.text.trim(),
          charCount: matched.text.trim().length,
        };
      });

      const rebuilt = buildPdfSectionsFromPages(updatedPages);
      if (rebuilt.fullText.trim().length < 20) {
        throw new Error('OCR did not detect readable text on the scanned pages.');
      }
      await persistUpdate({
        pages: updatedPages,
        sections: rebuilt.sections,
        fullText: rebuilt.fullText,
        wordCount: countWords(rebuilt.fullText),
        charCount: rebuilt.fullText.length,
        isScannedPdf: false,
        ocrCompleted: true,
      });
      setOcrStatus('OCR complete! Selectable text extracted and saved to your Study Library.');
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'OCR failed.');
    } finally {
      setOcrLoading(false);
    }
  };

  // Generate AI Summary
  const handleGenerateSummary = async (mode: LibrarySummaryMode) => {
    setSummaryError(null);
    setEditingSummaryText(null);
    if (scopePayload.error || !scopePayload.text) {
      setSummaryError(scopePayload.error ?? 'No readable source text in selected scope.');
      return;
    }

    setGeneratingMode(mode);
    try {
      const result = await requestAiSummary({
        title: material.title,
        kind: material.kind,
        mode,
        sourceText: scopePayload.text,
        scopeLabel: scopePayload.scopeLabel,
      });

      const modeInfo = summaryModes.find((m) => m.mode === mode);
      const nowIso = new Date().toISOString();
      const newSummary: SavedSummary = {
        id: createStableId('sum'),
        mode,
        title: modeInfo?.label ?? 'Summary',
        scopeLabel: scopePayload.scopeLabel,
        content: result.content,
        createdAt: nowIso,
        updatedAt: nowIso,
        model: result.model,
      };

      const nextSummaries = [newSummary, ...material.summaries];
      await persistUpdate({ summaries: nextSummaries });
      setActiveSummaryId(newSummary.id);
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : 'Could not generate summary right now.'
      );
    } finally {
      setGeneratingMode(null);
    }
  };

  const handleSaveEditedSummary = async () => {
    if (!activeSummary || editingSummaryText === null) return;
    const nowIso = new Date().toISOString();
    const updatedSummaries = material.summaries.map((s) =>
      s.id === activeSummary.id
        ? { ...s, content: editingSummaryText.trim(), updatedAt: nowIso, isEdited: true }
        : s
    );
    await persistUpdate({ summaries: updatedSummaries });
    setEditingSummaryText(null);
    setIntegrationBanner('Summary edits saved to your Study Library.');
  };

  const handleCopySummary = async (summary: SavedSummary) => {
    try {
      await navigator.clipboard.writeText(summary.content);
      setCopiedSummaryId(summary.id);
      setTimeout(() => setCopiedSummaryId(null), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  // StudySprint Integration: Save Summary -> Study Journal
  const handleSaveToJournal = (summary: SavedSummary) => {
    addJournalEntry({
      date: todayStr,
      title: `${material.title} — ${summary.title}`,
      subject: material.subject || 'General Study',
      reflection: `Generated from AI Study Library (${material.fileName || 'Document'} · ${summary.scopeLabel}).`,
      understoodTopics: summary.title,
      difficultTopics: material.examLink ? `Upcoming exam: ${material.examLink.examName} (${material.examLink.examDate})` : '',
      revisionNotes: summary.content,
    });
  };

  // StudySprint Integration: Focus Sprint & Revision Reminder
  const handleStartFocusSprint = () => {
    setFocusSubject(material.subject || 'General Study');
    navigate('focus', { prefillSubject: material.subject || 'General Study' });
  };

  const handleLogRevisionSession = () => {
    navigate('log', { prefillSubject: material.subject || 'General Study' });
  };

  // Persist curated Flashcard Deck & Knowledge Profile to IndexedDB
  const handleSaveFlashcardDeck = async (
    nextCards: LibraryFlashcard[],
    nextProfile?: ExtractedKnowledgeProfile | null
  ) => {
    await persistUpdate({
      flashcards: nextCards,
      ...(nextProfile !== undefined ? { knowledgeProfile: nextProfile } : {}),
    });
  };

  // Interactive Grounded Chat
  const handleSendChat = async (questionOverride?: string) => {
    const q = (questionOverride ?? chatInput).trim();
    if (!q || chatLoading) return;
    setChatError(null);

    if (scopePayload.error || !scopePayload.text) {
      setChatError(scopePayload.error ?? 'No readable source text in selected scope.');
      return;
    }

    const userMsg: LibraryChatMessage = {
      id: createStableId('msg'),
      role: 'user',
      content: q,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...material.chatHistory, userMsg];
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await requestAiChat({
        title: material.title,
        kind: material.kind,
        sourceText: scopePayload.text,
        question: q,
        history: nextHistory.map((m) => ({
          role: m.role,
          content: m.role === 'user' ? m.content : m.fromSource || m.content,
        })),
      });

      const aiMsg: LibraryChatMessage = {
        id: createStableId('msg'),
        role: 'assistant',
        content: res.fromSource,
        fromSource: res.fromSource,
        additionalExplanation: res.additionalExplanation,
        references: res.references,
        notFoundInSource: res.notFoundInSource,
        timestamp: new Date().toISOString(),
      };

      await persistUpdate({ chatHistory: [...nextHistory, aiMsg] });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Could not reach AI chat.');
    } finally {
      setChatLoading(false);
    }
  };

  const toggleChapter = (id: string) => {
    setSelectedChapterIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Workspace Header */}
      <div className="scroll-mt-20 rounded-[26px] liquid-glass-strong p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBack}
              className="scroll-mt-20 inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#C8B6FF] hover:text-[#F5F1E8] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to AI Study Library</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8B6FF]/35 bg-[#8B5CF6]/18 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#C8B6FF]">
                <FileText className="h-3 w-3" />
                <span>{material.fileFormat?.toUpperCase() || 'DOC'}</span>
              </span>

              <span className="rounded-lg border border-[#FF7A3D]/35 bg-[#FF7A3D]/12 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF7A3D]">
                {material.subject}
              </span>

              {examCountdown && (
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold ${
                    examCountdown.urgency === 'urgent'
                      ? 'border border-[#FF5470]/45 bg-[#FF5470]/18 text-[#FF5470]'
                      : 'border border-[#D8F078]/35 bg-[#D8F078]/12 text-[#D8F078]'
                  }`}
                >
                  <Calendar className="h-3 w-3" />
                  <span>{examCountdown.label}</span>
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F1E8] break-words">
              {material.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[#C8B6FF]/72">
              <span>{material.wordCount.toLocaleString()} words</span>
              <span>{material.sections.length} sections</span>
              {material.pageCount ? <span>{material.pageCount} pages</span> : null}
              {material.slideCount ? <span>{material.slideCount} slides</span> : null}
              {material.fileSizeBytes ? <span>{formatFileSize(material.fileSizeBytes)}</span> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditingMeta((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#C8B6FF]/25 px-3 py-1.5 font-mono text-[11px] text-[#C8B6FF] hover:bg-white/8 transition-colors"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Link Subject / Exam</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label="Delete material"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#FF5470]/30 px-3 py-1.5 font-mono text-[11px] text-[#FF5470] hover:bg-[#FF5470]/12 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-[#FF5470]/50 bg-[#FF5470]/15 px-3 py-1.5">
                <span className="font-mono text-[11px] text-[#F5F1E8]">Delete file &amp; notes?</span>
                <button
                  type="button"
                  onClick={() => onMaterialDeleted(material.id)}
                  className="rounded-lg bg-[#FF5470] px-2.5 py-1 font-mono text-[11px] font-bold text-[#0B0A12]"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="font-mono text-[11px] text-[#C8B6FF]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Inline Subject & Exam Link Editor */}
        {editingMeta && (
          <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-[#C8B6FF]/20 bg-[#0B0A12]/70 p-4 sm:grid-cols-4">
            <input
              type="text"
              list="workspace-subjects-list"
              value={metaSubject}
              onChange={(e) => setMetaSubject(e.target.value)}
              placeholder="Subject name"
              className="rounded-xl border border-[#C8B6FF]/20 bg-[#0B0A12] px-3 py-2 text-sm text-[#F5F1E8]"
            />
            <datalist id="workspace-subjects-list">
              {knownSubjects.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <input
              type="text"
              value={metaExamName}
              onChange={(e) => setMetaExamName(e.target.value)}
              placeholder="Exam name (optional)"
              className="rounded-xl border border-[#C8B6FF]/20 bg-[#0B0A12] px-3 py-2 text-sm text-[#F5F1E8]"
            />
            <input
              type="date"
              value={metaExamDate}
              onChange={(e) => setMetaExamDate(e.target.value)}
              className="rounded-xl border border-[#C8B6FF]/20 bg-[#0B0A12] px-3 py-2 text-sm text-[#F5F1E8]"
            />
            <button
              type="button"
              onClick={() => void handleSaveMetaLink()}
              className="liquid-btn rounded-xl px-4 py-2 font-mono text-xs font-bold uppercase"
            >
              Save Link
            </button>
          </div>
        )}

        {/* Quick StudySprint Integration Bar */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#C8B6FF]/12 pt-4">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C8B6FF]/60 mr-1">
            StudySprint Workflow:
          </span>
          <button
            type="button"
            onClick={handleStartFocusSprint}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF7A3D]/35 bg-[#FF7A3D]/12 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#FF7A3D] hover:bg-[#FF7A3D]/22 transition-colors"
          >
            <Timer className="h-3.5 w-3.5" />
            <span>Start Focus Sprint</span>
          </button>
          <button
            type="button"
            onClick={handleLogRevisionSession}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8F078]/35 bg-[#D8F078]/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#D8F078] hover:bg-[#D8F078]/20 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Log Study / Trigger Revision</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('revision')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8B6FF]/25 px-3 py-1.5 font-mono text-[11px] text-[#C8B6FF] hover:bg-white/8 transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Open Revision Queue</span>
          </button>
        </div>

        {integrationBanner && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#D8F078]/35 bg-[#D8F078]/10 px-3.5 py-2 text-xs text-[#D8F078]">
            <span>{integrationBanner}</span>
            <button
              type="button"
              onClick={() => setIntegrationBanner(null)}
              className="font-mono text-[10px] uppercase underline"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Scanned PDF Detection & Optional OCR Banner */}
      {material.isScannedPdf && !material.ocrCompleted && (
        <div className="rounded-[24px] border border-[#FF7A3D]/45 bg-[#FF7A3D]/10 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF7A3D]" />
              <div>
                <h3 className="font-display text-base font-bold text-[#F5F1E8]">
                  Scanned PDF Detected — Selectable Text Missing
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#F5F1E8]/80">
                  This PDF appears to contain scanned page images rather than embedded text.
                  StudySprint will not invent a summary from unreadable pages. You can run optional
                  Gemini Vision OCR below (up to 6 pages) or upload a PDF with selectable text.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={ocrLoading || !aiConfigured}
              onClick={() => void handleRunOcr()}
              className="liquid-btn inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-2xl px-4 py-2 font-mono text-xs font-bold uppercase disabled:opacity-45"
            >
              {ocrLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Running OCR…</span>
                </>
              ) : (
                <>
                  <ScanText className="h-4 w-4" />
                  <span>Run Gemini OCR</span>
                </>
              )}
            </button>
          </div>
          {ocrStatus && <p className="mt-3 font-mono text-xs text-[#D8F078]">{ocrStatus}</p>}
          {ocrError && <p className="mt-3 font-mono text-xs text-[#FF5470]">{ocrError}</p>}
        </div>
      )}

      {/* Selection Scope Controls (Documents & Books) */}
      {!material.isScannedPdf && (
        <div className="rounded-[24px] liquid-glass p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8B6FF]">
                Source Scope for Summarisation, Flashcards &amp; Chat
              </h2>
              <p className="mt-0.5 text-xs text-[#F5F1E8]/68">
                Active scope: <strong className="text-[#F5F1E8]">{scopePayload.scopeLabel}</strong>{' '}
                ({scopePayload.charCount.toLocaleString()} chars)
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'entire', label: 'Entire document' },
                  { id: 'chapters', label: 'Specific chapters' },
                  ...(material.pages && material.pages.length > 0
                    ? [{ id: 'pages' as const, label: 'Selected pages' }]
                    : []),
                  { id: 'selection', label: 'Selected text' },
                ] as Array<{ id: DocumentScopeType; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScopeType(opt.id)}
                  className={`rounded-xl px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                    scopeType === opt.id
                      ? 'bg-[#FF7A3D] text-[#0B0A12]'
                      : 'border border-[#C8B6FF]/20 text-[#C8B6FF]/80 hover:bg-white/6'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {scopeType === 'chapters' && (
            <div className="flex flex-wrap gap-2 pt-1">
              {material.sections.map((sec) => {
                const checked = selectedChapterIds.includes(sec.id);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => toggleChapter(sec.id)}
                    className={`rounded-xl border px-3 py-1.5 text-left text-xs transition-colors ${
                      checked
                        ? 'border-[#D8F078]/55 bg-[#D8F078]/14 text-[#F5F1E8]'
                        : 'border-[#C8B6FF]/18 bg-[#0B0A12]/50 text-[#C8B6FF]/72 hover:border-[#C8B6FF]/40'
                    }`}
                  >
                    <span className="font-mono text-[10px] mr-1.5 text-[#D8F078]">
                      {checked ? '✓' : '+'}
                    </span>
                    {sec.title}
                  </button>
                );
              })}
            </div>
          )}

          {scopeType === 'pages' && material.pageCount && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="flex items-center gap-2 font-mono text-xs text-[#C8B6FF]">
                <span>From page</span>
                <input
                  type="number"
                  min={1}
                  max={material.pageCount}
                  value={pageStart}
                  onChange={(e) => setPageStart(Number(e.target.value) || 1)}
                  className="w-20 rounded-xl border border-[#C8B6FF]/25 bg-[#0B0A12] px-3 py-1.5 text-sm text-[#F5F1E8]"
                />
              </label>
              <label className="flex items-center gap-2 font-mono text-xs text-[#C8B6FF]">
                <span>to page</span>
                <input
                  type="number"
                  min={1}
                  max={material.pageCount}
                  value={pageEnd}
                  onChange={(e) => setPageEnd(Number(e.target.value) || material.pageCount || 1)}
                  className="w-20 rounded-xl border border-[#C8B6FF]/25 bg-[#0B0A12] px-3 py-1.5 text-sm text-[#F5F1E8]"
                />
              </label>
              <span className="font-mono text-xs text-[#C8B6FF]/60">
                of {material.pageCount} total pages
              </span>
            </div>
          )}

          {scopeType === 'selection' && (
            <textarea
              rows={4}
              value={selectedPassage}
              onChange={(e) => setSelectedPassage(e.target.value)}
              placeholder="Paste any specific passage or paragraph from the document to summarise or ask AI about…"
              className="w-full rounded-2xl border border-[#C8B6FF]/20 bg-[#0B0A12]/80 p-3 text-xs leading-relaxed text-[#F5F1E8] placeholder:text-[#C8B6FF]/35 focus:border-[#FF7A3D] focus:outline-none"
            />
          )}
        </div>
      )}

      {/* Workspace Feature Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#C8B6FF]/14 pb-3">
        {(
          [
            {
              id: 'summaries',
              label: `AI Summaries (${material.summaries.length})`,
              icon: Sparkles,
            },
            {
              id: 'flashcards',
              label: `Flashcards (${material.flashcards.length})`,
              icon: Layers,
            },
            {
              id: 'chat',
              label: `Ask AI About Material (${material.chatHistory.length})`,
              icon: MessageSquare,
            },
            {
              id: 'source',
              label: 'Source Reader',
              icon: BookOpen,
            },
          ] as Array<{
            id: WorkspaceTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`workspace-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-2xl px-4 py-2 font-mono text-xs font-semibold transition-all ${
                active
                  ? 'bg-gradient-to-r from-[#FF7A3D] to-[#FF5470] text-[#0B0A12] font-bold shadow-lg'
                  : 'liquid-glass text-[#F5F1E8]/80 hover:text-[#F5F1E8]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: AI SUMMARIES                                                   */}
      {/* ===================================================================== */}
      {activeTab === 'summaries' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Summary Mode Buttons + Saved Summaries History */}
          <div className="lg:col-span-4 space-y-5">
            <div className="rounded-[24px] liquid-glass p-5 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C8B6FF]/75">
                Generate Grounded Summary
              </p>
              <div className="space-y-2">
                {summaryModes.map((m) => {
                  const isBusy = generatingMode === m.mode;
                  return (
                    <button
                      key={m.mode}
                      type="button"
                      disabled={generatingMode !== null || Boolean(material.isScannedPdf)}
                      data-testid={`summary-mode-${m.mode}`}
                      onClick={() => void handleGenerateSummary(m.mode)}
                      className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-[#C8B6FF]/18 bg-[#0B0A12]/60 px-4 py-3 text-left transition-all hover:border-[#FF7A3D]/60 hover:bg-[#FF7A3D]/10 disabled:opacity-45"
                    >
                      <div>
                        <p className="font-display text-sm font-bold text-[#F5F1E8] group-hover:text-[#FF7A3D] transition-colors">
                          {m.label}
                        </p>
                        <p className="text-[11px] text-[#C8B6FF]/68">{m.desc}</p>
                      </div>
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#FF7A3D]" />
                      ) : (
                        <Sparkles className="h-4 w-4 shrink-0 text-[#C8B6FF]/60 group-hover:text-[#FF7A3D]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {summaryError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FF5470]/45 bg-[#FF5470]/12 p-3 text-xs text-[#F5F1E8]"
                >
                  {summaryError}
                </div>
              )}
            </div>

            {material.summaries.length > 0 && (
              <div className="rounded-[24px] liquid-glass p-5 space-y-2.5">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C8B6FF]/75">
                  Saved Summaries ({material.summaries.length})
                </p>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {material.summaries.map((sum) => {
                    const selected = activeSummary?.id === sum.id;
                    return (
                      <button
                        key={sum.id}
                        type="button"
                        onClick={() => {
                          setActiveSummaryId(sum.id);
                          setEditingSummaryText(null);
                        }}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                          selected
                            ? 'border-[#C8B6FF]/55 bg-[#8B5CF6]/18 text-[#F5F1E8]'
                            : 'border-[#C8B6FF]/14 bg-[#0B0A12]/45 text-[#C8B6FF]/80 hover:border-[#C8B6FF]/35'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#F5F1E8]">{sum.title}</p>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-[#C8B6FF]/65">
                          {sum.scopeLabel} {sum.isEdited ? '· Edited' : ''}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Active Summary Output / Editor */}
          <div className="lg:col-span-8">
            <div className="min-h-[420px] rounded-[26px] liquid-glass-strong p-6">
              {generatingMode ? (
                <div className="flex min-h-[340px] flex-col items-center justify-center text-center space-y-4">
                  <div className="relative flex h-16 w-16 items-center justify-center">
                    <span className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#8B5CF6] via-[#FF5470] to-[#FF7A3D] opacity-40 blur-lg animate-pulse" />
                    <Loader2 className="relative h-8 w-8 animate-spin text-[#F5F1E8]" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-extrabold text-[#F5F1E8]">
                      Synthesising from your source material…
                    </h3>
                    <p className="font-mono text-xs text-[#C8B6FF]/75">
                      Reading {scopePayload.scopeLabel} · Grounded Gemini analysis
                    </p>
                  </div>
                </div>
              ) : activeSummary ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#C8B6FF]/15 pb-4">
                    <div>
                      <h3 className="font-display text-xl font-extrabold text-[#F5F1E8]">
                        {activeSummary.title}
                      </h3>
                      <p className="mt-0.5 font-mono text-[11px] text-[#C8B6FF]/70">
                        Scope: {activeSummary.scopeLabel} · Model: {activeSummary.model}
                        {activeSummary.isEdited ? ' · Edited by you' : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopySummary(activeSummary)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8B6FF]/25 px-3 py-1.5 font-mono text-[11px] text-[#C8B6FF] hover:bg-white/8"
                      >
                        {copiedSummaryId === activeSummary.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#D8F078]" />
                            <span className="text-[#D8F078]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      {editingSummaryText === null ? (
                        <button
                          type="button"
                          onClick={() => setEditingSummaryText(activeSummary.content)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8B6FF]/25 px-3 py-1.5 font-mono text-[11px] text-[#C8B6FF] hover:bg-white/8"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleSaveEditedSummary()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#D8F078] px-3 py-1.5 font-mono text-[11px] font-bold text-[#0B0A12]"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>Save Edits</span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid="save-summary-to-journal-btn"
                        onClick={() => handleSaveToJournal(activeSummary)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8F078]/40 bg-[#D8F078]/12 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#D8F078] hover:bg-[#D8F078]/22"
                      >
                        <BookMarked className="h-3.5 w-3.5" />
                        <span>Save to Study Journal</span>
                      </button>
                    </div>
                  </div>

                  {editingSummaryText !== null ? (
                    <textarea
                      rows={16}
                      value={editingSummaryText}
                      onChange={(e) => setEditingSummaryText(e.target.value)}
                      className="w-full rounded-2xl border border-[#C8B6FF]/28 bg-[#0B0A12]/90 p-4 font-mono text-xs leading-relaxed text-[#F5F1E8] focus:border-[#D8F078] focus:outline-none"
                    />
                  ) : (
                    <div data-testid="summary-output-content">
                      <MarkdownDisplay content={activeSummary.content} />
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex min-h-[340px] flex-col items-center justify-center text-center space-y-3">
                  <Sparkles className="h-10 w-10 text-[#C8B6FF]/55" />
                  <h3 className="font-display text-lg font-bold text-[#F5F1E8]">
                    Choose a summary mode to begin
                  </h3>
                  <p className="max-w-md text-sm text-[#F5F1E8]/68">
                    Every summary is generated directly from the extracted document text and
                    automatically saved to your local Study Library.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: KNOWLEDGE-FIRST FLASHCARDS STUDIO                              */}
      {/* ===================================================================== */}
      {activeTab === 'flashcards' && (
        <FlashcardsStudio
          material={material}
          sourceText={scopePayload.text}
          scopeLabel={scopePayload.scopeLabel}
          scopeError={scopePayload.error}
          disabled={Boolean(material.isScannedPdf)}
          onSaveDeck={handleSaveFlashcardDeck}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 3: ASK AI ABOUT THIS MATERIAL (GROUNDED CHAT)                     */}
      {/* ===================================================================== */}
      {activeTab === 'chat' && (
        <div className="rounded-[26px] liquid-glass-strong p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8B6FF]/14 pb-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#F5F1E8]">
                Ask AI About This Material
              </h2>
              <p className="text-xs text-[#C8B6FF]/75">
                Answers are grounded first in your selected source ({scopePayload.scopeLabel}). Extra
                explanations are always labelled separately.
              </p>
            </div>
          </div>

          {/* Quick Study Prompt Suggestions */}
          <div className="flex flex-wrap gap-2">
            {[
              'Explain the hardest concept in simpler words',
              'Give concrete examples from this material',
              'Compare the main ideas or terms covered here',
              'What are the most likely exam questions from this?',
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={chatLoading}
                onClick={() => void handleSendChat(prompt)}
                className="rounded-xl border border-[#C8B6FF]/22 bg-[#0B0A12]/60 px-3 py-1.5 text-xs text-[#C8B6FF] hover:border-[#FF7A3D]/55 hover:text-[#F5F1E8] transition-colors disabled:opacity-45"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Thread */}
          <div
            data-testid="material-chat-thread"
            className="max-h-[440px] space-y-4 overflow-y-auto pr-1"
          >
            {material.chatHistory.length === 0 ? (
              <div className="rounded-2xl border border-[#C8B6FF]/12 bg-[#0B0A12]/45 p-6 text-center text-sm text-[#C8B6FF]/72">
                Ask any question about <strong className="text-[#F5F1E8]">{material.title}</strong>
                — request simpler explanations, comparisons, examples, or ask about a specific page
                or chapter.
              </div>
            ) : (
              material.chatHistory.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#FF7A3D] to-[#FF5470] px-4 py-3 text-sm font-medium text-[#0B0A12]">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="space-y-2.5 max-w-[92%]">
                    {/* Primary Grounded Source Answer */}
                    <div
                      className={`rounded-2xl rounded-tl-sm border p-4 ${
                        msg.notFoundInSource
                          ? 'border-[#FF7A3D]/40 bg-[#FF7A3D]/10'
                          : 'border-[#C8B6FF]/28 bg-[#0B0A12]/75'
                      }`}
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                            msg.notFoundInSource ? 'text-[#FF7A3D]' : 'text-[#D8F078]'
                          }`}
                        >
                          {msg.notFoundInSource
                            ? 'Not Found in Source Material'
                            : 'Grounded in Source Material'}
                        </span>
                        {msg.references && msg.references.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.references.map((ref, idx) => (
                              <span
                                key={idx}
                                className="rounded-md border border-[#C8B6FF]/30 bg-[#8B5CF6]/18 px-2 py-0.5 font-mono text-[10px] text-[#C8B6FF]"
                              >
                                {ref}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <MarkdownDisplay content={msg.fromSource || msg.content} />
                    </div>

                    {/* Clearly Separated Additional Explanation */}
                    {msg.additionalExplanation && msg.additionalExplanation.trim().length > 0 && (
                      <div className="rounded-2xl border border-[#C8B6FF]/16 bg-[#8B5CF6]/10 p-4">
                        <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#C8B6FF]">
                          Additional Study Explanation (Outside Source)
                        </p>
                        <MarkdownDisplay content={msg.additionalExplanation} />
                      </div>
                    )}
                  </div>
                )
              )
            )}
            {chatLoading && (
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#C8B6FF]/20 bg-[#0B0A12]/60 px-4 py-3 font-mono text-xs text-[#C8B6FF]">
                <Loader2 className="h-4 w-4 animate-spin text-[#FF7A3D]" />
                <span>Checking source references…</span>
              </div>
            )}
          </div>

          {chatError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FF5470]/45 bg-[#FF5470]/12 p-3 text-xs text-[#F5F1E8]"
            >
              {chatError}
            </div>
          )}

          {/* Chat Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendChat();
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="text"
              data-testid="material-chat-input"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask a question about this document…"
              className="flex-1 rounded-2xl border border-[#C8B6FF]/22 bg-[#0B0A12]/80 px-4 py-3 text-sm text-[#F5F1E8] placeholder:text-[#C8B6FF]/40 focus:border-[#FF7A3D] focus:outline-none"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim() || Boolean(material.isScannedPdf)}
              data-testid="material-chat-send"
              className="liquid-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-5 py-2.5 font-mono text-xs font-bold uppercase disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
              <span>Ask AI</span>
            </button>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: SOURCE READER                                                  */}
      {/* ===================================================================== */}
      {activeTab === 'source' && (
        <div className="space-y-4">
          <div className="space-y-4">
            {material.sections.map((sec) => (
              <div key={sec.id} className="rounded-[22px] liquid-glass p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C8B6FF]/12 pb-2.5">
                  <h3 className="font-display text-base font-bold text-[#F5F1E8]">
                    {sec.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setScopeType('chapters');
                      setSelectedChapterIds([sec.id]);
                      setActiveTab('summaries');
                    }}
                    className="rounded-xl border border-[#FF7A3D]/35 bg-[#FF7A3D]/12 px-3 py-1 font-mono text-[10px] font-semibold uppercase text-[#FF7A3D] hover:bg-[#FF7A3D]/22"
                  >
                    Target This Section
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#F5F1E8]/80 max-h-60 overflow-y-auto pr-1">
                  {sec.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
