import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import type {
  AttendanceCalculation,
  AttendanceHistoryEntry,
  StudentProfile,
  SubjectRecord,
  WorkspacePayload,
} from '../types';
import {calculateAttendance} from '../utils/attendanceMath';
import {useToast} from './ToastContext';

const LOCAL_CACHE_KEY = 'attendai_workspace_cache_v1';

interface AttendanceContextValue {
  profile: StudentProfile;
  subjects: SubjectRecord[];
  history: AttendanceHistoryEntry[];
  overall: AttendanceCalculation;
  loading: boolean;
  saving: boolean;
  refreshWorkspace: () => Promise<void>;
  saveProfile: (studentName: string, defaultTargetPct: number) => Promise<void>;
  addSubject: (input: {
    name: string;
    totalClasses: number;
    attendedClasses: number;
    targetPct: number;
  }) => Promise<SubjectRecord>;
  editSubject: (
    id: number,
    input: {
      name: string;
      totalClasses: number;
      attendedClasses: number;
      targetPct: number;
    },
  ) => Promise<void>;
  removeSubject: (id: number) => Promise<void>;
  quickMarkSubject: (subject: SubjectRecord, present: boolean) => Promise<void>;
  addHistoryRecord: (input: {
    subjectId: number | null;
    subjectName: string;
    date: string;
    classesConducted: number;
    classesAttended: number;
    note: string;
    syncSubjectTotals?: boolean;
  }) => Promise<void>;
  editHistoryRecord: (
    id: number,
    input: {
      subjectName: string;
      date: string;
      classesConducted: number;
      classesAttended: number;
      note: string;
    },
  ) => Promise<void>;
  removeHistoryRecord: (id: number) => Promise<void>;
  resetWorkspaceData: (mode: 'starter' | 'blank') => Promise<void>;
  buildAiContext: () => {
    studentName: string;
    targetPct: number;
    totalClasses: number;
    attendedClasses: number;
    absentClasses: number;
    currentPercentage: number;
    safeAbsences: number;
    classesNeeded: number;
    subjects: Array<{
      name: string;
      totalClasses: number;
      attendedClasses: number;
      percentage: number;
      targetPct: number;
      safeAbsences: number;
      classesNeeded: number;
    }>;
  };
}

const DEFAULT_PROFILE: StudentProfile = {
  id: 1,
  studentName: 'Alex Morgan',
  defaultTargetPct: 75,
  updatedAt: new Date().toISOString(),
};

const AttendanceContext = createContext<AttendanceContextValue | null>(null);

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || `Request failed (${res.status})`);
  }
  return payload as T;
}

