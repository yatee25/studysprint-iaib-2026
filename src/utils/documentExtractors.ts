import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import {
  LibraryPage,
  LibrarySection,
  SupportedDocumentFormat,
} from '../types/study';
import {
  buildPdfSectionsFromPages,
  buildSlideSections,
  countWords,
  detectScannedPdfPages,
  PdfOutlineBoundary,
  splitPlainTextIntoSections,
  validateUploadFile,
} from './documentLogic';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedDocumentResult {
  title: string;
  fileName: string;
  fileFormat: SupportedDocumentFormat;
  fileSizeBytes: number;
  pages?: LibraryPage[];
  pageCount?: number;
  slideCount?: number;
  isScannedPdf?: boolean;
  sections: LibrarySection[];
  fullText: string;
  wordCount: number;
  charCount: number;
}

export interface ExtractionProgress {
  percent: number;
  stage: string;
}

function stripExtension(fileName: string): string {
  const base = fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!base) return 'Untitled Material';
  return base.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

async function extractPdf(
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<ExtractedDocumentResult> {
  onProgress?.({ percent: 12, stage: 'Loading PDF structure…' });
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;

  const pages: LibraryPage[] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const lines: string[] = [];
    let currentLine = '';

    for (const rawItem of textContent.items) {
      if (!('str' in rawItem)) continue;
      const textPiece = rawItem.str;
      if (textPiece) {
        currentLine += currentLine && !currentLine.endsWith(' ') ? ` ${textPiece}` : textPiece;
      }
      if ('hasEOL' in rawItem && rawItem.hasEOL) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = '';
      }
    }
    if (currentLine.trim()) lines.push(currentLine.trim());

    const pageText = lines.join('\n').replace(/[ \t]+/g, ' ').trim();
    pages.push({
      pageNumber: pageNum,
      text: pageText,
      charCount: pageText.length,
    });

    const pct = 15 + Math.round((pageNum / Math.max(1, pdf.numPages)) * 75);
    onProgress?.({
      percent: pct,
      stage: `Extracting page ${pageNum} of ${pdf.numPages}…`,
    });
  }

  // Extract PDF bookmarks/outline if available to map real chapters
  const outlineBoundaries: PdfOutlineBoundary[] = [];
  try {
    const outline = await pdf.getOutline();
    if (Array.isArray(outline)) {
      for (const item of outline) {
        if (!item?.title) continue;
        let dest = item.dest;
        if (typeof dest === 'string') {
          dest = await pdf.getDestination(dest);
        }
        if (Array.isArray(dest) && dest[0]) {
          try {
            const pageIndex = await pdf.getPageIndex(dest[0]);
            outlineBoundaries.push({
              title: item.title.trim(),
              pageNumber: pageIndex + 1,
            });
          } catch {
            // Skip invalid outline destination
          }
        }
      }
    }
  } catch {
    // Outline is optional
  }

  onProgress?.({ percent: 94, stage: 'Structuring chapters and pages…' });
  const scanCheck = detectScannedPdfPages(pages);
  const { sections, fullText } = buildPdfSectionsFromPages(pages, outlineBoundaries);

  return {
    title: stripExtension(file.name),
    fileName: file.name,
    fileFormat: 'pdf',
    fileSizeBytes: file.size,
    pages,
    pageCount: pdf.numPages,
    isScannedPdf: scanCheck.isScanned,
    sections,
    fullText,
    wordCount: countWords(fullText),
    charCount: fullText.length,
  };
}

async function extractDocx(
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<ExtractedDocumentResult> {
  onProgress?.({ percent: 25, stage: 'Reading DOCX document…' });
  const arrayBuffer = await file.arrayBuffer();

  // Convert to clean semantic HTML and parse with DOMParser (never innerHTML) to preserve headings
  let structuredText = '';
  try {
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer });
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlResult.value, 'text/html');
    const blocks: string[] = [];

    doc.body.querySelectorAll('h1, h2, h3, h4, p, li, tr').forEach((el) => {
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      const tag = el.tagName.toLowerCase();
      if (tag === 'h1') blocks.push(`# ${text}`);
      else if (tag === 'h2') blocks.push(`## ${text}`);
      else if (tag === 'h3' || tag === 'h4') blocks.push(`### ${text}`);
      else if (tag === 'li') blocks.push(`- ${text}`);
      else blocks.push(text);
    });
    structuredText = blocks.join('\n\n');
  } catch {
    // Fallback to plain raw text extraction
  }

  if (structuredText.trim().length < 15) {
    const rawResult = await mammoth.extractRawText({ arrayBuffer });
    structuredText = rawResult.value.trim();
  }

  onProgress?.({ percent: 85, stage: 'Detecting chapters and sections…' });
  const title = stripExtension(file.name);
  const sections = splitPlainTextIntoSections(structuredText, title);
  const fullText = structuredText.trim();

  return {
    title,
    fileName: file.name,
    fileFormat: 'docx',
    fileSizeBytes: file.size,
    sections,
    fullText,
    wordCount: countWords(fullText),
    charCount: fullText.length,
  };
}

