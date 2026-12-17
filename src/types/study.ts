export type PageId =
  | 'landing'
  | 'dashboard'
  | 'focus'
  | 'revision'
  | 'library'
  | 'log'
  | 'analytics'
  | 'journal'
  | 'quests'
  | 'assistant'
  | 'history'
  | 'settings';

export type ConfidenceRating = 1 | 2 | 3 | 4 | 5;

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD local calendar date
  subject: string;
  durationMinutes: number;
  confidence: ConfidenceRating;
  notes?: string;
  createdAt: string; // ISO timestamp for deterministic newest-first tie-breaking
  updatedAt: string;
  isDemo?: boolean;
}

export interface StudySessionInput {
  date: string;
  subject: string;
  durationMinutes: string | number;
  confidence: string | number;
  notes?: string;
}

export interface ValidationErrors {
  date?: string;
  subject?: string;
  durationMinutes?: string;
  confidence?: string;
}

export interface StudySettings {
  weeklyGoalHours: number;
  reducedMotionOverride: 'system' | 'reduce' | 'allow';
  showQuestsAndStreaks: boolean;
  studentName: string;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  subject: string;
  reflection: string;
  understoodTopics: string;
  difficultTopics: string;
  revisionNotes: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface SessionFilter {
  searchSubject: string;
  startDate: string;
  endDate: string;
}

export interface SubjectSummary {
  subject: string;
  totalMinutes: number;
  totalHours: number;
  last7DaysMinutes: number;
  last7DaysHours: number;
  sessionCount: number;
  averageConfidence: number;
  latestConfidence: ConfidenceRating;
  lastStudiedDate: string; // YYYY-MM-DD
  daysSinceLastStudied: number | null; // null if only future-dated
  sharePercent: number;
}

export interface WeakestSubjectResult {
  subjects: SubjectSummary[]; // supports ties cleanly
  lowestAverageConfidence: number;
  primary: SubjectSummary;
  isTie: boolean;
}

export interface DailyActivityPoint {
  date: string; // YYYY-MM-DD
  label: string; // e.g. "Mon 08"
  shortDay: string; // e.g. "Mon"
  minutes: number;
  hours: number;
  sessionCount: number;
  avgConfidence: number | null;
}

export interface WeeklyGoalProgress {
  completedHours: number;
  completedMinutes: number;
  targetHours: number;
  targetMinutes: number;
  percent: number; // clamped 0..100 for bar
  rawPercent: number; // uncapped e.g. 115
  remainingHours: number;
  remainingMinutes: number;
  achieved: boolean;
}

export type AlertSeverity = 'attention' | 'info' | 'positive';
export type AlertPriority = 'high' | 'medium' | 'low';
export type AlertCategory = 'date' | 'goal' | 'confidence' | 'balance' | 'revision';

export interface SmartAlertAction {
  label: string;
  page: PageId;
  prefillSubject?: string;
}

export interface SmartAlert {
  id: string;
  category: AlertCategory;
  severity: AlertSeverity;
  priority: AlertPriority;
  title: string;
  message: string;
  metricLabel: string;
  relatedSubject?: string;
  action: SmartAlertAction;
  secondaryAction?: SmartAlertAction;
}

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  unit: string;
  xpReward: number;
  completed: boolean;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  requirement: string;
  xpReward?: number;
}

export interface StreakDayCell {
  date: string; // YYYY-MM-DD
  shortDay: string; // Mon, Tue...
  dayNumber: string; // 01..31
  studied: boolean;
  isToday: boolean;
  minutes: number;
  sessionCount: number;
}

export interface StreakMilestone {
  days: number;
  id: string;
  title: string;
  xpReward: number;
  unlocked: boolean;
}

export interface StudyStreakSummary {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
  studyDaysLast7: number;
  studyDaysCalendarWeek: number;
  totalStudyDays: number;
  sevenDayCalendar: StreakDayCell[];
  encouragementMessage: string;
  milestones: StreakMilestone[];
}

export type FocusTimerMode = 'focus' | 'shortBreak' | 'longBreak';
export type FocusTimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface FocusTimerSettings {
  focusMinutes: number; // default 25
  shortBreakMinutes: number; // default 5
  longBreakMinutes: number; // default 15
  sessionsBeforeLongBreak: number; // default 4
}

export interface CompletedFocusPhaseInfo {
  runId: string;
  mode: FocusTimerMode;
  subject: string;
  durationMinutes: number;
  completedAtIso: string;
  recommendedNextMode: FocusTimerMode;
}

export interface FocusTimerState {
  mode: FocusTimerMode;
  status: FocusTimerStatus;
  subject: string;
  runId: string | null;
  startedAtMs: number | null;
  endTimeMs: number | null;
  remainingMs: number;
  totalDurationMs: number;
  completedFocusCount: number;
  completedRunIds: string[];
  lastCompleted: CompletedFocusPhaseInfo | null;
}

export type AlarmSoundId = 'crystal-chime' | 'warm-bell' | 'soft-marimba' | 'zen-bowl';

export interface FocusAlarmSettings {
  enabled: boolean;
  volume: number; // 0..1
  focusSound: AlarmSoundId;
  breakSound: AlarmSoundId;
  repeatUntilStopped: boolean;
  browserNotificationsEnabled: boolean;
}

export interface ActiveAlarmState {
  isRinging: boolean;
  runId: string | null;
  phaseMode: FocusTimerMode | null;
  soundId: AlarmSoundId | null;
  repeating: boolean;
  playCount: number;
  audioBlocked: boolean;
}

export type RevisionStatus = 'overdue' | 'due' | 'upcoming';

