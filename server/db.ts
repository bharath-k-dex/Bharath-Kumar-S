import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import type {
  AttendanceHistoryEntry,
  StudentProfile,
  SubjectRecord,
  WorkspacePayload,
} from '../src/types';

function resolveDbPath(): string {
  const raw = (process.env.ATTENDAI_DB_PATH || '').trim();
  if (!raw || raw === '123' || raw.startsWith('MY_')) {
    return path.resolve(process.cwd(), 'attendai.db');
  }
  return path.resolve(process.cwd(), raw);
}

const db = new DatabaseSync(resolveDbPath());
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS student_profiles (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    student_name TEXT NOT NULL,
    default_target_pct INTEGER NOT NULL DEFAULT 75,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL DEFAULT 1,
    name TEXT NOT NULL,
    total_classes INTEGER NOT NULL CHECK (total_classes >= 0),
    attended_classes INTEGER NOT NULL CHECK (attended_classes >= 0 AND attended_classes <= total_classes),
    target_pct INTEGER NOT NULL DEFAULT 75 CHECK (target_pct >= 1 AND target_pct <= 100),
    updated_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES student_profiles(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS attendance_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL DEFAULT 1,
    subject_id INTEGER NULL,
    subject_name TEXT NOT NULL,
    date TEXT NOT NULL,
    classes_conducted INTEGER NOT NULL CHECK (classes_conducted >= 1),
    classes_attended INTEGER NOT NULL CHECK (classes_attended >= 0 AND classes_attended <= classes_conducted),
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
  );
`);

function nowIso(): string {
  return new Date().toISOString();
}

export function seedStarterWorkspaceIfEmpty(): void {
  const existingProfile = db.prepare('SELECT id FROM student_profiles WHERE id = 1').get();
  if (existingProfile) {
    return;
  }
  seedStarterData('Alex Morgan', 75);
}

function seedStarterData(studentName = 'Alex Morgan', defaultTargetPct = 75): void {
  const ts = nowIso();
  db.prepare(
    `INSERT OR REPLACE INTO student_profiles (id, student_name, default_target_pct, updated_at)
     VALUES (1, ?, ?, ?)`,
  ).run(studentName, defaultTargetPct, ts);

  db.prepare('DELETE FROM attendance_history WHERE profile_id = 1').run();
  db.prepare('DELETE FROM subjects WHERE profile_id = 1').run();

  const starterSubjects = [
    {name: 'Data Structures & Algorithms', total: 42, attended: 38, target: 75}, // 90.48% (Green)
    {name: 'Database Management Systems', total: 36, attended: 31, target: 75},  // 86.11% (Green)
    {name: 'Operating Systems', total: 40, attended: 31, target: 75},            // 77.50% (Yellow)
    {name: 'Computer Networks', total: 34, attended: 26, target: 75},            // 76.47% (Yellow)
    {name: 'Machine Learning', total: 32, attended: 22, target: 75},             // 68.75% (Red)
  ];

  const insertSubject = db.prepare(
    `INSERT INTO subjects (profile_id, name, total_classes, attended_classes, target_pct, updated_at)
     VALUES (1, ?, ?, ?, ?, ?)`,
  );

  const subjectIdByName = new Map<string, number>();
  for (const s of starterSubjects) {
    const res = insertSubject.run(s.name, s.total, s.attended, s.target, ts);
    subjectIdByName.set(s.name, Number(res.lastInsertRowid));
  }

  const starterHistory = [
    {subject: 'Data Structures & Algorithms', date: '2026-09-12', conducted: 10, attended: 9, note: 'Unit 1 Trees & Recursion'},
    {subject: 'Database Management Systems', date: '2026-09-18', conducted: 9, attended: 8, note: 'Relational Algebra & SQL'},
    {subject: 'Operating Systems', date: '2026-09-24', conducted: 10, attended: 8, note: 'Process Scheduling'},
    {subject: 'Computer Networks', date: '2026-10-05', conducted: 10, attended: 8, note: 'TCP/IP & Subnetting'},
    {subject: 'Machine Learning', date: '2026-10-14', conducted: 10, attended: 6, note: 'Missed lab week due to hackathon'},
    {subject: 'Data Structures & Algorithms', date: '2026-10-22', conducted: 14, attended: 13, note: 'Graph Traversal Labs'},
    {subject: 'Operating Systems', date: '2026-11-04', conducted: 14, attended: 11, note: 'Deadlocks & Virtual Memory'},
    {subject: 'Database Management Systems', date: '2026-11-12', conducted: 13, attended: 11, note: 'Normalization & Indexing'},
    {subject: 'Computer Networks', date: '2026-11-20', conducted: 12, attended: 9, note: 'Routing Protocols'},
    {subject: 'Machine Learning', date: '2026-11-27', conducted: 12, attended: 8, note: 'Gradient Descent & SVMs'},
    {subject: 'Data Structures & Algorithms', date: '2026-12-03', conducted: 18, attended: 16, note: 'Dynamic Programming'},
    {subject: 'Operating Systems', date: '2026-12-08', conducted: 16, attended: 12, note: 'File Systems & Disk I/O'},
    {subject: 'Database Management Systems', date: '2026-12-11', conducted: 14, attended: 12, note: 'Transactions & Concurrency'},
    {subject: 'Computer Networks', date: '2026-12-14', conducted: 12, attended: 9, note: 'TLS & Application Layer'},
    {subject: 'Machine Learning', date: '2026-12-16', conducted: 10, attended: 8, note: 'Neural Nets recovery streak'},
  ];

  const insertHistory = db.prepare(
    `INSERT INTO attendance_history (profile_id, subject_id, subject_name, date, classes_conducted, classes_attended, note, created_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
  );

  for (const h of starterHistory) {
    insertHistory.run(
      subjectIdByName.get(h.subject) ?? null,
      h.subject,
      h.date,
      h.conducted,
      h.attended,
      h.note,
      ts,
    );
  }
}

