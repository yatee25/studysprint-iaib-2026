import {
  DocumentSelectionScope,
  ExamLink,
  LibraryMaterial,
  LibraryPage,
  LibrarySection,
  SupportedDocumentFormat,
} from '../types/study';
import { diffCalendarDays } from './dates';

export const MAX_UPLOAD_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
export const SUPPORTED_DOCUMENT_FORMATS: SupportedDocumentFormat[] = [
  'pdf',
  'docx',
  'pptx',
  'txt',
  'md',
];

export interface FileValidationResult {
  valid: boolean;
  format?: SupportedDocumentFormat;
  error?: string;
}

export function validateUploadFile(file: {
  name: string;
  size: number;
  type?: string;
}): FileValidationResult {
  if (!file || !file.name) {
    return { valid: false, error: 'Please choose a valid file to upload.' };
  }

  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const formatMap: Record<string, SupportedDocumentFormat> = {
    pdf: 'pdf',
    docx: 'docx',
    pptx: 'pptx',
    txt: 'txt',
    md: 'md',
    markdown: 'md',
  };

  const format = formatMap[ext];
  if (!format) {
    return {
      valid: false,
      error: `Unsupported file format ".${ext || 'unknown'}". Supported formats: PDF, DOCX, PPTX, TXT, and Markdown (.md).`,
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'The selected file is empty and contains no readable text.' };
  }

  if (file.size > MAX_UPLOAD_FILE_BYTES) {
    return {
      valid: false,
      error: `File exceeds the 25 MB upload limit (${formatFileSize(file.size)}). Try splitting the book or exporting smaller chapters.`,
    };
  }

  return { valid: true, format };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function detectScannedPdfPages(pages: LibraryPage[]): {
  isScanned: boolean;
  readablePages: number;
  totalPages: number;
  totalChars: number;
} {
  const totalPages = pages.length;
  if (totalPages === 0) {
    return { isScanned: false, readablePages: 0, totalPages: 0, totalChars: 0 };
  }
  const readablePages = pages.filter((p) => p.text.trim().length >= 30).length;
  const totalChars = pages.reduce((sum, p) => sum + p.text.trim().length, 0);
  const avgChars = totalChars / totalPages;
  const isScanned = totalChars < 40 || (readablePages === 0 && avgChars < 30);
  return { isScanned, readablePages, totalPages, totalChars };
}

const CHAPTER_HEADING_REGEX =
  /^(?:#{1,3}\s+(.+)|(?:chapter|unit|part|module|section|lecture)\s+(?:[0-9]+|[ivxlcdm]+)(?:\s*[:.\-–—]\s*(.*))?|\d{1,2}\.\s+[A-Z][^\n]{2,80})$/i;

export function splitPlainTextIntoSections(
  rawText: string,
  fallbackTitle = 'Document'
): LibrarySection[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const detected: Array<{ title: string; lines: string[] }> = [];
  let current: { title: string; lines: string[] } | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    const isHeading =
      trimmed.length > 0 &&
      trimmed.length <= 110 &&
      CHAPTER_HEADING_REGEX.test(trimmed);

    if (isHeading) {
      if (current && current.lines.join('\n').trim().length > 0) {
        detected.push(current);
      }
      const cleanTitle = trimmed.replace(/^#{1,3}\s+/, '').trim();
      current = { title: cleanTitle, lines: [] };
    } else {
      if (!current) {
        current = { title: `${fallbackTitle} — Overview`, lines: [] };
      }
      current.lines.push(line);
    }
  }

  if (current && current.lines.join('\n').trim().length > 0) {
    detected.push(current);
  }

  // If headings produced meaningful multi-section structure, return them preserving all text
  if (detected.length >= 2) {
    return detected.map((item, idx) => {
      const content = `${item.title}\n${item.lines.join('\n').trim()}`.trim();
      return {
        id: `sec-${idx + 1}`,
        index: idx + 1,
        title: item.title,
        content,
        charCount: content.length,
      };
    });
  }

  // Otherwise split large unheaded documents into clean ~4,000-character sections along paragraph breaks
  const TARGET_SECTION_CHARS = 4000;
  if (normalized.length <= TARGET_SECTION_CHARS) {
    return [
      {
        id: 'sec-1',
        index: 1,
        title: detected[0]?.title || fallbackTitle,
        content: normalized,
        charCount: normalized.length,
      },
    ];
  }

  const paragraphs = normalized.split(/\n{2,}/);
  const sections: LibrarySection[] = [];
  let buffer: string[] = [];
  let bufferLen = 0;

  const flush = () => {
    if (buffer.length === 0) return;
    const content = buffer.join('\n\n').trim();
    sections.push({
      id: `sec-${sections.length + 1}`,
      index: sections.length + 1,
      title: `Section ${sections.length + 1}`,
      content,
      charCount: content.length,
    });
    buffer = [];
    bufferLen = 0;
  };

  for (const para of paragraphs) {
    if (buffer.length > 0 && bufferLen + para.length > TARGET_SECTION_CHARS) {
      flush();
    }
    buffer.push(para);
    bufferLen += para.length + 2;
  }
  flush();

  return sections;
}

export interface PdfOutlineBoundary {
  title: string;
  pageNumber: number; // 1-indexed
}

export function buildPdfSectionsFromPages(
  pages: LibraryPage[],
  outline: PdfOutlineBoundary[] = []
): { sections: LibrarySection[]; fullText: string } {
  const fullText = pages
    .map((p) => `[Page ${p.pageNumber}]\n${p.text.trim()}`)
    .filter((block) => block.trim().length > 0)
    .join('\n\n');

  if (pages.length === 0) {
    return { sections: [], fullText: '' };
  }

  // Use valid PDF outline bookmarks if present (at least 2 distinct chapters)
  const validOutline = outline
    .filter((o) => o.title.trim().length > 0 && o.pageNumber >= 1 && o.pageNumber <= pages.length)
    .sort((a, b) => a.pageNumber - b.pageNumber)
    .filter((item, idx, arr) => idx === 0 || item.pageNumber > arr[idx - 1].pageNumber);

  if (validOutline.length >= 2) {
    const sections: LibrarySection[] = [];
    if (validOutline[0].pageNumber > 1) {
      const frontPages = pages.slice(0, validOutline[0].pageNumber - 1);
      const content = frontPages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n').trim();
      sections.push({
        id: 'sec-0',
        index: 1,
        title: `Front Matter (Pages 1–${validOutline[0].pageNumber - 1})`,
        content,
        pageStart: 1,
        pageEnd: validOutline[0].pageNumber - 1,
        charCount: content.length,
      });
    }

    for (let i = 0; i < validOutline.length; i += 1) {
      const startPage = validOutline[i].pageNumber;
      const endPage = i + 1 < validOutline.length ? validOutline[i + 1].pageNumber - 1 : pages.length;
      const slice = pages.slice(startPage - 1, endPage);
      const content = slice.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n').trim();
      sections.push({
        id: `sec-${sections.length + 1}`,
        index: sections.length + 1,
        title: validOutline[i].title.trim(),
        content,
        pageStart: startPage,
        pageEnd: endPage,
        charCount: content.length,
      });
    }
    return { sections, fullText };
  }

  // Otherwise group pages into clean chapters (1 page per section if <= 6 pages, else 5-page groups)
  const pagesPerGroup = pages.length <= 6 ? 1 : pages.length <= 30 ? 5 : 10;
  const sections: LibrarySection[] = [];
  for (let i = 0; i < pages.length; i += pagesPerGroup) {
    const group = pages.slice(i, i + pagesPerGroup);
    const startPage = group[0].pageNumber;
    const endPage = group[group.length - 1].pageNumber;
    const content = group.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n').trim();
    const title =
      startPage === endPage ? `Page ${startPage}` : `Pages ${startPage}–${endPage}`;
    sections.push({
      id: `sec-${sections.length + 1}`,
      index: sections.length + 1,
      title,
      content,
      pageStart: startPage,
      pageEnd: endPage,
      charCount: content.length,
    });
  }

  return { sections, fullText };
}

export function buildSlideSections(
  slides: Array<{ slideNumber: number; title: string; text: string }>
): { sections: LibrarySection[]; fullText: string } {
  const sections: LibrarySection[] = slides.map((slide, idx) => {
    const content = `[Slide ${slide.slideNumber}] ${slide.title}\n${slide.text}`.trim();
    return {
      id: `slide-${slide.slideNumber}`,
      index: idx + 1,
      title: `Slide ${slide.slideNumber}: ${slide.title}`,
      content,
      slideNumber: slide.slideNumber,
      charCount: content.length,
    };
  });

  const fullText = sections.map((s) => s.content).join('\n\n');
  return { sections, fullText };
}

export interface SelectedSourcePayload {
  text: string;
  scopeLabel: string;
  charCount: number;
  sectionCount: number;
  error?: string;
}

export function buildSelectedSourcePayload(
  material: Pick<LibraryMaterial, 'kind' | 'fullText' | 'sections' | 'pages' | 'pageCount'>,
  scope: DocumentSelectionScope
): SelectedSourcePayload {
  if (scope.type === 'entire') {
    const text = material.fullText.trim();
    if (text.length < 20) {
      return {
        text: '',
        scopeLabel: 'Entire material',
        charCount: 0,
        sectionCount: 0,
        error: 'No readable text is available yet for this material.',
      };
    }
    return {
      text,
      scopeLabel: material.pageCount
        ? `Entire document (${material.pageCount} pages)`
        : `Entire document (${material.sections.length} sections)`,
      charCount: text.length,
      sectionCount: material.sections.length,
    };
  }

  if (scope.type === 'chapters') {
    const chosenIds = new Set(scope.chapterIds ?? []);
    const matched = material.sections.filter((s) => chosenIds.has(s.id));
    if (matched.length === 0) {
      return {
        text: '',
        scopeLabel: 'Selected chapters',
        charCount: 0,
        sectionCount: 0,
        error: 'Select at least one chapter or section to summarise.',
      };
    }
    const text = matched.map((s) => `## ${s.title}\n${s.content}`).join('\n\n').trim();
    const label =
      matched.length === 1
        ? matched[0].title
        : `${matched.length} selected sections (${matched[0].title} + ${matched.length - 1} more)`;
    return {
      text,
      scopeLabel: label,
      charCount: text.length,
      sectionCount: matched.length,
    };
  }

  if (scope.type === 'pages') {
    const pages = material.pages ?? [];
    if (pages.length === 0) {
      return {
        text: '',
        scopeLabel: 'Selected pages',
        charCount: 0,
        sectionCount: 0,
        error: 'Page-range selection is only available for multi-page PDF documents.',
      };
    }
    const rawStart = Math.max(1, Math.floor(scope.pageStart ?? 1));
    const rawEnd = Math.min(pages.length, Math.floor(scope.pageEnd ?? pages.length));
    const start = Math.min(rawStart, rawEnd);
    const end = Math.max(rawStart, rawEnd);
    const sliced = pages.filter((p) => p.pageNumber >= start && p.pageNumber <= end);
    const text = sliced.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n').trim();
    if (text.length < 20) {
      return {
        text: '',
        scopeLabel: `Pages ${start}–${end}`,
        charCount: 0,
        sectionCount: 0,
        error: `Pages ${start}–${end} do not contain enough selectable text to summarise.`,
      };
    }
    return {
      text,
      scopeLabel: start === end ? `Page ${start}` : `Pages ${start}–${end}`,
      charCount: text.length,
      sectionCount: sliced.length,
    };
  }

  // Selected text snippet
  const snippet = (scope.selectedText ?? '').trim();
  if (snippet.length < 20) {
    return {
      text: '',
      scopeLabel: 'Selected passage',
      charCount: 0,
      sectionCount: 0,
      error: 'Paste or select at least 20 characters of text to summarise.',
    };
  }
  return {
    text: snippet,
    scopeLabel: `Selected passage (${countWords(snippet)} words)`,
    charCount: snippet.length,
    sectionCount: 1,
  };
}

export interface ExamCountdownBadge {
  daysRemaining: number;
  label: string;
  urgency: 'urgent' | 'soon' | 'upcoming' | 'past';
}

export function computeExamCountdown(
  examLink: ExamLink | null | undefined,
  todayStr: string
): ExamCountdownBadge | null {
  if (!examLink || !examLink.examName.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(examLink.examDate)) {
    return null;
  }
  // diffCalendarDays(a, b) = b - a in StudySprint dates.ts? Let's calculate directly safely using UTC midnight
  const delta = diffCalendarDays(examLink.examDate, todayStr);
  // Note: diffCalendarDays(later, earlier) — let's verify direction via UTC timestamps explicitly so it's 100% deterministic
  const [ey, em, ed] = examLink.examDate.split('-').map(Number);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const examUtc = Date.UTC(ey, em - 1, ed);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const daysRemaining = Math.round((examUtc - todayUtc) / 86_400_000);
  void delta;

  if (daysRemaining < 0) {
    return {
      daysRemaining,
      label: `${examLink.examName} (${Math.abs(daysRemaining)}d ago)`,
      urgency: 'past',
    };
  }
  if (daysRemaining === 0) {
    return {
      daysRemaining: 0,
      label: `${examLink.examName} · Today`,
      urgency: 'urgent',
    };
  }
  if (daysRemaining <= 7) {
    return {
      daysRemaining,
      label: `${examLink.examName} · ${daysRemaining}d left`,
      urgency: 'urgent',
    };
  }
  if (daysRemaining <= 21) {
    return {
      daysRemaining,
      label: `${examLink.examName} · ${daysRemaining}d left`,
      urgency: 'soon',
    };
  }
  return {
    daysRemaining,
    label: `${examLink.examName} · ${daysRemaining}d left`,
    urgency: 'upcoming',
  };
}
