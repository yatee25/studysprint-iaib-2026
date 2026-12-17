import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  FileText,
  FolderOpen,
  Layers,
  MessageSquare,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { DocumentUploadPanel } from '../components/library/DocumentUploadPanel';
import { MaterialWorkspace } from '../components/library/MaterialWorkspace';
import { useStudy } from '../context/StudyContext';
import { LibraryMaterial } from '../types/study';
import { fetchAiStatus } from '../utils/aiLibraryClient';
import { computeExamCountdown } from '../utils/documentLogic';
import {
  deleteLibraryMaterial,
  getAllLibraryMaterials,
  saveLibraryMaterial,
} from '../utils/libraryDb';

export function StudyLibraryPage() {
  const { knownSubjects, todayStr } = useStudy();

  const [materials, setMaterials] = useState<LibraryMaterial[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [openedMaterialId, setOpenedMaterialId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubject, setFilterSubject] = useState<string>('all');

  const [aiStatus, setAiStatus] = useState<{ configured: boolean; model: string }>({
    configured: true,
    model: 'gemini-4-hydrogen',
  });

  useEffect(() => {
    let active = true;
    void (async () => {
      const [loaded, status] = await Promise.all([getAllLibraryMaterials(), fetchAiStatus()]);
      if (!active) return;
      setMaterials(loaded.filter((m) => m.kind === 'document'));
      setAiStatus(status);
      setLoadingLibrary(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const openedMaterial = useMemo(
    () => materials.find((m) => m.id === openedMaterialId) ?? null,
    [materials, openedMaterialId]
  );

  const allSubjectsInLibrary = useMemo(() => {
    const set = new Set<string>();
    materials.forEach((m) => {
      if (m.subject) set.add(m.subject);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((item) => {
      if (filterSubject !== 'all' && item.subject !== filterSubject) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        (item.fileName ?? '').toLowerCase().includes(q) ||
        (item.examLink?.examName ?? '').toLowerCase().includes(q)
      );
    });
  }, [materials, searchQuery, filterSubject]);

  const continueLearningItem = materials[0] ?? null;
  const recentlyStudiedItems = materials.slice(0, 4);

  const handleOpenMaterial = async (item: LibraryMaterial) => {
    const nowIso = new Date().toISOString();
    const touched: LibraryMaterial = { ...item, lastOpenedAt: nowIso };
    await saveLibraryMaterial(touched);
    setMaterials((prev) => [touched, ...prev.filter((m) => m.id !== item.id)]);
    setOpenedMaterialId(item.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMaterialCreated = (created: LibraryMaterial) => {
    setMaterials((prev) => [created, ...prev.filter((m) => m.id !== created.id)]);
    setOpenedMaterialId(created.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMaterialUpdated = (updated: LibraryMaterial) => {
    setMaterials((prev) => [updated, ...prev.filter((m) => m.id !== updated.id)]);
  };

  const handleDeleteMaterial = async (id: string) => {
    await deleteLibraryMaterial(id);
    setMaterials((prev) => prev.filter((m) => m.id !== id));
    if (openedMaterialId === id) {
      setOpenedMaterialId(null);
    }
  };

  if (openedMaterial) {
    return (
      <MaterialWorkspace
        material={openedMaterial}
        aiConfigured={aiStatus.configured}
        onBack={() => setOpenedMaterialId(null)}
        onMaterialUpdated={handleMaterialUpdated}
        onMaterialDeleted={(id) => void handleDeleteMaterial(id)}
      />
    );
  }

  return (
    <div className="space-y-8 pb-8">
      {/* Editorial Hero Header */}
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#C8B6FF]">
            04 · Grounded Knowledge Studio
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#F5F1E8]">
            AI Study Library
          </h1>
          <p className="max-w-2xl text-sm sm:text-base text-[#F5F1E8]/74">
            Upload books, slides, and notes to generate grounded summaries, exam revision notes,
            flashcards, and source-cited Q&amp;A.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="rounded-2xl liquid-glass px-4 py-2.5 text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C8B6FF]/65">
              Saved Materials
            </p>
            <p className="font-mono text-lg font-bold tabular-nums text-[#F5F1E8]">
              {materials.length}
            </p>
          </div>
        </div>
      </header>

      {/* Transparent AI Availability Notice (only when GEMINI_API_KEY is missing on server) */}
      {!aiStatus.configured && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[#FF7A3D]/40 bg-[#FF7A3D]/10 px-5 py-4 text-sm text-[#F5F1E8]"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF7A3D]" />
          <div>
            <p className="font-semibold text-[#FF7A3D]">
              Gemini API Key Not Configured on Server
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#F5F1E8]/80">
              You can upload documents, extract text, and organise chapters right now. To run live
              AI summaries, flashcards, OCR, and Q&amp;A, add{' '}
              <code className="font-mono text-[#C8B6FF]">GEMINI_API_KEY</code> in your server
              environment variables.
            </p>
          </div>
        </div>
      )}

      {/* Continue Learning & Recently Studied Strip */}
      {continueLearningItem && (
        <section aria-label="Continue learning" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Continue Learning Highlight */}
          <div className="min-w-0 lg:col-span-7 rounded-[28px] liquid-glass-strong p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#D8F078]/15 border border-[#D8F078]/35 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D8F078]">
                  <Sparkles className="h-3 w-3" />
                  <span>Continue Learning</span>
                </span>
                <span className="rounded-lg border border-[#FF7A3D]/35 bg-[#FF7A3D]/12 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-[#FF7A3D]">
                  {continueLearningItem.subject}
                </span>
                {computeExamCountdown(continueLearningItem.examLink, todayStr) && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#C8B6FF]/30 bg-[#8B5CF6]/16 px-2.5 py-1 font-mono text-[10px] text-[#C8B6FF]">
                    <Calendar className="h-3 w-3" />
                    <span>
                      {computeExamCountdown(continueLearningItem.examLink, todayStr)?.label}
                    </span>
                  </span>
                )}
              </div>

              <h2 className="font-display text-2xl font-extrabold text-[#F5F1E8] line-clamp-2">
                {continueLearningItem.title}
              </h2>

              <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-[#C8B6FF]/75">
                <span>{continueLearningItem.wordCount.toLocaleString()} words</span>
                <span>{continueLearningItem.summaries.length} summaries</span>
                <span>{continueLearningItem.flashcards.length} flashcards</span>
                <span>{continueLearningItem.chatHistory.length} Q&amp;A messages</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#C8B6FF]/12">
              <span className="font-mono text-[11px] text-[#C8B6FF]/60">
                {continueLearningItem.fileFormat?.toUpperCase()} · {continueLearningItem.fileName}
              </span>
              <button
                type="button"
                onClick={() => void handleOpenMaterial(continueLearningItem)}
                className="liquid-btn inline-flex min-h-[42px] items-center gap-2 rounded-2xl px-5 py-2 font-mono text-xs font-bold uppercase tracking-wider"
              >
                <span>Resume Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Recently Studied List */}
          <div className="min-w-0 lg:col-span-5 rounded-[28px] liquid-glass p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8B6FF]">
                <Clock className="h-3.5 w-3.5 text-[#FF7A3D]" />
                <span>Recently Studied</span>
              </p>
              <span className="font-mono text-[10px] text-[#C8B6FF]/55">
                {recentlyStudiedItems.length} recent
              </span>
            </div>
            <div className="space-y-2">
              {recentlyStudiedItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleOpenMaterial(item)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#C8B6FF]/14 bg-[#0B0A12]/55 px-3.5 py-2.5 text-left transition-colors hover:border-[#FF7A3D]/50 hover:bg-[#FF7A3D]/8"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-[#C8B6FF]" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#F5F1E8]">{item.title}</p>
                      <p className="truncate font-mono text-[10px] text-[#C8B6FF]/65">
                        {item.subject} · {item.summaries.length} summaries
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C8B6FF]/55" />
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Uploaded Materials Section */}
      <section className="rounded-[28px] liquid-glass-strong p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C8B6FF]/14 pb-4">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#F5F1E8]">
            <Upload className="h-4 w-4 text-[#FF7A3D]" />
            <span>Uploaded Materials</span>
          </div>

          <span className="font-mono text-[11px] text-[#C8B6FF]/65">
            PDF · DOCX · PPTX · TXT · Markdown
          </span>
        </div>

        <DocumentUploadPanel
          knownSubjects={knownSubjects}
          onMaterialCreated={handleMaterialCreated}
        />
      </section>

      {/* Saved Study Library Grid (Search, Filter, Open, Delete) */}
      <section aria-label="Saved study library" className="space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#F5F1E8]">
              Your Saved Materials
            </h2>
            <p className="text-xs text-[#C8B6FF]/72">
              Search, filter, reopen, or permanently remove uploaded documents, summaries,
              flashcards, and chats.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="relative min-w-0 w-full sm:w-auto sm:min-w-[220px] flex-1 sm:flex-none">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C8B6FF]/55" />
              <input
                type="search"
                data-testid="library-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, subject, exam…"
                className="w-full rounded-xl border border-[#C8B6FF]/22 bg-[#0B0A12]/80 py-2 pl-10 pr-3 text-xs text-[#F5F1E8] placeholder:text-[#C8B6FF]/40 focus:border-[#FF7A3D] focus:outline-none"
              />
            </div>

            {allSubjectsInLibrary.length > 0 && (
              <select
                aria-label="Filter by subject"
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                className="rounded-xl border border-[#C8B6FF]/22 bg-[#0B0A12]/80 px-3 py-2 font-mono text-xs text-[#F5F1E8]"
              >
                <option value="all">All Subjects</option>
                {allSubjectsInLibrary.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {loadingLibrary ? (
          <div className="rounded-[24px] liquid-glass p-10 text-center font-mono text-xs text-[#C8B6FF]/70">
            Loading your local AI Study Library…
          </div>
        ) : filteredMaterials.length === 0 ? (
          <div className="rounded-[26px] liquid-glass p-10 text-center space-y-2.5">
            <FolderOpen className="mx-auto h-9 w-9 text-[#C8B6FF]/45" />
            <h3 className="font-display text-lg font-bold text-[#F5F1E8]">
              {materials.length === 0
                ? 'Your AI Study Library is empty'
                : 'No materials match your search or filter'}
            </h3>
            <p className="mx-auto max-w-md text-xs text-[#C8B6FF]/70">
              {materials.length === 0
                ? 'Upload a PDF, DOCX, PPTX, TXT, or Markdown study file above to start generating summaries, flashcards, and Q&A.'
                : 'Clear your search query or switch the subject filter to view all saved materials.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredMaterials.map((item) => {
              const countdown = computeExamCountdown(item.examLink, todayStr);
              return (
                <article
                  key={item.id}
                  data-testid={`library-card-${item.id}`}
                  className="group min-w-0 flex flex-col justify-between gap-4 rounded-[24px] liquid-glass p-5 transition-all hover:border-[#C8B6FF]/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#C8B6FF]/30 bg-[#8B5CF6]/16 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#C8B6FF]">
                          <FileText className="h-3 w-3" />
                          <span>{item.fileFormat?.toUpperCase() || 'DOC'}</span>
                        </span>
                        <span className="rounded-lg border border-[#FF7A3D]/30 bg-[#FF7A3D]/10 px-2 py-0.5 font-mono text-[10px] text-[#FF7A3D]">
                          {item.subject}
                        </span>
                        {countdown && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-[#D8F078]/30 bg-[#D8F078]/10 px-2 py-0.5 font-mono text-[10px] text-[#D8F078]">
                            <Calendar className="h-2.5 w-2.5" />
                            <span>{countdown.label}</span>
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        aria-label={`Delete ${item.title}`}
                        onClick={() => void handleDeleteMaterial(item.id)}
                        className="rounded-lg p-1.5 text-[#C8B6FF]/50 hover:bg-[#FF5470]/15 hover:text-[#FF5470] transition-colors"
                        title="Delete file and all saved summaries"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-start gap-3.5">
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-extrabold text-[#F5F1E8] line-clamp-2">
                          {item.title}
                        </h3>
                        <p className="mt-1 font-mono text-[11px] text-[#C8B6FF]/65">
                          {item.wordCount.toLocaleString()} words · {item.sections.length} section
                          {item.sections.length === 1 ? '' : 's'}
                          {item.pageCount ? ` · ${item.pageCount} pages` : ''}
                          {item.slideCount ? ` · ${item.slideCount} slides` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#C8B6FF]/75">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3 w-3 text-[#FF7A3D]" />
                        {item.summaries.length} summaries
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3 w-3 text-[#D8F078]" />
                        {item.flashcards.length} flashcards
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3 w-3 text-[#C8B6FF]" />
                        {item.chatHistory.length} chats
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-[#C8B6FF]/12 pt-3">
                    <span className="font-mono text-[10px] text-[#C8B6FF]/55">
                      {item.isScannedPdf && !item.ocrCompleted
                        ? 'Scanned PDF · OCR available'
                        : 'Ready for AI study'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleOpenMaterial(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8B6FF]/30 bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#F5F1E8] hover:border-[#FF7A3D] hover:text-[#FF7A3D] transition-colors"
                    >
                      <span>Open Material</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
