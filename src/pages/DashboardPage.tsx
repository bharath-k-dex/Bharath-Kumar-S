import React, {useMemo} from 'react';
import {Link} from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {ArrowUpRight, Bot, Calculator, Check, Plus, X} from 'lucide-react';
import {CircularProgress} from '../components/CircularProgress';
import {StatusIndicator} from '../components/StatusBadge';
import {useAttendance} from '../context/AttendanceContext';
import {calculateAttendance} from '../utils/attendanceMath';

export function DashboardPage() {
  const {profile, subjects, history, overall, loading, saving, quickMarkSubject} = useAttendance();

  const subjectChartData = useMemo(() => {
    return subjects.map((s) => {
      const calc = calculateAttendance(s.totalClasses, s.attendedClasses, s.targetPct);
      return {
        id: s.id,
        name: s.name.length > 18 ? `${s.name.slice(0, 17)}…` : s.name,
        fullName: s.name,
        percentage: Number(calc.percentage.toFixed(1)),
        level: calc.statusLevel,
        attended: s.attendedClasses,
        total: s.totalClasses,
      };
    });
  }, [subjects]);

  const monthlyTrendData = useMemo(() => {
    const map = new Map<string, {conducted: number; attended: number}>();
    history.forEach((h) => {
      const month = h.date.slice(0, 7);
      const prev = map.get(month) || {conducted: 0, attended: 0};
      prev.conducted += h.classesConducted;
      prev.attended += h.classesAttended;
      map.set(month, prev);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, val]) => ({
        month,
        percentage: val.conducted > 0 ? Number(((val.attended / val.conducted) * 100).toFixed(1)) : 0,
        conducted: val.conducted,
        attended: val.attended,
      }));
  }, [history]);

  if (loading && subjects.length === 0) {
    return (
      <div className="space-y-6">
        <div className="h-36 rounded-2xl bg-gradient-to-r from-blue-600/15 to-purple-600/15 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Summary Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-blue-100">
              AttendAI – Smart Attendance Tracker · {profile.studentName}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              Stay comfortably ahead of your {profile.defaultTargetPct}% attendance goal.
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              {overall.summaryText}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/calculator"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-indigo-700 hover:bg-blue-50 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Calculator className="w-4 h-4" />
              <span>Open Calculator</span>
            </Link>
            <Link
              to="/assistant"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Bot className="w-4 h-4" />
              <span>Ask AttendAI</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Top KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Classes Conducted</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
            {overall.totalClasses}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across {subjects.length} active subject{subjects.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Classes Attended</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-2">
            {overall.attendedClasses}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            Target: {profile.defaultTargetPct}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Classes Absent</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
            {overall.absentClasses}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {overall.classesNeeded > 0
              ? `Need +${overall.classesNeeded} consecutive`
              : `Safe skip buffer: ${overall.safeAbsences}`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Attendance Status</p>
          <div className="flex items-baseline gap-2.5 mt-2">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {overall.percentage.toFixed(1)}%
            </p>
          </div>
          <div className="mt-1.5">
            <StatusIndicator level={overall.statusLevel} label={overall.statusLabel} />
          </div>
        </div>
      </section>

      {/* Circular Gauge + Subject Bar Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col items-center justify-between text-center">
          <div className="w-full flex items-center justify-between text-left">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Attendance Gauge
            </h3>
            <StatusIndicator level={overall.statusLevel} label={overall.statusLabel} />
          </div>

          <div className="my-5">
            <CircularProgress
              percentage={overall.percentage}
              statusLevel={overall.statusLevel}
              statusLabel={overall.statusLabel}
            />
          </div>

          <div className="w-full grid grid-cols-3 gap-2 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <div className="font-semibold text-emerald-600 dark:text-emerald-400">85%+</div>
              <div className="text-slate-500 dark:text-slate-400 mt-0.5">On Track</div>
            </div>
            <div>
              <div className="font-semibold text-amber-600 dark:text-amber-400">75–84%</div>
              <div className="text-slate-500 dark:text-slate-400 mt-0.5">Caution</div>
            </div>
            <div>
              <div className="font-semibold text-red-600 dark:text-red-400">&lt; 75%</div>
              <div className="text-slate-500 dark:text-slate-400 mt-0.5">At Risk</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Subject-Wise Attendance vs. {profile.defaultTargetPct}% Target
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Green ≥ 85% · Yellow 75–84% · Red &lt; 75%
              </p>
            </div>
            <Link
              to="/subjects"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              <span>Manage subjects</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {subjectChartData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">No subjects added yet.</p>
              <Link
                to="/subjects"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Subject</span>
              </Link>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectChartData} margin={{top: 10, right: 16, left: 0, bottom: 4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{fontSize: 11, fill: '#64748b'}} />
                  <YAxis domain={[0, 100]} unit="%" tick={{fontSize: 11, fill: '#64748b'}} />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0}%`, 'Attendance']}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine
                    y={profile.defaultTargetPct}
                    stroke="#7c3aed"
                    strokeDasharray="4 4"
                    label={{
                      value: `Target ${profile.defaultTargetPct}%`,
                      position: 'insideTopRight',
                      fill: '#7c3aed',
                      fontSize: 11,
                    }}
                  />
                  <Bar dataKey="percentage" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                    {subjectChartData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={
                          entry.level === 'green'
                            ? '#16a34a'
                            : entry.level === 'yellow'
                            ? '#d97706'
                            : '#dc2626'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Monthly Trend + Quick Check-In Table */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Monthly Attendance Trend
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Aggregated from logged attendance sessions
              </p>
            </div>
            <Link
              to="/history"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              View log
            </Link>
          </div>

          {monthlyTrendData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-500 dark:text-slate-400">
              Log attendance sessions in History to view monthly trends.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTrendData} margin={{top: 8, right: 12, left: 0, bottom: 0}}>
                  <defs>
                    <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="month" tick={{fontSize: 11, fill: '#64748b'}} />
                  <YAxis domain={[0, 100]} unit="%" tick={{fontSize: 11, fill: '#64748b'}} />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0}%`, 'Monthly Rate']}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="percentage"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    fill="url(#trendGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Quick Session Check-In
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mark today&apos;s classes in one click to update totals and history
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left font-medium px-5 py-2.5">Subject</th>
                  <th className="text-right font-medium px-3 py-2.5">Attended / Total</th>
                  <th className="text-right font-medium px-3 py-2.5">Rate</th>
                  <th className="text-left font-medium px-3 py-2.5">Status</th>
                  <th className="text-right font-medium px-5 py-2.5">Quick Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {subjects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      No subjects yet. Add one in the Subjects tab to start tracking.
                    </td>
                  </tr>
                ) : (
                  subjects.map((sub) => {
                    const calc = calculateAttendance(sub.totalClasses, sub.attendedClasses, sub.targetPct);
                    return (
                      <tr key={sub.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {sub.name}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {sub.attendedClasses} / {sub.totalClasses}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-xs font-semibold">
                          {calc.percentage.toFixed(1)}%
                        </td>
                        <td className="px-3 py-3">
                          <StatusIndicator level={calc.statusLevel} label={calc.statusLabel} />
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              disabled={saving}
                              onClick={() => quickMarkSubject(sub, true)}
                              title="Mark +1 Attended"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-medium transition-colors"
                            >
                              <Check className="w-3 h-3" />
                              <span>+1</span>
                            </button>
                            <button
                              disabled={saving}
                              onClick={() => quickMarkSubject(sub, false)}
                              title="Mark +1 Absent"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60 text-xs font-medium transition-colors"
                            >
                              <X className="w-3 h-3" />
                              <span>Miss</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
