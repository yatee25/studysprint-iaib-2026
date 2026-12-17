import { ConfidenceRating, StudySessionInput, ValidationErrors } from '../types/study';
import { isValidCalendarDate } from './dates';

export interface ValidatedSessionPayload {
  date: string;
  subject: string;
  durationMinutes: number;
  confidence: ConfidenceRating;
  notes?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationErrors;
  data?: ValidatedSessionPayload;
}

export const MAX_SESSION_MINUTES = 960; // 16 hours hard sanity limit
export const MAX_SUBJECT_LENGTH = 80;

/**
 * Normalizes a subject string while preserving user casing cleanly.
 */
export function normalizeSubject(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Validates a StudySessionInput strictly.
 * Rejects empty/malformed/impossible dates, empty subjects, zero/negative/non-numeric durations,
 * and non-integer or out-of-range confidence ratings.
 */
export function validateSessionInput(input: StudySessionInput): ValidationResult {
  const errors: ValidationErrors = {};

  // 1. Date validation
  const rawDate = typeof input.date === 'string' ? input.date.trim() : '';
  if (!rawDate) {
    errors.date = 'Enter a study date in YYYY-MM-DD format.';
  } else if (!isValidCalendarDate(rawDate)) {
    errors.date = 'Enter a real calendar date (impossible dates like Feb 30 are rejected).';
  }

  // 2. Subject validation
  const rawSubject = typeof input.subject === 'string' ? normalizeSubject(input.subject) : '';
  if (!rawSubject) {
    errors.subject = 'Enter the subject you studied.';
  } else if (rawSubject.length > MAX_SUBJECT_LENGTH) {
    errors.subject = `Subject must be ${MAX_SUBJECT_LENGTH} characters or fewer.`;
  }

  // 3. Duration validation
  const rawDurationStr =
    typeof input.durationMinutes === 'number'
      ? String(input.durationMinutes)
      : String(input.durationMinutes ?? '').trim();
  const parsedDuration = Number(rawDurationStr);

  if (!rawDurationStr) {
    errors.durationMinutes = 'Enter study duration in minutes.';
  } else if (!Number.isFinite(parsedDuration)) {
    errors.durationMinutes = 'Duration must be a valid number of minutes.';
  } else if (parsedDuration <= 0) {
    errors.durationMinutes = 'Duration must be greater than 0 minutes.';
  } else if (parsedDuration > MAX_SESSION_MINUTES) {
    errors.durationMinutes = `Single sessions cannot exceed ${MAX_SESSION_MINUTES} minutes (16 hours).`;
  }

  // 4. Confidence validation (integer 1..5)
  const rawConfidenceStr =
    typeof input.confidence === 'number'
      ? String(input.confidence)
      : String(input.confidence ?? '').trim();
  const parsedConfidence = Number(rawConfidenceStr);

  if (!rawConfidenceStr) {
    errors.confidence = 'Select a confidence rating from 1 to 5.';
  } else if (
    !Number.isInteger(parsedConfidence) ||
    parsedConfidence < 1 ||
    parsedConfidence > 5
  ) {
    errors.confidence = 'Confidence must be a whole number between 1 and 5.';
  }

  const valid = Object.keys(errors).length === 0;
  if (!valid) {
    return { valid: false, errors };
  }

  const notes = typeof input.notes === 'string' ? input.notes.trim() : undefined;

  return {
    valid: true,
    errors: {},
    data: {
      date: rawDate,
      subject: rawSubject,
      durationMinutes: Math.round(parsedDuration),
      confidence: parsedConfidence as ConfidenceRating,
      notes: notes || undefined,
    },
  };
}

/**
 * Validates weekly study goal hours (must be > 0 and <= 100).
 */
export function validateWeeklyGoal(raw: string | number): {
  valid: boolean;
  value?: number;
  error?: string;
} {
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, error: 'Weekly goal must be greater than 0 hours.' };
  }
  if (num > 100) {
    return { valid: false, error: 'Keep weekly target realistic (100 hours or less).' };
  }
  return { valid: true, value: Math.round(num * 10) / 10 };
}
