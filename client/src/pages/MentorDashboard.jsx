import { useEffect, useState } from 'react';
import api from '../api.js';
import { hoursFromSeconds } from '../lib/timeFormat.js';

export default function MentorDashboard() {
  const [students, setStudents] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/api/mentor/overview');
        setStudents(data.students ?? []);
      } catch {
        setError('Could not load students.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    (async () => {
      try {
        const { data } = await api.get(`/api/mentor/students/${selectedId}`);
        setDetail(data);
      } catch {
        setDetail(null);
      }
    })();
  }, [selectedId]);

  if (loading) return <p className="text-slate-400">Loading mentor overview…</p>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Mentor dashboard</h1>
        <p className="mt-2 text-slate-400">
          Monitor enrollment breadth, completion counts, and time on task across learners.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/40">
        <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
          <thead className="bg-slate-950/80 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Student</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Courses</th>
              <th className="px-4 py-3 font-medium">Lessons done</th>
              <th className="px-4 py-3 font-medium">Study hours</th>
              <th className="px-4 py-3 font-medium">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {students.map((s) => (
              <tr key={s.id} className="hover:bg-slate-800/40">
                <td className="px-4 py-3 font-medium text-slate-100">{s.displayName}</td>
                <td className="px-4 py-3 text-slate-400">{s.email}</td>
                <td className="px-4 py-3 text-slate-300">{s.coursesEnrolled}</td>
                <td className="px-4 py-3 text-slate-300">{s.lessonsCompleted}</td>
                <td className="px-4 py-3 text-slate-300">{hoursFromSeconds(s.timeSpentSeconds)}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setSelectedId(s.id === selectedId ? null : s.id)}
                    className="text-indigo-400 hover:text-indigo-300"
                  >
                    {selectedId === s.id ? 'Hide' : 'View'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/60 p-6">
          <h2 className="font-display text-xl font-semibold text-white">{detail.student.display_name}</h2>
          <p className="text-sm text-slate-400">{detail.student.email}</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase text-slate-500">Lessons completed</dt>
              <dd className="text-lg font-semibold text-white">
                {detail.summary.completedLessons} / {detail.summary.totalLessons}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-slate-500">Completion</dt>
              <dd className="text-lg font-semibold text-white">{detail.summary.completionPercent}%</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-slate-500">Time (hours)</dt>
              <dd className="text-lg font-semibold text-white">
                {hoursFromSeconds(detail.summary.timeSpentSeconds)}
              </dd>
            </div>
          </dl>
          <h3 className="mt-6 text-sm font-semibold text-slate-300">Per course</h3>
          <ul className="mt-2 space-y-2">
            {detail.courses.map((c) => (
              <li
                key={c.courseId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-3 py-2 text-sm"
              >
                <span className="text-slate-200">{c.title}</span>
                <span className="text-slate-400">
                  {c.lessonsCompleted}/{c.lessonsTotal} · {c.completionPercent}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
