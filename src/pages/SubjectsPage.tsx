import React, {useMemo, useState} from 'react';
import {Check, Edit2, Plus, Search, Trash2, X} from 'lucide-react';
import {StatusIndicator} from '../components/StatusBadge';
import {useAttendance} from '../context/AttendanceContext';
import {useToast} from '../context/ToastContext';
import type {SubjectRecord} from '../types';
import {calculateAttendance} from '../utils/attendanceMath';

export function SubjectsPage() {
  const {subjects, profile, addSubject, editSubject, removeSubject, quickMarkSubject, saving} =
    useAttendance();
  const {pushToast} = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'green' | 'yellow' | 'red'>('all');

  // Add / Edit form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [totalClasses, setTotalClasses] = useState('30');
  const [attendedClasses, setAttendedClasses] = useState('25');
  const [targetPct, setTargetPct] = useState(String(profile.defaultTargetPct || 75));
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateForm = () => {
    setEditingId(null);
    setName('');
    setTotalClasses('20');
    setAttendedClasses('16');
    setTargetPct(String(profile.defaultTargetPct || 75));
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (sub: SubjectRecord) => {
    setEditingId(sub.id);
    setName(sub.name);
    setTotalClasses(String(sub.totalClasses));
    setAttendedClasses(String(sub.attendedClasses));
    setTargetPct(String(sub.targetPct));
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const total = Number(totalClasses);
    const attended = Number(attendedClasses);
    const target = Number(targetPct);

    if (!cleanName) {
      setFormError('Subject name is required.');
      return;
    }
    const validation = calculateAttendance(total, attended, target);
    if (!validation.isValid) {
      setFormError(validation.errorMessage || 'Invalid class counts.');
      return;
    }

    setFormError(null);
    try {
      if (editingId !== null) {
        await editSubject(editingId, {
          name: cleanName,
          totalClasses: total,
          attendedClasses: attended,
          targetPct: target,
        });
      } else {
        await addSubject({
          name: cleanName,
          totalClasses: total,
          attendedClasses: attended,
          targetPct: target,
        });
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save subject.');
    }
  };

  const handleDelete = async (sub: SubjectRecord) => {
    try {
      await removeSubject(sub.id);
    } catch (err) {
      pushToast('error', 'Delete Failed', err instanceof Error ? err.message : undefined);
    }
  };

  const filteredSubjects = useMemo(() => {
    return subjects
      .map((s) => ({
        subject: s,
        calc: calculateAttendance(s.totalClasses, s.attendedClasses, s.targetPct),
      }))
      .filter(({subject, calc}) => {
        if (search.trim() && !subject.name.toLowerCase().includes(search.trim().toLowerCase())) {
          return false;
        }
        if (statusFilter !== 'all' && calc.statusLevel !== statusFilter) {
          return false;
        }
        return true;
      });
  }, [subjects, search, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subjects..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {[
              {id: 'all', label: 'All'},
              {id: 'green', label: 'On Track (≥85%)'},
              {id: 'yellow', label: 'Caution (75–84%)'},
              {id: 'red', label: 'At Risk (<75%)'},
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Subject</span>
        </button>
      </div>

      {/* Add/Edit Inline Form Drawer */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingId !== null ? 'Edit Subject' : 'Add New Subject'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Subject Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Artificial Intelligence"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Total Classes</span>
              <input
                type="number"
                required
                min={0}
                step={1}
                value={totalClasses}
                onChange={(e) => setTotalClasses(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Attended Classes</span>
              <input
                type="number"
                required
                min={0}
                step={1}
                value={attendedClasses}
                onChange={(e) => setAttendedClasses(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Target %</span>
              <input
                type="number"
                required
                min={1}
                max={100}
                step={1}
                value={targetPct}
                onChange={(e) => setTargetPct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </label>
          </div>

          {formError && (
            <p className="text-xs text-red-600 dark:text-red-400 font-medium">{formError}</p>
          )}

          <div className="flex items-center justify-end gap-2">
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
              {editingId !== null ? 'Update Subject' : 'Save Subject'}
            </button>
          </div>
        </form>
      )}

      {/* Subject Cards Grid */}
      {filteredSubjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No subjects match your current filter.
          </p>
          <button
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Subject</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSubjects.map(({subject, calc}) => (
            <article
              key={subject.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {subject.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                      Target: {subject.targetPct}%
                    </p>
                  </div>
                  <StatusIndicator level={calc.statusLevel} label={calc.statusLabel} />
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Current Rate</span>
                    <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {calc.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        calc.statusLevel === 'green'
                          ? 'bg-emerald-500'
                          : calc.statusLevel === 'yellow'
                          ? 'bg-amber-500'
                          : 'bg-red-500'
                      }`}
                      style={{width: `${Math.min(100, calc.percentage)}%`}}
                    />
                  </div>
                </div>

                <dl className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 p-2">
                    <dt className="text-slate-500 dark:text-slate-400">Total</dt>
                    <dd className="font-mono font-semibold tabular-nums mt-0.5">{subject.totalClasses}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 p-2">
                    <dt className="text-slate-500 dark:text-slate-400">Attended</dt>
                    <dd className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {subject.attendedClasses}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 p-2">
                    <dt className="text-slate-500 dark:text-slate-400">Absent</dt>
                    <dd className="font-mono font-semibold tabular-nums text-red-600 dark:text-red-400 mt-0.5">
                      {calc.absentClasses}
                    </dd>
                  </div>
                </dl>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {calc.classesNeeded > 0
                    ? `Attend ${calc.classesNeeded} consecutive class${calc.classesNeeded === 1 ? '' : 'es'} to hit ${subject.targetPct}%.`
                    : calc.safeAbsences > 0
                    ? `Safe to miss up to ${calc.safeAbsences} class${calc.safeAbsences === 1 ? '' : 'es'}.`
                    : 'On target with zero skip buffer.'}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={saving}
                    onClick={() => quickMarkSubject(subject, true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-medium"
                  >
                    <Check className="w-3 h-3" />
                    <span>+1 Present</span>
                  </button>
                  <button
                    disabled={saving}
                    onClick={() => quickMarkSubject(subject, false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 hover:bg-red-100 text-xs font-medium"
                  >
                    <X className="w-3 h-3" />
                    <span>+1 Absent</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditForm(subject)}
                    aria-label={`Edit ${subject.name}`}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(subject)}
                    aria-label={`Delete ${subject.name}`}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
