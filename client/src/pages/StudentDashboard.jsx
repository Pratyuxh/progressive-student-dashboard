import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../api.js';

const PIE_COLORS = ['#818cf8', '#22d3ee', '#f472b6', '#a3e635', '#fb923c', '#fbbf24', '#c084fc'];

function formatDurationSeconds(totalSeconds) {
  const s = Number(totalSeconds) || 0;
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
}

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 shadow-inner shadow-slate-950/50">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 font-display text-3xl font-semibold text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function StudentDashboard() {
  const [summary, setSummary] = useState(null);
  const [courses, setCourses] = useState([]);
  const [series, setSeries] = useState([]);
  const [distribution, setDistribution] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [openCourseId, setOpenCourseId] = useState(null);
  const [lessonsByCourse, setLessonsByCourse] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const enrollmentByCourse = useMemo(() => {
    const m = {};
    for (const e of enrollments) m[e.courseId] = e.enrollmentId;
    return m;
  }, [enrollments]);

  /** Recharts needs numeric `value`; flex parents need fixed chart height (not flex-col without flex-1). */
  const distributionChart = useMemo(() => {
    return (distribution ?? []).map((d, i) => {
      const value = Number(d.value);
      return {
        name: d.name,
        value: Number.isFinite(value) ? value : 0,
        percent: Number(d.percent),
        fill: PIE_COLORS[i % PIE_COLORS.length],
      };
    });
  }, [distribution]);

  const distributionPieSlices = useMemo(
    () => distributionChart.filter((d) => d.value > 0),
    [distributionChart]
  );

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [s, c, t, d, r, e] = await Promise.all([
        api.get('/api/dashboard/summary'),
        api.get('/api/dashboard/course-progress'),
        api.get('/api/dashboard/time-series?days=30'),
        api.get('/api/dashboard/distribution'),
        api.get('/api/dashboard/recommendations'),
        api.get('/api/courses/my-enrollments'),
      ]);
      setSummary(s.data);
      setCourses(c.data.courses ?? []);
      setSeries(t.data.series ?? []);
      setDistribution(d.data.segments ?? []);
      setRecommendations(r.data.recommendations ?? []);
      setEnrollments(e.data.enrollments ?? []);
    } catch {
      setError('Could not load dashboard. Is the API running?');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function toggleCourse(courseId) {
    if (openCourseId === courseId) {
      setOpenCourseId(null);
      return;
    }
    setOpenCourseId(courseId);
    if (lessonsByCourse[courseId]) return;
    try {
      const { data } = await api.get(`/api/lessons?courseId=${courseId}`);
      setLessonsByCourse((prev) => ({ ...prev, [courseId]: data.lessons }));
      await api.post('/api/activity', {
        eventType: 'lesson_view',
        metadata: { courseId, scope: 'outline' },
      });
    } catch {
      setLessonsByCourse((prev) => ({ ...prev, [courseId]: [] }));
    }
  }

  async function completeLesson(courseId, lessonId) {
    const enrollmentId = enrollmentByCourse[courseId];
    if (!enrollmentId) return;
    try {
      await api.post('/api/activity', {
        eventType: 'lesson_complete',
        metadata: { lessonId, enrollmentId, seconds: 120 },
      });
      await loadAll();
      const { data } = await api.get(`/api/lessons?courseId=${courseId}`);
      setLessonsByCourse((prev) => ({ ...prev, [courseId]: data.lessons }));
    } catch {
      setError('Could not mark lesson complete.');
    }
  }

  async function exportCsv() {
    try {
      const res = await api.get('/api/export/progress.csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'my-progress.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Export failed.');
    }
  }

  if (loading) {
    return <p className="text-slate-400">Loading your dashboard…</p>;
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Learning insights
          </h1>
          <p className="mt-2 max-w-xl text-slate-400">
            Completion, study time, and adaptive next steps across your enrolled courses.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center justify-center rounded-lg border border-slate-600 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 hover:bg-slate-800"
        >
          Export CSV
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Completed lessons" value={summary?.completedLessons ?? '—'} />
        <StatCard
          label="Time invested"
          value={summary != null ? `${summary.timeSpentHours} h` : '—'}
          hint="From logged lesson activity"
        />
        <StatCard
          label="Lessons in enrolled courses"
          value={summary?.totalLessonsEnrolled ?? '—'}
        />
        <StatCard
          label="Overall completion"
          value={summary != null ? `${summary.completionPercent}%` : '—'}
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
          <h2 className="font-display text-lg font-semibold text-white">Study minutes (30 days)</h2>
          <p className="text-xs text-slate-500">Built from lesson time events you log.</p>
          <div className="mt-4 h-64 w-full min-w-0 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8 }}
                  labelStyle={{ color: '#e2e8f0' }}
                />
                <Line type="monotone" dataKey="minutes" stroke="#818cf8" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
          <h2 className="font-display text-lg font-semibold text-white">Time by course</h2>
          <p className="text-xs text-slate-500">Share of recorded study seconds.</p>
          <div className="mt-4 space-y-4">
            <div className="h-[260px] w-full min-w-0 sm:h-[280px]">
              {distributionPieSlices.length === 0 ? (
                <p className="flex h-full items-center justify-center text-sm text-slate-500">
                  No study time logged yet — complete a lesson or log time to see this chart.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                    <Pie
                      data={distributionPieSlices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="48%"
                      outerRadius="78%"
                      paddingAngle={2}
                      stroke="#0f172a"
                      strokeWidth={2}
                    >
                      {distributionPieSlices.map((entry, i) => (
                        <Cell key={`${entry.name}-${i}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [formatDurationSeconds(value), 'Time']}
                      contentStyle={{
                        background: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: 8,
                      }}
                      labelStyle={{ color: '#f8fafc', fontWeight: 600 }}
                      itemStyle={{ color: '#5eead4' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-800/80 pt-4 text-sm">
              {distributionChart.map((d) => (
                <li key={d.name} className="flex min-w-[140px] items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm ring-1 ring-slate-700"
                    style={{ backgroundColor: d.fill }}
                    aria-hidden
                  />
                  <span className="text-slate-200">{d.name}</span>
                  <span className="tabular-nums text-teal-300">
                    {formatDurationSeconds(d.value)}
                    {Number.isFinite(d.percent) ? (
                      <span className="text-slate-400"> ({d.percent}%)</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
        <h2 className="font-display text-lg font-semibold text-white">Progress per course</h2>
        <div className="mt-4 space-y-4">
          {courses.map((c) => (
            <div key={c.courseId} className="rounded-xl border border-slate-800/80 bg-slate-950/50">
              <button
                type="button"
                className="flex w-full flex-col gap-2 px-4 py-3 text-left sm:flex-row sm:items-center sm:justify-between"
                onClick={() => toggleCourse(c.courseId)}
              >
                <div>
                  <p className="font-medium text-slate-100">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    {c.lessonsCompleted} / {c.lessonsTotal} lessons · {c.completionPercent}% complete
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                      style={{ width: `${Math.min(100, c.completionPercent)}%` }}
                    />
                  </div>
                  <span className="text-slate-500">{openCourseId === c.courseId ? '▲' : '▼'}</span>
                </div>
              </button>
              {openCourseId === c.courseId && (
                <div className="border-t border-slate-800 px-4 py-3">
                  <ul className="space-y-2">
                    {(lessonsByCourse[c.courseId] ?? []).map((l) => (
                      <li
                        key={l.id}
                        className="flex flex-col gap-2 rounded-lg bg-slate-900/80 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm text-slate-200">{l.title}</p>
                          <p className="text-xs text-slate-500">
                            ~{l.estimatedMinutes} min · {l.timeSpentSeconds}s logged
                          </p>
                        </div>
                        {l.completed ? (
                          <span className="text-xs font-medium text-emerald-400">Completed</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => completeLesson(c.courseId, l.id)}
                            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            Mark complete
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-indigo-950/40 to-slate-900/40 p-5">
        <h2 className="font-display text-lg font-semibold text-white">Adaptive recommendations</h2>
        <p className="text-sm text-slate-400">
          Next steps ranked from your enrollment progress and recent lesson views.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {recommendations.length === 0 && (
            <li className="text-sm text-slate-500">You&apos;re all caught up — nice work.</li>
          )}
          {recommendations.map((rec) => (
            <li
              key={`${rec.courseId}-${rec.lessonId}`}
              className="rounded-xl border border-indigo-500/20 bg-slate-950/60 p-4"
            >
              <p className="text-xs uppercase tracking-wide text-indigo-300">{rec.courseTitle}</p>
              <p className="mt-1 font-medium text-white">{rec.lessonTitle}</p>
              <p className="mt-2 text-xs text-slate-400">{rec.reason}</p>
              <p className="mt-2 text-xs text-slate-500">About {rec.estimatedMinutes} min</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
