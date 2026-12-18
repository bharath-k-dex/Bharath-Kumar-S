import React, {useMemo, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {Edit2, Plus, Trash2, X} from 'lucide-react';
import {StatusIndicator} from '../components/StatusBadge';
import {useAttendance} from '../context/AttendanceContext';
import {useToast} from '../context/ToastContext';
import type {AttendanceHistoryEntry} from '../types';
import {getStatusFromPercentage} from '../utils/attendanceMath';

export function HistoryPage() {
  const {history, subjects, addHistoryRecord, editHistoryRecord, removeHistoryRecord, saving} =
    useAttendance();
  const {pushToast} = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [subjectId, setSubjectId] = useState<string>('');
  const [subjectName, setSubjectName] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [conducted, setConducted] = useState('1');
  const [attended, setAttended] = useState('1');
  const [note, setNote] = useState('');
  const [syncTotals, setSyncTotals] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const monthlyStats = useMemo(() => {
    const map = new Map<string, {conducted: number; attended: number; sessions: number}>();
    history.forEach((h) => {
      const m = h.date.slice(0, 7);
      const prev = map.get(m) || {conducted: 0, attended: 0, sessions: 0};
      prev.conducted += h.classesConducted;
      prev.attended += h.classesAttended;
      prev.sessions += 1;
      map.set(m, prev);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, v]) => ({
        month,
        conducted: v.conducted,
        attended: v.attended,
        absent: v.conducted - v.attended,
        rate: v.conducted > 0 ? Number(((v.attended / v.conducted) * 100).toFixed(1)) : 0,
      }));
  }, [history]);

  const openCreate = () => {
    setEditingId(null);
    const first = subjects[0];
    setSubjectId(first ? String(first.id) : '');
    setSubjectName(first ? first.name : '');
    setDate(new Date().toISOString().slice(0, 10));
    setConducted('1');
    setAttended('1');
    setNote('');
    setSyncTotals(true);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (entry: AttendanceHistoryEntry) => {
    setEditingId(entry.id);
    setSubjectId(entry.subjectId ? String(entry.subjectId) : '');
    setSubjectName(entry.subjectName);
    setDate(entry.date);
    setConducted(String(entry.classesConducted));
    setAttended(String(entry.classesAttended));
    setNote(entry.note);
    setSyncTotals(false);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubjectPick = (val: string) => {
    setSubjectId(val);
    const found = subjects.find((s) => String(s.id) === val);
    if (found) setSubjectName(found.name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = subjectName.trim();
    const cNum = Number(conducted);
    const aNum = Number(attended);

    if (!cleanName) {
      setFormError('Subject name is required.');
      return;
    }
    if (!Number.isInteger(cNum) || cNum < 1) {
      setFormError('Classes conducted must be at least 1.');
      return;
    }
    if (!Number.isInteger(aNum) || aNum < 0 || aNum > cNum) {
      setFormError('Classes attended must be between 0 and classes conducted.');
      return;
    }

    setFormError(null);
    try {
      if (editingId !== null) {
        await editHistoryRecord(editingId, {
          subjectName: cleanName,
          date,
          classesConducted: cNum,
          classesAttended: aNum,
          note: note.trim(),
        });
      } else {
        await addHistoryRecord({
          subjectId: subjectId ? Number(subjectId) : null,
          subjectName: cleanName,
          date,
          classesConducted: cNum,
          classesAttended: aNum,
          note: note.trim(),
          syncSubjectTotals: Boolean(subjectId && syncTotals),
        });
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save session record.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await removeHistoryRecord(id);
    } catch (err) {
      pushToast('error', 'Delete Failed', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      {/* Monthly Analytics Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Monthly Classes Conducted vs. Attended
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Summary of monthly session volume
            </p>
          </div>

          {monthlyStats.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500">
              No monthly attendance records yet.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyStats} margin={{top: 8, right: 12, left: 0, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="month" tick={{fontSize: 11, fill: '#64748b'}} />
                  <YAxis tick={{fontSize: 11, fill: '#64748b'}} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="conducted" name="Conducted" fill="#6366f1" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="attended" name="Attended" fill="#16a34a" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Monthly Attendance Percentage Trend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Track consistency month over month
            </p>
          </div>

          {monthlyStats.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500">
              Log your first session below to plot trends.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyStats} margin={{top: 8, right: 12, left: 0, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="month" tick={{fontSize: 11, fill: '#64748b'}} />
                  <YAxis domain={[0, 100]} unit="%" tick={{fontSize: 11, fill: '#64748b'}} />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0}%`, 'Rate']}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="rate"
                    name="Attendance %"
                    stroke="#9333ea"
                    strokeWidth={3}
                    dot={{r: 4, fill: '#6366f1'}}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Add / Edit History Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingId !== null ? 'Update Attendance Record' : 'Log Attendance Session'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close session form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {editingId === null && subjects.length > 0 && (
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Linked Subject</span>
                <select
                  value={subjectId}
                  onChange={(e) => handleSubjectPick(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                >
                  <option value="">Custom Subject</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Subject Name</span>
              <input
                type="text"
                required
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Date</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Conducted</span>
              <input
                type="number"
                required
                min={1}
                value={conducted}
                onChange={(e) => setConducted(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Attended</span>
              <input
                type="number"
                required
                min={0}
                value={attended}
                onChange={(e) => setAttended(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional session note (e.g. Lab evaluation, Guest lecture)"
              className="flex-1 min-w-[240px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />

            {editingId === null && subjectId && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncTotals}
                  onChange={(e) => setSyncTotals(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Also add to subject totals</span>
              </label>
            )}
          </div>

          {formError && <p className="text-xs text-red-600 dark:text-red-400 font-medium">{formError}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              {editingId !== null ? 'Save Changes' : 'Save Session'}
            </button>
          </div>
        </form>
      )}

      {/* History Log Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Attendance Record History ({history.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Edit past records or log new classes
            </p>
          </div>

          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white text-xs font-semibold transition-all whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Session</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left font-medium px-5 py-3">Date</th>
                <th className="text-left font-medium px-3 py-3">Subject</th>
                <th className="text-right font-medium px-3 py-3">Conducted</th>
                <th className="text-right font-medium px-3 py-3">Attended</th>
                <th className="text-right font-medium px-3 py-3">Rate</th>
                <th className="text-left font-medium px-3 py-3">Status</th>
                <th className="text-left font-medium px-3 py-3">Notes</th>
                <th className="text-right font-medium px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-xs text-slate-500">
                    No attendance records logged yet. Click &quot;Log Session&quot; to add one.
                  </td>
                </tr>
              ) : (
                history.map((row) => {
                  const pct =
                    row.classesConducted > 0
                      ? (row.classesAttended / row.classesConducted) * 100
                      : 0;
                  const status = getStatusFromPercentage(pct, row.classesConducted);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {row.subjectName}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums">
                        {row.classesConducted}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                        {row.classesAttended}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                        {pct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-3">
                        <StatusIndicator level={status.level} label={status.label} />
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                        {row.note || '—'}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => openEdit(row)}
                          aria-label={`Edit session ${row.date}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(row.id)}
                          aria-label={`Delete session ${row.date}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
