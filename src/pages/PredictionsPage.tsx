import React, {useMemo, useState} from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {AlertCircle, Bot, Loader2} from 'lucide-react';
import {StatusIndicator} from '../components/StatusBadge';
import {useAttendance} from '../context/AttendanceContext';
import {useToast} from '../context/ToastContext';
import type {AiPredictionInsight} from '../types';
import {buildPredictionTrajectory, getStatusFromPercentage} from '../utils/attendanceMath';

export function PredictionsPage() {
  const {subjects, overall, profile, buildAiContext} = useAttendance();
  const {pushToast} = useToast();

  const [scope, setScope] = useState<'overall' | number>('overall');
  const [upcomingClasses, setUpcomingClasses] = useState(12);
  const [plannedAttend, setPlannedAttend] = useState(10);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiInsight, setAiInsight] = useState<AiPredictionInsight | null>(null);

  const activeScope = useMemo(() => {
    if (scope === 'overall') {
      return {
        name: 'Overall Attendance',
        total: overall.totalClasses,
        attended: overall.attendedClasses,
        targetPct: profile.defaultTargetPct,
      };
    }
    const found = subjects.find((s) => s.id === scope);
    if (!found) {
      return {
        name: 'Overall Attendance',
        total: overall.totalClasses,
        attended: overall.attendedClasses,
        targetPct: profile.defaultTargetPct,
      };
    }
    return {
      name: found.name,
      total: found.totalClasses,
      attended: found.attendedClasses,
      targetPct: found.targetPct,
    };
  }, [scope, subjects, overall, profile.defaultTargetPct]);

  const clampedUpcoming = Math.max(1, Math.min(120, Number.isFinite(upcomingClasses) ? upcomingClasses : 1));
  const clampedAttend = Math.max(0, Math.min(clampedUpcoming, Number.isFinite(plannedAttend) ? plannedAttend : 0));

  const trajectory = useMemo(
    () =>
      buildPredictionTrajectory(
        activeScope.total,
        activeScope.attended,
        clampedUpcoming,
        clampedAttend,
        activeScope.targetPct,
      ),
    [activeScope, clampedUpcoming, clampedAttend],
  );

  const currentPct = activeScope.total > 0 ? (activeScope.attended / activeScope.total) * 100 : 0;
  const projectedStatus = getStatusFromPercentage(
    trajectory.finalCustomPct,
    activeScope.total + clampedUpcoming,
  );
  const delta = trajectory.finalCustomPct - currentPct;

  const handleGenerateAiForecast = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/predict', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          context: buildAiContext(),
          upcomingClasses: clampedUpcoming,
          plannedAttend: clampedAttend,
          projectedPct: trajectory.finalCustomPct,
          scopeName: activeScope.name,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'Failed to generate AI forecast.');
      }
      setAiInsight(payload as AiPredictionInsight);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch AI forecast.';
      setAiError(msg);
      pushToast('error', 'AI Prediction Unavailable', msg);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls & Outcome Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Scenario Simulator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Adjust upcoming classes to preview your future percentage.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Scope</span>
              <select
                value={scope}
                onChange={(e) => {
                  const v = e.target.value;
                  setScope(v === 'overall' ? 'overall' : Number(v));
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="overall">Overall Attendance ({overall.percentage.toFixed(1)}%)</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.totalClasses > 0 ? ((s.attendedClasses / s.totalClasses) * 100).toFixed(1) : '0.0'}%)
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Upcoming Classes / Working Days
              </span>
              <input
                type="number"
                min={1}
                max={120}
                value={upcomingClasses}
                onChange={(e) => {
                  const next = Math.max(1, Math.min(120, Number(e.target.value) || 1));
                  setUpcomingClasses(next);
                  if (plannedAttend > next) setPlannedAttend(next);
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Classes You Plan to Attend
                </span>
                <span className="font-mono font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {clampedAttend} attend · {clampedUpcoming - clampedAttend} miss
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={clampedUpcoming}
                value={clampedAttend}
                onChange={(e) => setPlannedAttend(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span>0 (Miss All)</span>
                <span>{Math.round(clampedUpcoming / 2)}</span>
                <span>{clampedUpcoming} (Attend All)</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={aiLoading}
            onClick={handleGenerateAiForecast}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:opacity-60 text-white text-xs font-semibold transition-all"
          >
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
            <span>{aiLoading ? 'Analyzing Forecast...' : 'Get AttendAI Forecast'}</span>
          </button>
        </section>

        {/* Chart + Scenario Metrics */}
        <section className="lg:col-span-8 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Current Rate</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1">{currentPct.toFixed(1)}%</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Projected Plan</p>
              <p className="text-xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
                {trajectory.finalCustomPct.toFixed(1)}%
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                {delta >= 0 ? '+' : ''}
                {delta.toFixed(1)}% change
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">If Attend All</p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                {trajectory.finalAttendAllPct.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Projected Status</p>
              <div className="mt-2">
                <StatusIndicator level={projectedStatus.level} label={projectedStatus.label} />
              </div>
              <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                Target: {activeScope.targetPct}%
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Attendance Projection Curve ({activeScope.name})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Comparing your planned attendance against Attend All, 80% Pace, and Miss All scenarios
              </p>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trajectory.points} margin={{top: 10, right: 16, left: 0, bottom: 4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="label" tick={{fontSize: 11, fill: '#64748b'}} />
                  <YAxis domain={[0, 100]} unit="%" tick={{fontSize: 11, fill: '#64748b'}} />
                  <Tooltip
                    formatter={(value) => [`${value ?? 0}%`]}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Legend />
                  <ReferenceLine
                    y={activeScope.targetPct}
                    stroke="#7c3aed"
                    strokeDasharray="4 4"
                    label={{
                      value: `Target ${activeScope.targetPct}%`,
                      position: 'insideBottomRight',
                      fill: '#7c3aed',
                      fontSize: 11,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="attendAllPct"
                    name="Attend All"
                    stroke="#16a34a"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="customPct"
                    name="Your Plan"
                    stroke="#2563eb"
                    strokeWidth={3}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="pace80Pct"
                    name="80% Pace"
                    stroke="#d97706"
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="missAllPct"
                    name="Miss All"
                    stroke="#dc2626"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Real Gemini Prediction Insight */}
          {aiError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 flex items-start gap-3 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">AI Prediction Service Unavailable</p>
                <p className="mt-0.5">{aiError}</p>
              </div>
            </div>
          )}

          {aiInsight && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {aiInsight.headline}
                  </h3>
                </div>
                <StatusIndicator
                  level={
                    aiInsight.verdict === 'safe'
                      ? 'green'
                      : aiInsight.verdict === 'caution'
                      ? 'yellow'
                      : 'red'
                  }
                  label={
                    aiInsight.verdict === 'safe'
                      ? 'Forecast Safe'
                      : aiInsight.verdict === 'caution'
                      ? 'Monitor Closely'
                      : 'Action Required'
                  }
                />
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {aiInsight.analysis}
              </p>

              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-5">
                {aiInsight.recommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
