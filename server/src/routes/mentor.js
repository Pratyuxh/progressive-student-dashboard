import { Router } from 'express';
import { query } from '../db.js';
import { authMiddleware, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware, requireRole('mentor'));

/** GET /api/mentor/overview — all students with aggregate stats */
router.get('/overview', async (_req, res) => {
  try {
    const rows = await query(
      `SELECT u.id, u.email, u.display_name,
              COUNT(DISTINCT e.id) AS courses_enrolled,
              COALESCE(SUM(CASE WHEN lp.completed_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS lessons_completed,
              COALESCE(SUM(lp.time_spent_seconds), 0) AS time_spent_seconds
       FROM users u
       LEFT JOIN enrollments e ON e.student_id = u.id
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id
       WHERE u.role = 'student'
       GROUP BY u.id, u.email, u.display_name
       ORDER BY u.display_name`
    );
    return res.json({
      students: rows.map((r) => ({
        id: r.id,
        email: r.email,
        displayName: r.display_name,
        coursesEnrolled: Number(r.courses_enrolled ?? 0),
        lessonsCompleted: Number(r.lessons_completed ?? 0),
        timeSpentSeconds: Number(r.time_spent_seconds ?? 0),
      })),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load mentor overview' });
  }
});

/** GET /api/mentor/students/:id */
router.get('/students/:id', async (req, res) => {
  try {
    const studentId = Number(req.params.id);
    const users = await query(`SELECT id, email, display_name FROM users WHERE id = ? AND role = 'student' LIMIT 1`, [
      studentId,
    ]);
    if (!users.length) return res.status(404).json({ error: 'Student not found' });

    const summaryRows = await query(
      `SELECT COUNT(CASE WHEN lp.completed_at IS NOT NULL THEN 1 END) AS completed,
              COUNT(l.id) AS total_lessons,
              COALESCE(SUM(lp.time_spent_seconds), 0) AS seconds
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN lessons l ON l.course_id = c.id
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id AND lp.lesson_id = l.id
       WHERE e.student_id = ?`,
      [studentId]
    );
    const s = summaryRows[0];
    const total = Number(s.total_lessons) || 1;
    const completed = Number(s.completed);

    const courses = await query(
      `SELECT c.id AS course_id, c.title,
              COUNT(l.id) AS lesson_count,
              SUM(CASE WHEN lp.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS completed_count,
              COALESCE(SUM(lp.time_spent_seconds), 0) AS time_spent_seconds
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN lessons l ON l.course_id = c.id
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id AND lp.lesson_id = l.id
       WHERE e.student_id = ?
       GROUP BY c.id, c.title`,
      [studentId]
    );

    return res.json({
      student: users[0],
      summary: {
        completedLessons: completed,
        totalLessons: Number(s.total_lessons),
        completionPercent: Math.round((completed / total) * 1000) / 10,
        timeSpentSeconds: Number(s.seconds),
      },
      courses: courses.map((c) => ({
        courseId: c.course_id,
        title: c.title,
        lessonsTotal: Number(c.lesson_count),
        lessonsCompleted: Number(c.completed_count),
        completionPercent:
          c.lesson_count > 0
            ? Math.round((Number(c.completed_count) / Number(c.lesson_count)) * 1000) / 10
            : 0,
        timeSpentSeconds: Number(c.time_spent_seconds),
      })),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load student detail' });
  }
});

export default router;
