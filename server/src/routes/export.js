import { Router } from 'express';
import { query } from '../db.js';
import { authMiddleware, requireRole } from '../middleware/auth.js';

const router = Router();

function csvEscape(value) {
  const s = value == null ? '' : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** GET /api/export/progress.csv — student exports own progress */
router.get('/progress.csv', authMiddleware, requireRole('student'), async (req, res) => {
  try {
    const studentId = req.user.id;
    const rows = await query(
      `SELECT c.title AS course_title,
              l.title AS lesson_title,
              l.sort_order,
              lp.completed_at,
              lp.time_spent_seconds
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN lessons l ON l.course_id = c.id
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id AND lp.lesson_id = l.id
       WHERE e.student_id = ?
       ORDER BY c.title, l.sort_order`,
      [studentId]
    );

    const header = ['course', 'lesson', 'order', 'completed_at', 'time_spent_seconds'];
    const lines = [header.join(',')];
    for (const r of rows) {
      lines.push(
        [
          csvEscape(r.course_title),
          csvEscape(r.lesson_title),
          r.sort_order,
          r.completed_at ? new Date(r.completed_at).toISOString() : '',
          r.time_spent_seconds ?? 0,
        ].join(',')
      );
    }

    const body = lines.join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="my-progress.csv"');
    return res.send(body);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Export failed' });
  }
});

export default router;
