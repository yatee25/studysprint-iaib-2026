import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileText,
  FolderUp,
  Loader2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { ExamLink, LibraryMaterial } from '../../types/study';
import { extractDocumentFromFile, ExtractionProgress } from '../../utils/documentExtractors';
import { formatFileSize, validateUploadFile } from '../../utils/documentLogic';
import { saveLibraryMaterial } from '../../utils/libraryDb';
import { createStableId } from '../../utils/storage';

interface DocumentUploadPanelProps {
  knownSubjects: string[];
  onMaterialCreated: (material: LibraryMaterial) => void;
}

export function DocumentUploadPanel({
  knownSubjects,
  onMaterialCreated,
}: DocumentUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [subject, setSubject] = useState(knownSubjects[0] || 'General Study');
  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState('');

  const [activeFileMeta, setActiveFileMeta] = useState<{
    name: string;
    size: number;
    format: string;
  } | null>(null);
  const [progress, setProgress] = useState<ExtractionProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setStatusMessage(null);

    const validation = validateUploadFile(file);
    if (!validation.valid || !validation.format) {
      setError(validation.error ?? 'Unsupported file.');
      setActiveFileMeta({
        name: file.name,
        size: file.size,
        format: file.name.split('.').pop()?.toUpperCase() || 'UNKNOWN',
      });
      return;
    }

    setActiveFileMeta({
      name: file.name,
      size: file.size,
      format: validation.format.toUpperCase(),
    });
    setIsProcessing(true);
    setProgress({ percent: 5, stage: 'Validating file…' });

    try {
      const extracted = await extractDocumentFromFile(file, (p) => setProgress(p));

      if (!extracted.isScannedPdf && extracted.fullText.trim().length < 15) {
        throw new Error(
          'No readable text could be extracted from this file. Check that the file is not password-protected or blank.'
        );
      }

      const nowIso = new Date().toISOString();
      const examLink: ExamLink | null =
        examName.trim() && /^\d{4}-\d{2}-\d{2}$/.test(examDate)
          ? { examName: examName.trim(), examDate }
          : null;

      const material: LibraryMaterial = {
        id: createStableId('libdoc'),
        kind: 'document',
        title: extracted.title,
        subject: subject.trim() || 'General Study',
        examLink,
        fileName: extracted.fileName,
        fileFormat: extracted.fileFormat,
        fileSizeBytes: extracted.fileSizeBytes,
        hasRawFileBlob: true,
        pageCount: extracted.pageCount,
        slideCount: extracted.slideCount,
        isScannedPdf: extracted.isScannedPdf,
        ocrCompleted: false,
        pages: extracted.pages,
        sections: extracted.sections,
        fullText: extracted.fullText,
        wordCount: extracted.wordCount,
        charCount: extracted.charCount,
        summaries: [],
        flashcards: [],
        chatHistory: [],
        createdAt: nowIso,
        updatedAt: nowIso,
        lastOpenedAt: nowIso,
      };

      setProgress({ percent: 98, stage: 'Saving to local Study Library (IndexedDB)…' });
      await saveLibraryMaterial(material, file);

      setStatusMessage(
        extracted.isScannedPdf
          ? `"${extracted.fileName}" saved — scanned pages detected. Open it to run optional OCR.`
          : `"${extracted.fileName}" extracted (${extracted.wordCount.toLocaleString()} words across ${extracted.sections.length} section${extracted.sections.length === 1 ? '' : 's'}).`
      );
      setProgress({ percent: 100, stage: 'Ready in AI Study Library' });
      onMaterialCreated(material);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not extract readable text from this file. Please try another file.'
      );
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isProcessing) return;
    const dropped = e.dataTransfer.files?.[0];
    void handleFileSelected(dropped);
  };

  return (
    <div className="space-y-6">
      {/* Subject & Optional Exam Countdown Metadata */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label
            htmlFor="doc-subject-input"
            className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.14em] text-[#C8B6FF]/75"
          >
            Link to Subject
          </label>
          <input
            id="doc-subject-input"
            type="text"
            list="library-known-subjects"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Organic Chemistry"
            className="w-full rounded-2xl border border-[#C8B6FF]/20 bg-[#0B0A12]/70 px-4 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#C8B6FF]/35 focus:border-[#FF7A3D] focus:outline-none"
          />
          <datalist id="library-known-subjects">
            {knownSubjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>

        <div>
          <label
            htmlFor="doc-exam-name"
            className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.14em] text-[#C8B6FF]/75"
          >
            Upcoming Exam (Optional)
          </label>
          <input
            id="doc-exam-name"
            type="text"
            value={examName}
            onChange={(e) => setExamName(e.target.value)}
            placeholder="e.g. Midterm Exam"
            className="w-full rounded-2xl border border-[#C8B6FF]/20 bg-[#0B0A12]/70 px-4 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#C8B6FF]/35 focus:border-[#C8B6FF] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="doc-exam-date"
            className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#C8B6FF]/75"
          >
            <Calendar className="h-3.5 w-3.5 text-[#FF7A3D]" />
            <span>Exam Date (Optional)</span>
          </label>
          <input
            id="doc-exam-date"
            type="date"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
            className="w-full rounded-2xl border border-[#C8B6FF]/20 bg-[#0B0A12]/70 px-4 py-2.5 text-sm text-[#F5F1E8] focus:border-[#C8B6FF] focus:outline-none"
          />
        </div>
      </div>

      {/* Drag & Drop + File Browser Zone */}
      <div
        role="region"
        aria-label="Document upload dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          if (!isProcessing) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-[26px] border-2 border-dashed p-7 sm:p-10 text-center transition-all duration-200 ${
          isDragging
            ? 'border-[#FF7A3D] bg-[#FF7A3D]/10 scale-[1.005]'
            : 'border-[#C8B6FF]/28 bg-white/[0.02] hover:border-[#C8B6FF]/50'
        }`}
      >
        <input
          ref={fileInputRef}
          id="library-document-upload"
          data-testid="library-file-input"
          type="file"
          accept=".pdf,.docx,.pptx,.txt,.md,.markdown"
          className="sr-only"
          disabled={isProcessing}
          onChange={(e) => {
            void handleFileSelected(e.target.files?.[0]);
          }}
        />

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C8B6FF]/25 bg-gradient-to-br from-[#8B5CF6]/25 via-[#FF5470]/20 to-[#FF7A3D]/25 text-[#F5F1E8]">
          {isProcessing ? (
            <Loader2 className="h-7 w-7 animate-spin text-[#FF7A3D]" />
          ) : (
            <UploadCloud className="h-7 w-7 text-[#C8B6FF]" />
          )}
        </div>

        <h3 className="mt-4 font-display text-xl font-extrabold text-[#F5F1E8]">
          Drop a textbook, lecture slides, or notes
        </h3>
        <p className="mx-auto mt-2 max-w-xl text-sm text-[#F5F1E8]/72">
          Extracts real readable text, pages, slide numbers, and chapter headings locally in your
          browser before any AI summarisation. Supports{' '}
          <span className="font-mono text-[#C8B6FF]">PDF</span>,{' '}
          <span className="font-mono text-[#C8B6FF]">DOCX</span>,{' '}
          <span className="font-mono text-[#C8B6FF]">PPTX</span>,{' '}
          <span className="font-mono text-[#C8B6FF]">TXT</span>, and{' '}
          <span className="font-mono text-[#C8B6FF]">Markdown</span> (up to 25 MB).
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => fileInputRef.current?.click()}
            className="liquid-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-50"
          >
            <FolderUp className="h-4 w-4" />
            <span>{isProcessing ? 'Extracting…' : 'Browse Files'}</span>
          </button>
          <span className="font-mono text-[11px] text-[#C8B6FF]/60">
            Stored locally in IndexedDB · Delete anytime
          </span>
        </div>

        {/* Active Upload File Meta + Fluid Progress Bar */}
        {activeFileMeta && (
          <div className="mx-auto mt-6 max-w-lg rounded-2xl border border-[#C8B6FF]/20 bg-[#0B0A12]/80 p-4 text-left">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="h-5 w-5 shrink-0 text-[#FF7A3D]" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#F5F1E8]">
                    {activeFileMeta.name}
                  </p>
                  <p className="font-mono text-[11px] text-[#C8B6FF]/70">
                    {activeFileMeta.format} · {formatFileSize(activeFileMeta.size)}
                  </p>
                </div>
              </div>
              {progress && (
                <span className="font-mono text-xs font-bold tabular-nums text-[#D8F078]">
                  {progress.percent}%
                </span>
              )}
            </div>

            {progress && (
              <div className="mt-3 space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${progress.percent}%`,
                      background: 'linear-gradient(90deg, #8B5CF6 0%, #FF5470 55%, #FF7A3D 100%)',
                    }}
                  />
                </div>
                <p className="font-mono text-[11px] text-[#C8B6FF]/75">{progress.stage}</p>
              </div>
            )}
          </div>
        )}

        {/* Validation / Extraction Error */}
        {error && (
          <div
            role="alert"
            className="mx-auto mt-5 flex max-w-lg items-start gap-3 rounded-2xl border border-[#FF5470]/45 bg-[#FF5470]/12 p-4 text-left text-sm text-[#F5F1E8]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5470]" />
            <span>{error}</span>
          </div>
        )}

        {/* Extraction Success Status */}
        {statusMessage && !error && (
          <div
            role="status"
            className="mx-auto mt-5 flex max-w-lg items-start gap-3 rounded-2xl border border-[#D8F078]/40 bg-[#D8F078]/10 p-4 text-left text-sm text-[#F5F1E8]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D8F078]" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Transparency Note */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#C8B6FF]/15 bg-white/[0.02] px-4 py-3 text-xs text-[#C8B6FF]/75">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#C8B6FF]" />
        <p>
          <strong className="text-[#F5F1E8]">Grounded AI Privacy:</strong> Uploaded files stay on
          your device in local IndexedDB storage. Only the extracted text (or selected chapters /
          pages) is sent to StudySprint&apos;s server-side Gemini endpoint when you click a
          summarisation, flashcard, OCR, or Q&amp;A action.
        </p>
      </div>
    </div>
  );
}
