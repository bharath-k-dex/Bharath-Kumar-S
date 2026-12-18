import React, {useMemo, useState} from 'react';
import {AlertCircle, BookmarkPlus, RotateCcw, Save} from 'lucide-react';
import {CircularProgress} from '../components/CircularProgress';
import {StatusIndicator} from '../components/StatusBadge';
import {useAttendance} from '../context/AttendanceContext';
import {useToast} from '../context/ToastContext';
import {calculateAttendance} from '../utils/attendanceMath';

export function CalculatorPage() {
  const {profile, saveProfile, addSubject, saving} = useAttendance();
  const {pushToast} = useToast();

  const [studentName, setStudentName] = useState(profile.studentName);
  const [subjectName, setSubjectName] = useState('Algorithms & Complexity');
  const [totalInput, setTotalInput] = useState('40');
  const [attendedInput, setAttendedInput] = useState('28');
  const [requiredInput, setRequiredInput] = useState(String(profile.defaultTargetPct || 75));

  const parsedTotal = totalInput.trim() === '' ? NaN : Number(totalInput);
  const parsedAttended = attendedInput.trim() === '' ? NaN : Number(attendedInput);
  const parsedRequired = requiredInput.trim() === '' ? NaN : Number(requiredInput);

  const result = useMemo(
    () => calculateAttendance(parsedTotal, parsedAttended, parsedRequired),
    [parsedTotal, parsedAttended, parsedRequired],
  );

  const handleReset = () => {
    setSubjectName('');
    setTotalInput('0');
    setAttendedInput('0');
    setRequiredInput('75');
    pushToast('info', 'Calculator Reset', 'All calculator inputs cleared to defaults.');
  };

  const handleSaveProfile = async () => {
    const cleanName = studentName.trim();
    if (!cleanName) {
      pushToast('error', 'Missing Student Name', 'Please enter your name before saving profile.');
      return;
    }
    const target = Number.isInteger(parsedRequired) && parsedRequired >= 1 && parsedRequired <= 100
      ? parsedRequired
      : 75;
    try {
      await saveProfile(cleanName, target);
    } catch (err) {
      pushToast('error', 'Save Failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSaveSubject = async () => {
    if (!result.isValid) {
      pushToast('error', 'Fix Inputs First', result.errorMessage || 'Invalid attendance numbers.');
      return;
    }
    const cleanSubject = subjectName.trim();
    if (!cleanSubject) {
      pushToast('error', 'Missing Subject Name', 'Enter a subject name to add it to your tracker.');
      return;
    }
    try {
      await addSubject({
        name: cleanSubject,
        totalClasses: result.totalClasses,
        attendedClasses: result.attendedClasses,
        targetPct: Math.round(result.requiredPct),
      });
    } catch (err) {
      pushToast('error', 'Could not save subject', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Input Form */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Live Attendance Calculator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Results recalculate automatically as you type.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Student Name</span>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g. Alex Morgan"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Subject Name</span>
              <input
                type="text"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Computer Networks"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Total Classes Conducted
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={totalInput}
                  onChange={(e) => setTotalInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Classes Attended
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={attendedInput}
                  onChange={(e) => setAttendedInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Required Attendance Percentage (%)
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  value={requiredInput}
                  onChange={(e) => setRequiredInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="flex items-center gap-1 shrink-0">
                  {[75, 80, 85, 90].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setRequiredInput(String(pct))}
                      className={`px-2.5 py-2 rounded-lg text-xs font-mono font-medium border transition-colors ${
                        Number(requiredInput) === pct
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            </label>
          </div>

          {!result.isValid && result.errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/50 p-3.5 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{result.errorMessage}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving || !result.isValid}
              onClick={handleSaveSubject}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 text-white text-xs font-semibold transition-all whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Save to Subjects</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveProfile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Profile</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </section>

        {/* Live Calculation Results */}
        <section className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <CircularProgress
                percentage={result.percentage}
                statusLevel={result.statusLevel}
                statusLabel={result.statusLabel}
                size={170}
                strokeWidth={13}
                subtitle={subjectName.trim() || 'Subject Rate'}
              />

              <div className="flex-1 space-y-4 w-full">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {studentName.trim() || 'Student'} · Target {result.requiredPct}%
                    </p>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {subjectName.trim() || 'Calculated Subject'}
                    </h3>
                  </div>
                  <StatusIndicator level={result.statusLevel} label={result.statusLabel} />
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
                  {result.summaryText}
                </p>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Absent</div>
                    <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
                      {result.absentClasses}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Safe to Miss</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {result.safeAbsences}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Classes Needed</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-0.5">
                      {result.impossibleTarget ? '∞' : result.classesNeeded}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Milestone Breakdown Grid (75%, 80%, 85%, 90%) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Target Milestone Roadmap (75% · 80% · 85% · 90%)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Exact classes required or safe absence allowance for standard academic benchmarks
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {result.milestones.map((m) => (
                <div
                  key={m.targetPct}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {m.targetPct}% Target
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{m.message}</p>
                  </div>
                  <span
                    className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                      m.status === 'met'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : m.status === 'impossible'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    {m.status === 'met'
                      ? `+${m.safeAbsences} skip`
                      : m.status === 'impossible'
                      ? 'N/A'
                      : `+${m.classesNeeded} req`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
