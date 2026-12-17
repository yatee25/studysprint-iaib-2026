import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPdfSectionsFromPages,
  buildSelectedSourcePayload,
  buildSlideSections,
  computeExamCountdown,
  detectScannedPdfPages,
  MAX_UPLOAD_FILE_BYTES,
  splitPlainTextIntoSections,
  validateUploadFile,
} from './documentLogic';

test('Document upload validation accepts PDF/DOCX/PPTX/TXT/MD and rejects unsupported or oversized files', () => {
  assert.equal(validateUploadFile({ name: 'book.pdf', size: 1024 }).format, 'pdf');
  assert.equal(validateUploadFile({ name: 'notes.docx', size: 1024 }).format, 'docx');
  assert.equal(validateUploadFile({ name: 'deck.pptx', size: 1024 }).format, 'pptx');
  assert.equal(validateUploadFile({ name: 'chapter.md', size: 1024 }).format, 'md');
  assert.equal(validateUploadFile({ name: 'raw.txt', size: 1024 }).format, 'txt');

  assert.equal(validateUploadFile({ name: 'malware.exe', size: 1024 }).valid, false);
  assert.equal(validateUploadFile({ name: 'empty.txt', size: 0 }).valid, false);
  assert.equal(
    validateUploadFile({ name: 'huge.pdf', size: MAX_UPLOAD_FILE_BYTES + 1 }).valid,
    false
  );
});

test('Scanned PDF detection accurately distinguishes empty scanned pages from readable PDFs', () => {
  const scanned = detectScannedPdfPages([
    { pageNumber: 1, text: '', charCount: 0 },
    { pageNumber: 2, text: '   ', charCount: 0 },
  ]);
  assert.equal(scanned.isScanned, true);

  const readable = detectScannedPdfPages([
    { pageNumber: 1, text: 'Chapter 1: Thermodynamics studies energy transfer and entropy.', charCount: 60 },
    { pageNumber: 2, text: 'The first law states energy cannot be created or destroyed.', charCount: 59 },
  ]);
  assert.equal(readable.isScanned, false);
  assert.equal(readable.readablePages, 2);
});

test('Chapter splitting and selection scope preserve all requested pages and sections without dropping content', () => {
  const md = `# Chapter 1: Kinematics
Velocity is the rate of change of displacement over time.

# Chapter 2: Dynamics
Net force equals mass times acceleration according to Newton's second law.`;

  const sections = splitPlainTextIntoSections(md, 'Physics Notes');
  assert.equal(sections.length, 2);
  assert.match(sections[0].title, /Chapter 1/);
  assert.match(sections[1].title, /Chapter 2/);

  const pages = [
    { pageNumber: 1, text: 'Page one covers cell membranes and phospholipids.', charCount: 49 },
    { pageNumber: 2, text: 'Page two covers osmosis and active transport.', charCount: 45 },
    { pageNumber: 3, text: 'Page three covers ATP synthase and mitochondria.', charCount: 48 },
  ];
  const pdfStruct = buildPdfSectionsFromPages(pages);
  assert.equal(pdfStruct.sections.length, 3);
  assert.match(pdfStruct.fullText, /\[Page 1\]/);
  assert.match(pdfStruct.fullText, /\[Page 3\]/);

  const pageScope = buildSelectedSourcePayload(
    { kind: 'document', fullText: pdfStruct.fullText, sections: pdfStruct.sections, pages, pageCount: 3 },
    { type: 'pages', pageStart: 2, pageEnd: 3 }
  );
  assert.equal(pageScope.error, undefined);
  assert.equal(pageScope.scopeLabel, 'Pages 2–3');
  assert.match(pageScope.text, /Page two/);
  assert.match(pageScope.text, /Page three/);
  assert.doesNotMatch(pageScope.text, /Page one/);

  const slideStruct = buildSlideSections([
    { slideNumber: 1, title: 'Intro', text: 'Slide one body' },
    { slideNumber: 2, title: 'Summary', text: 'Slide two body' },
  ]);
  assert.equal(slideStruct.sections.length, 2);
  assert.match(slideStruct.fullText, /\[Slide 2\]/);
});

test('Exam countdown badge calculates accurate days remaining', () => {
  const urgent = computeExamCountdown(
    { examName: 'Physics Midterm', examDate: '2026-12-18' },
    '2026-12-13'
  );
  assert.equal(urgent?.daysRemaining, 5);
  assert.equal(urgent?.urgency, 'urgent');
  assert.match(urgent?.label ?? '', /5d left/);

  const upcoming = computeExamCountdown(
    { examName: 'Finals', examDate: '2027-01-15' },
    '2026-12-13'
  );
  assert.equal(upcoming?.urgency, 'upcoming');
});