async function extractPptx(
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<ExtractedDocumentResult> {
  onProgress?.({ percent: 20, stage: 'Opening PowerPoint archive…' });
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = Number.parseInt(a.match(/slide(\d+)\.xml/i)?.[1] ?? '0', 10);
      const numB = Number.parseInt(b.match(/slide(\d+)\.xml/i)?.[1] ?? '0', 10);
      return numA - numB;
    });

  if (slideFiles.length === 0) {
    throw new Error('No slides could be found inside this PPTX file.');
  }

  const parser = new DOMParser();
  const slides: Array<{ slideNumber: number; title: string; text: string }> = [];

  for (let i = 0; i < slideFiles.length; i += 1) {
    const xmlStr = await zip.files[slideFiles[i]].async('string');
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    const paragraphs = Array.from(xmlDoc.getElementsByTagName('a:p'));
    const lines: string[] = [];

    for (const p of paragraphs) {
      const runs = Array.from(p.getElementsByTagName('a:t'))
        .map((node) => node.textContent ?? '')
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
      if (runs) lines.push(runs);
    }

    // Fallback if namespace prefix differs
    if (lines.length === 0) {
      const allTextNodes = Array.from(xmlDoc.getElementsByTagNameNS('*', 't'))
        .map((n) => (n.textContent ?? '').trim())
        .filter(Boolean);
      if (allTextNodes.length > 0) lines.push(allTextNodes.join(' '));
    }

    const slideTitle = lines[0]?.slice(0, 90) || `Slide ${i + 1}`;
    const bodyText = lines.slice(1).join('\n') || lines[0] || '(No readable text on this slide)';
    slides.push({
      slideNumber: i + 1,
      title: slideTitle,
      text: bodyText,
    });

    onProgress?.({
      percent: 25 + Math.round(((i + 1) / slideFiles.length) * 65),
      stage: `Reading slide ${i + 1} of ${slideFiles.length}…`,
    });
  }

  const { sections, fullText } = buildSlideSections(slides);
  return {
    title: stripExtension(file.name),
    fileName: file.name,
    fileFormat: 'pptx',
    fileSizeBytes: file.size,
    slideCount: slides.length,
    sections,
    fullText,
    wordCount: countWords(fullText),
    charCount: fullText.length,
  };
}

async function extractTextOrMarkdown(
  file: File,
  format: 'txt' | 'md',
  onProgress?: (p: ExtractionProgress) => void
): Promise<ExtractedDocumentResult> {
  onProgress?.({ percent: 40, stage: `Reading ${format.toUpperCase()} content…` });
  const rawText = (await file.text()).trim();
  const title = stripExtension(file.name);
  onProgress?.({ percent: 85, stage: 'Organising headings and sections…' });
  const sections = splitPlainTextIntoSections(rawText, title);

  return {
    title,
    fileName: file.name,
    fileFormat: format,
    fileSizeBytes: file.size,
    sections,
    fullText: rawText,
    wordCount: countWords(rawText),
    charCount: rawText.length,
  };
}

export async function extractDocumentFromFile(
  file: File,
  onProgress?: (p: ExtractionProgress) => void
): Promise<ExtractedDocumentResult> {
  const validation = validateUploadFile(file);
  if (!validation.valid || !validation.format) {
    throw new Error(validation.error ?? 'Unsupported file.');
  }

  let result: ExtractedDocumentResult;
  switch (validation.format) {
    case 'pdf':
      result = await extractPdf(file, onProgress);
      break;
    case 'docx':
      result = await extractDocx(file, onProgress);
      break;
    case 'pptx':
      result = await extractPptx(file, onProgress);
      break;
    case 'txt':
    case 'md':
      result = await extractTextOrMarkdown(file, validation.format, onProgress);
      break;
  }

  onProgress?.({ percent: 100, stage: 'Extraction complete' });
  return result;
}

/**
 * Renders scanned PDF pages to PNG base64 images for optional Gemini Vision OCR.
 */
export async function renderPdfPagesForOcr(
  blob: Blob,
  maxPages = 6,
  onProgress?: (p: ExtractionProgress) => void
): Promise<Array<{ pageNumber: number; imageBase64: string }>> {
  const arrayBuffer = await blob.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  const pagesToRender = Math.min(pdf.numPages, Math.max(1, maxPages));
  const rendered: Array<{ pageNumber: number; imageBase64: string }> = [];

  for (let pageNum = 1; pageNum <= pagesToRender; pageNum += 1) {
    onProgress?.({
      percent: Math.round(((pageNum - 1) / pagesToRender) * 70) + 10,
      stage: `Rendering scanned page ${pageNum} of ${pagesToRender}…`,
    });
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const dataUrl = canvas.toDataURL('image/png');
    rendered.push({
      pageNumber: pageNum,
      imageBase64: dataUrl,
    });
  }

  return rendered;
}