export function AttendanceProvider({children}: {children: React.ReactNode}) {
  const {pushToast} = useToast();

  const [profile, setProfile] = useState<StudentProfile>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as WorkspacePayload;
        if (parsed?.profile) return parsed.profile;
      }
    } catch {
      // ignore invalid cache
    }
    return DEFAULT_PROFILE;
  });

  const [subjects, setSubjects] = useState<SubjectRecord[]>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as WorkspacePayload;
        if (Array.isArray(parsed?.subjects)) return parsed.subjects;
      }
    } catch {
      // ignore invalid cache
    }
    return [];
  });

  const [history, setHistory] = useState<AttendanceHistoryEntry[]>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as WorkspacePayload;
        if (Array.isArray(parsed?.history)) return parsed.history;
      }
    } catch {
      // ignore invalid cache
    }
    return [];
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        LOCAL_CACHE_KEY,
        JSON.stringify({profile, subjects, history, storageBackend: 'sqlite'}),
      );
    } catch {
      // ignore quota errors
    }
  }, [profile, subjects, history]);

  const refreshWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiJson<WorkspacePayload>('/api/workspace');
      setProfile(data.profile);
      setSubjects(data.subjects);
      setHistory(data.history);
    } catch (err) {
      pushToast(
        'error',
        'Could not sync workspace',
        err instanceof Error ? err.message : 'Using cached local attendance data.',
      );
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  const overall = useMemo(() => {
    const total = subjects.reduce((acc, s) => acc + s.totalClasses, 0);
    const attended = subjects.reduce((acc, s) => acc + s.attendedClasses, 0);
    return calculateAttendance(total, attended, profile.defaultTargetPct);
  }, [subjects, profile.defaultTargetPct]);

  const saveProfile = useCallback(
    async (studentName: string, defaultTargetPct: number) => {
      setSaving(true);
      try {
        const updated = await apiJson<StudentProfile>('/api/profile', {
          method: 'PUT',
          body: JSON.stringify({studentName, defaultTargetPct}),
        });
        setProfile(updated);
        pushToast('success', 'Profile Saved', `${updated.studentName} · Target ${updated.defaultTargetPct}%`);
      } finally {
        setSaving(false);
      }
    },
    [pushToast],
  );

  const addSubject = useCallback(
    async (input: {
      name: string;
      totalClasses: number;
      attendedClasses: number;
      targetPct: number;
    }) => {
      setSaving(true);
      try {
        const created = await apiJson<SubjectRecord>('/api/subjects', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        setSubjects((prev) => [...prev, created]);
        pushToast('success', 'Subject Added', `${created.name} saved to your tracker.`);
        return created;
      } finally {
        setSaving(false);
      }
    },
    [pushToast],
  );

  const editSubject = useCallback(
    async (
      id: number,
      input: {
        name: string;
        totalClasses: number;
        attendedClasses: number;
        targetPct: number;
      },
    ) => {
      setSaving(true);
      try {
        const updated = await apiJson<SubjectRecord>(`/api/subjects/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        });
        setSubjects((prev) => prev.map((s) => (s.id === id ? updated : s)));
        setHistory((prev) =>
          prev.map((h) => (h.subjectId === id ? {...h, subjectName: updated.name} : h)),
        );
        pushToast('success', 'Subject Updated', `${updated.name} changes saved.`);
      } finally {
        setSaving(false);
      }
    },
    [pushToast],
  );

  const removeSubject = useCallback(
    async (id: number) => {
      setSaving(true);
      try {
        await apiJson(`/api/subjects/${id}`, {method: 'DELETE'});
        setSubjects((prev) => prev.filter((s) => s.id !== id));
        pushToast('info', 'Subject Removed', 'Subject deleted from your tracker.');
      } finally {
        setSaving(false);
      }
    },
    [pushToast],
  );

  const addHistoryRecord = useCallback(
    async (input: {
      subjectId: number | null;
      subjectName: string;
      date: string;
      classesConducted: number;
      classesAttended: number;
      note: string;
      syncSubjectTotals?: boolean;
    }) => {
      setSaving(true);
      try {
        const created = await apiJson<AttendanceHistoryEntry>('/api/history', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        setHistory((prev) => [created, ...prev]);
        if (input.syncSubjectTotals && input.subjectId !== null) {
          setSubjects((prev) =>
            prev.map((s) =>
              s.id === input.subjectId
                ? {
                    ...s,
                    totalClasses: s.totalClasses + input.classesConducted,
                    attendedClasses: s.attendedClasses + input.classesAttended,
                  }
                : s,
            ),
          );
        }
        pushToast('success', 'Session Logged', `${created.subjectName} (${created.date}) recorded.`);
      } finally {
        setSaving(false);
      }
    },
    [pushToast],
  );

  const quickMarkSubject = useCallback(
    async (subject: SubjectRecord, present: boolean) => {
      const today = new Date().toISOString().slice(0, 10);
      await addHistoryRecord({
        subjectId: subject.id,
        subjectName: subject.name,
        date: today,
        classesConducted: 1,
        classesAttended: present ? 1 : 0,
        note: present ? 'Quick check-in: Attended' : 'Quick check-in: Absent',
        syncSubjectTotals: true,
      });
    },
    [addHistoryRecord],
  );

  const editHistoryRecord = useCallback(
    async (
      id: number,
      input: {
        subjectName: string;
        date: string;
        classesConducted: number;
        classesAttended: number;
        note: string;
      },
    ) => {
      setSaving(true);
      try {
        const updated = await apiJson<AttendanceHistoryEntry>(`/api/history/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        });
        setHistory((prev) => prev.map((h) => (h.id === id ? updated : h)));
        pushToast('success', 'Record Updated', `${updated.subjectName} history updated.`);
      } finally {
        setSaving(false);
      }
    },
    [pushToast],
  );

  const removeHistoryRecord = useCallback(
    async (id: number) => {
      setSaving(true);
      try {
        await apiJson(`/api/history/${id}`, {method: 'DELETE'});
        setHistory((prev) => prev.filter((h) => h.id !== id));
        pushToast('info', 'Record Deleted', 'History entry removed.');
      } finally {
        setSaving(false);
      }
    },
    [pushToast],
  );

  const resetWorkspaceData = useCallback(
    async (mode: 'starter' | 'blank') => {
      setSaving(true);
      try {
        const data = await apiJson<WorkspacePayload>('/api/workspace/reset', {
          method: 'POST',
          body: JSON.stringify({mode}),
        });
        setProfile(data.profile);
        setSubjects(data.subjects);
        setHistory(data.history);
        pushToast(
          'success',
          mode === 'starter' ? 'Sample Workspace Restored' : 'Workspace Cleared',
          mode === 'starter'
            ? 'Loaded default semester subjects and history.'
            : 'All subjects and history cleared.',
        );
      } finally {
        setSaving(false);
      }
    },
    [pushToast],
  );

  const buildAiContext = useCallback(() => {
    return {
      studentName: profile.studentName,
      targetPct: profile.defaultTargetPct,
      totalClasses: overall.totalClasses,
      attendedClasses: overall.attendedClasses,
      absentClasses: overall.absentClasses,
      currentPercentage: Number(overall.percentage.toFixed(2)),
      safeAbsences: overall.safeAbsences,
      classesNeeded: overall.classesNeeded,
      subjects: subjects.map((s) => {
        const calc = calculateAttendance(s.totalClasses, s.attendedClasses, s.targetPct);
        return {
          name: s.name,
          totalClasses: s.totalClasses,
          attendedClasses: s.attendedClasses,
          percentage: Number(calc.percentage.toFixed(2)),
          targetPct: s.targetPct,
          safeAbsences: calc.safeAbsences,
          classesNeeded: calc.classesNeeded,
        };
      }),
    };
  }, [profile, overall, subjects]);

  return (
    <AttendanceContext.Provider
      value={{
        profile,
        subjects,
        history,
        overall,
        loading,
        saving,
        refreshWorkspace,
        saveProfile,
        addSubject,
        editSubject,
        removeSubject,
        quickMarkSubject,
        addHistoryRecord,
        editHistoryRecord,
        removeHistoryRecord,
        resetWorkspaceData,
        buildAiContext,
      }}
    >
      {children}
    </AttendanceContext.Provider>
  );
}

export function useAttendance() {
  const ctx = useContext(AttendanceContext);
  if (!ctx) {
    throw new Error('useAttendance must be used inside AttendanceProvider');
  }
  return ctx;
}