export function getWorkspace(): WorkspacePayload {
  seedStarterWorkspaceIfEmpty();

  const pRow = db
    .prepare('SELECT id, student_name, default_target_pct, updated_at FROM student_profiles WHERE id = 1')
    .get() as {id: number; student_name: string; default_target_pct: number; updated_at: string};

  const sRows = db
    .prepare(
      `SELECT id, name, total_classes, attended_classes, target_pct, updated_at
       FROM subjects WHERE profile_id = 1 ORDER BY id ASC`,
    )
    .all() as Array<{
    id: number;
    name: string;
    total_classes: number;
    attended_classes: number;
    target_pct: number;
    updated_at: string;
  }>;

  const hRows = db
    .prepare(
      `SELECT id, subject_id, subject_name, date, classes_conducted, classes_attended, note, created_at
       FROM attendance_history WHERE profile_id = 1 ORDER BY date DESC, id DESC`,
    )
    .all() as Array<{
    id: number;
    subject_id: number | null;
    subject_name: string;
    date: string;
    classes_conducted: number;
    classes_attended: number;
    note: string;
    created_at: string;
  }>;

  const profile: StudentProfile = {
    id: pRow.id,
    studentName: pRow.student_name,
    defaultTargetPct: pRow.default_target_pct,
    updatedAt: pRow.updated_at,
  };

  const subjects: SubjectRecord[] = sRows.map((r) => ({
    id: r.id,
    name: r.name,
    totalClasses: r.total_classes,
    attendedClasses: r.attended_classes,
    targetPct: r.target_pct,
    updatedAt: r.updated_at,
  }));

  const history: AttendanceHistoryEntry[] = hRows.map((r) => ({
    id: r.id,
    subjectId: r.subject_id,
    subjectName: r.subject_name,
    date: r.date,
    classesConducted: r.classes_conducted,
    classesAttended: r.classes_attended,
    note: r.note,
    createdAt: r.created_at,
  }));

  return {
    profile,
    subjects,
    history,
    storageBackend: 'sqlite',
  };
}

export function updateProfile(studentName: string, defaultTargetPct: number): StudentProfile {
  seedStarterWorkspaceIfEmpty();
  const ts = nowIso();
  db.prepare(
    `UPDATE student_profiles SET student_name = ?, default_target_pct = ?, updated_at = ? WHERE id = 1`,
  ).run(studentName, defaultTargetPct, ts);
  return {
    id: 1,
    studentName,
    defaultTargetPct,
    updatedAt: ts,
  };
}

export function createSubject(input: {
  name: string;
  totalClasses: number;
  attendedClasses: number;
  targetPct: number;
}): SubjectRecord {
  seedStarterWorkspaceIfEmpty();
  const ts = nowIso();
  const res = db
    .prepare(
      `INSERT INTO subjects (profile_id, name, total_classes, attended_classes, target_pct, updated_at)
       VALUES (1, ?, ?, ?, ?, ?)`,
    )
    .run(input.name, input.totalClasses, input.attendedClasses, input.targetPct, ts);

  return {
    id: Number(res.lastInsertRowid),
    name: input.name,
    totalClasses: input.totalClasses,
    attendedClasses: input.attendedClasses,
    targetPct: input.targetPct,
    updatedAt: ts,
  };
}