export interface SubjectRevisionRecord {
  anchorDate: string; // YYYY-MM-DD of lastStudiedDate this cycle is anchored to
  completedStages: number[]; // indices into [1, 3, 7]
  completedCycleKeys: string[]; // strict deduplication keys
  lastCompletedDate: string | null; // YYYY-MM-DD
  snoozedUntil: string | null; // YYYY-MM-DD
  snoozedForStage: number | null;
}

export type RevisionStateMap = Record<string, SubjectRevisionRecord>;

export interface RevisionReminder {
  id: string; // unique cycle key: subjectKey::anchorDate::stage-N
  subject: string;
  subjectKey: string;
  lastStudiedDate: string;
  intervalDays: number; // 1, 3, or 7
  stageIndex: number; // 0, 1, 2, or 3+ (maintenance)
  dueDate: string; // YYYY-MM-DD (after snooze if snoozed)
  baseDueDate: string; // YYYY-MM-DD before snooze
  status: RevisionStatus;
  daysDelta: number; // negative if upcoming (-2 = in 2d), 0 if due today, positive if overdue (+2 = 2d overdue)
  isSnoozed: boolean;
  nextIntervalDays: number;
  completedStagesCount: number;
  averageConfidence: number;
  totalHours: number;
  sessionCount: number;
  journalNotesCount: number;
}

export interface GamificationSummary {
  totalXp: number;
  level: number;
  levelTitle: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  levelProgressPercent: number;
  currentStreak: number;
  longestStreak: number;
  healthyDailyCapMinutes: number;
  quests: QuestItem[];
  achievements: AchievementItem[];
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  highlights?: string[];
  recommendedAction?: {
    label: string;
    page: PageId;
    prefillSubject?: string;
  };
  timestamp: string;
  source: 'rule-engine';
}

export interface StudyAssistantProvider {
  readonly id: string;
  readonly label: string;
  readonly isLocalRuleBased: boolean;
  respond: (
    prompt: string,
    sessions: StudySession[],
    settings: StudySettings,
    todayStr: string
  ) => Omit<AssistantMessage, 'id' | 'role' | 'timestamp'>;
}

// ============================================================================
// AI Study Library & Document Summarisation Types
// ============================================================================

export type LibraryMaterialKind = 'document';
export type SupportedDocumentFormat = 'pdf' | 'docx' | 'pptx' | 'txt' | 'md';

export type DocumentSummaryMode =
  | 'quick'
  | 'detailed'
  | 'exam_notes'
  | 'takeaways'
  | 'chapter_summary';

export type LibrarySummaryMode = DocumentSummaryMode;

export interface LibrarySection {
  id: string;
  index: number;
  title: string;
  content: string;
  pageStart?: number;
  pageEnd?: number;
  slideNumber?: number;
  charCount: number;
}

export interface LibraryPage {
  pageNumber: number;
  text: string;
  charCount: number;
}

export interface SavedSummary {
  id: string;
  mode: LibrarySummaryMode;
  title: string;
  scopeLabel: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  model: string;
  isEdited?: boolean;
}

export type FlashcardCategory =
  | 'definition'
  | 'conceptual'
  | 'application'
  | 'comparison'
  | 'formula_fact'
  | 'process_sequence';

export type FlashcardDifficulty = 'basic' | 'intermediate' | 'advanced';
export type FlashcardDifficultySetting = FlashcardDifficulty | 'mixed';

export type SubjectDomain =
  | 'mathematics'
  | 'physics'
  | 'chemistry'
  | 'computer_science'
  | 'biology'
  | 'general';

export interface ExtractedKnowledgeTopic {
  id: string;
  name: string;
  summary: string;
  keyConcepts: string[];
  definitions: string[];
  formulasAndFacts: string[];
  processes: string[];
  comparisons: string[];
  examples: string[];
}

export interface ExtractedKnowledgeProfile {
  detectedSubject: string;
  subjectDomain: SubjectDomain;
  topics: ExtractedKnowledgeTopic[];
  educationalDensity: 'rich' | 'moderate' | 'sparse';
  maxRecommendedCards: number;
  extractedAt: string;
}

export interface LibraryFlashcard {
  id: string;
  question: string;
  answer: string;
  reference: string;
  concept: string;
  topic?: string;
  category?: FlashcardCategory;
  difficulty?: FlashcardDifficulty;
  mastered?: boolean;
  isEdited?: boolean;
}

export interface LibraryChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  fromSource?: string;
  additionalExplanation?: string;
  references?: string[];
  notFoundInSource?: boolean;
  timestamp: string;
}

export interface ExamLink {
  examName: string;
  examDate: string; // YYYY-MM-DD
}

export type DocumentScopeType = 'entire' | 'chapters' | 'pages' | 'selection';

export interface DocumentSelectionScope {
  type: DocumentScopeType;
  chapterIds?: string[];
  pageStart?: number;
  pageEnd?: number;
  selectedText?: string;
}

export interface LibraryMaterial {
  id: string;
  kind: LibraryMaterialKind;
  title: string;
  subject: string;
  examLink?: ExamLink | null;

  // Document-specific metadata
  fileName?: string;
  fileFormat?: SupportedDocumentFormat;
  fileSizeBytes?: number;
  hasRawFileBlob?: boolean;
  pageCount?: number;
  slideCount?: number;
  isScannedPdf?: boolean;
  ocrCompleted?: boolean;
  pages?: LibraryPage[];

  // Unified structured content
  sections: LibrarySection[];
  fullText: string;
  wordCount: number;
  charCount: number;

  // Extracted educational knowledge structure (for knowledge-first flashcards)
  knowledgeProfile?: ExtractedKnowledgeProfile | null;

  // Generated & persisted study artifacts
  summaries: SavedSummary[];
  flashcards: LibraryFlashcard[];
  chatHistory: LibraryChatMessage[];

  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
}

