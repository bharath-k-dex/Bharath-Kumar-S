export type AttendanceStatusLevel = 'green' | 'yellow' | 'red' | 'empty';

export interface StudentProfile {
  id: number;
  studentName: string;
  defaultTargetPct: number;
  updatedAt: string;
}

export interface SubjectRecord {
  id: number;
  name: string;
  totalClasses: number;
  attendedClasses: number;
  targetPct: number;
  updatedAt: string;
}

export interface AttendanceHistoryEntry {
  id: number;
  subjectId: number | null;
  subjectName: string;
  date: string; // YYYY-MM-DD
  classesConducted: number;
  classesAttended: number;
  note: string;
  createdAt: string;
}

export interface MilestoneResult {
  targetPct: number;
  status: 'met' | 'needed' | 'impossible';
  classesNeeded: number;
  safeAbsences: number;
  message: string;
}

export interface AttendanceCalculation {
  isValid: boolean;
  errorMessage: string | null;
  totalClasses: number;
  attendedClasses: number;
  absentClasses: number;
  requiredPct: number;
  percentage: number;
  statusLevel: AttendanceStatusLevel;
  statusLabel: string;
  isAboveTarget: boolean;
  safeAbsences: number;
  classesNeeded: number;
  impossibleTarget: boolean;
  summaryText: string;
  milestones: MilestoneResult[];
}

export interface WorkspacePayload {
  profile: StudentProfile;
  subjects: SubjectRecord[];
  history: AttendanceHistoryEntry[];
  storageBackend: 'sqlite';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface AiPredictionInsight {
  headline: string;
  verdict: 'safe' | 'caution' | 'critical';
  analysis: string;
  recommendations: string[];
}