export function updateSubject(
  id: number,
  input: {
    name: string;
    totalClasses: number;
    attendedClasses: number;
    targetPct: number;
  },
): SubjectRecord | null {
  const existing = db.prepare('SELECT id FROM subjects WHERE id = ? AND profile_id = 1').get(id);
  if (!existing) return null;

  const ts = nowIso();
  db.prepare(
    `UPDATE subjects SET name = ?, total_classes = ?, attended_classes = ?, target_pct = ?, updated_at = ?
     WHERE id = ? AND profile_id = 1`,
  ).run(input.name, input.totalClasses, input.attendedClasses, input.targetPct, ts, id);

  // Sync subject_name snapshots in history if renamed
  db.prepare(`UPDATE attendance_history SET subject_name = ? WHERE subject_id = ?`).run(input.name, id);

  return {
    id,
    name: input.name,
    totalClasses: input.totalClasses,
    attendedClasses: input.attendedClasses,
    targetPct: input.targetPct,
    updatedAt: ts,
  };
}

export function deleteSubject(id: number): boolean {
  const res = db.prepare('DELETE FROM subjects WHERE id = ? AND profile_id = 1').run(id);
  return res.changes > 0;
}

export function createHistoryEntry(input: {
  subjectId: number | null;
  subjectName: string;
  date: string;
  classesConducted: number;
  classesAttended: number;
  note: string;
  syncSubjectTotals?: boolean;
}): AttendanceHistoryEntry {
  seedStarterWorkspaceIfEmpty();
  const ts = nowIso();
  const res = db
    .prepare(
      `INSERT INTO attendance_history (profile_id, subject_id, subject_name, date, classes_conducted, classes_attended, note, created_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.subjectId,
      input.subjectName,
      input.date,
      input.classesConducted,
      input.classesAttended,
      input.note,
      ts,
    );

  if (input.syncSubjectTotals && input.subjectId !== null) {
    db.prepare(
      `UPDATE subjects
       SET total_classes = total_classes + ?,
           attended_classes = attended_classes + ?,
           updated_at = ?
       WHERE id = ? AND profile_id = 1`,
    ).run(input.classesConducted, input.classesAttended, ts, input.subjectId);
  }

  return {
    id: Number(res.lastInsertRowid),
    subjectId: input.subjectId,
    subjectName: input.subjectName,
    date: input.date,
    classesConducted: input.classesConducted,
    classesAttended: input.classesAttended,
    note: input.note,
    createdAt: ts,
  };
}

export function updateHistoryEntry(
  id: number,
  input: {
    subjectName: string;
    date: string;
    classesConducted: number;
    classesAttended: number;
    note: string;
  },
): AttendanceHistoryEntry | null {
  const existing = db
    .prepare('SELECT id, subject_id, created_at FROM attendance_history WHERE id = ? AND profile_id = 1')
    .get(id) as {id: number; subject_id: number | null; created_at: string} | undefined;
  if (!existing) return null;

  db.prepare(
    `UPDATE attendance_history
     SET subject_name = ?, date = ?, classes_conducted = ?, classes_attended = ?, note = ?
     WHERE id = ? AND profile_id = 1`,
  ).run(input.subjectName, input.date, input.classesConducted, input.classesAttended, input.note, id);

  return {
    id,
    subjectId: existing.subject_id,
    subjectName: input.subjectName,
    date: input.date,
    classesConducted: input.classesConducted,
    classesAttended: input.classesAttended,
    note: input.note,
    createdAt: existing.created_at,
  };
}

export function deleteHistoryEntry(id: number): boolean {
  const res = db.prepare('DELETE FROM attendance_history WHERE id = ? AND profile_id = 1').run(id);
  return res.changes > 0;
}

export function resetWorkspace(mode: 'starter' | 'blank'): WorkspacePayload {
  if (mode === 'starter') {
    seedStarterData('Alex Morgan', 75);
    return getWorkspace();
  }

  const ts = nowIso();
  db.prepare(
    `INSERT OR REPLACE INTO student_profiles (id, student_name, default_target_pct, updated_at)
     VALUES (1, 'Student', 75, ?)`,
  ).run(ts);
  db.prepare('DELETE FROM attendance_history WHERE profile_id = 1').run();
  db.prepare('DELETE FROM subjects WHERE profile_id = 1').run();
  return getWorkspace();
}
