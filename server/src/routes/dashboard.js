import { Router } from 'express';
import { query } from '../db.js';
import { authMiddleware, requireRole } from '../middleware/auth.js';
import { buildRecommendations } from '../services/recommendations.js';

const router = Router();

router.use(authMiddleware, requireRole('student'));

/** GET /api/dashboard/summary */
router.get('/summary', async (req, res) => {
  try {
    const studentId = req.user.id;
    const completedRows = await query(
      `SELECT COUNT(*) AS c
       FROM lesson_progress lp
       JOIN enrollments e ON e.id = lp.enrollment_id
       WHERE e.student_id = ? AND lp.completed_at IS NOT NULL`,
      [studentId]
    );
    const timeRows = await query(
      `SELECT COALESCE(SUM(lp.time_spent_seconds), 0) AS total
       FROM lesson_progress lp
       JOIN enrollments e ON e.id = lp.enrollment_id
       WHERE e.student_id = ?`,
      [studentId]
    );
    const enrolledRows = await query(
      `SELECT COUNT(DISTINCT e.id) AS enrollments,
              COUNT(l.id) AS total_lessons
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN lessons l ON l.course_id = c.id
       WHERE e.student_id = ?`,
      [studentId]
    );
    const completed = Number(completedRows[0]?.c ?? 0);
    const totalLessons = Number(enrolledRows[0]?.total_lessons ?? 0);
    const totalSeconds = Number(timeRows[0]?.total ?? 0);
    return res.json({
      completedLessons: completed,
      totalLessonsEnrolled: totalLessons,
      timeSpentSeconds: totalSeconds,
      timeSpentHours: Math.round((totalSeconds / 3600) * 100) / 100,
      completionPercent:
        totalLessons > 0 ? Math.round((completed / totalLessons) * 1000) / 10 : 0,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load summary' });
  }
});

/** GET /api/dashboard/course-progress */
router.get('/course-progress', async (req, res) => {
  try {
    const studentId = req.user.id;
    const rows = await query(
      `SELECT c.id AS course_id, c.title,
              COUNT(l.id) AS lesson_count,
              SUM(CASE WHEN lp.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS completed_count,
              COALESCE(SUM(lp.time_spent_seconds), 0) AS time_spent_seconds
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN lessons l ON l.course_id = c.id
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id AND lp.lesson_id = l.id
       WHERE e.student_id = ?
       GROUP BY c.id, c.title
       ORDER BY c.title`,
      [studentId]
    );
    const courses = rows.map((r) => {
      const total = Number(r.lesson_count);
      const done = Number(r.completed_count);
      return {
        courseId: r.course_id,
        title: r.title,
        lessonsTotal: total,
        lessonsCompleted: done,
        completionPercent: total > 0 ? Math.round((done / total) * 1000) / 10 : 0,
        timeSpentSeconds: Number(r.time_spent_seconds),
      };
    });
    return res.json({ courses });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load course progress' });
  }
});

/** GET /api/dashboard/time-series?days=30 */
router.get('/time-series', async (req, res) => {
  try {
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
    const studentId = req.user.id;
    const rows = await query(
      `SELECT DATE(created_at) AS d,
              SUM(CASE
                WHEN event_type = 'lesson_time' AND JSON_EXTRACT(metadata, '$.seconds') IS NOT NULL
                THEN CAST(JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.seconds')) AS UNSIGNED)
                ELSE 0
              END) AS seconds
       FROM activity_events
       WHERE user_id = ?
         AND created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(created_at)
       ORDER BY d ASC`,
      [studentId, days]
    );

    const map = new Map(rows.map((r) => [r.d.toISOString?.().slice(0, 10) ?? String(r.d).slice(0, 10), Number(r.seconds)]));
    const series = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const dt = new Date(today);
      dt.setDate(dt.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      series.push({ date: key, seconds: map.get(key) ?? 0, minutes: Math.round(((map.get(key) ?? 0) / 60) * 10) / 10 });
    }
    return res.json({ days, series });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load time series' });
  }
});

/** GET /api/dashboard/distribution — for pie/donut (time by course) */
router.get('/distribution', async (req, res) => {
  try {
    const studentId = req.user.id;
    const rows = await query(
      `SELECT c.title,
              COALESCE(SUM(lp.time_spent_seconds), 0) AS seconds
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id
       WHERE e.student_id = ?
       GROUP BY c.id, c.title`,
      [studentId]
    );
    const total = rows.reduce((s, r) => s + Number(r.seconds), 0) || 1;
    const segments = rows.map((r) => {
      const value = Number(r.seconds);
      return {
        name: r.title,
        value: Number.isFinite(value) ? value : 0,
        percent: Math.round((Number(r.seconds) / total) * 1000) / 10,
      };
    });
    return res.json({ segments, totalSeconds: total });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load distribution' });
  }
});

/** GET /api/dashboard/recommendations */
router.get('/recommendations', async (req, res) => {
  try {
    const studentId = req.user.id;
    const courseRows = await query(
      `SELECT c.id AS course_id, c.title,
              l.id AS lesson_id, l.title AS lesson_title, l.sort_order, l.estimated_minutes,
              lp.completed_at
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN lessons l ON l.course_id = c.id
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id AND lp.lesson_id = l.id
       WHERE e.student_id = ?
       ORDER BY c.title, l.sort_order`,
      [studentId]
    );
    const byCourse = new Map();
    for (const row of courseRows) {
      const id = row.course_id;
      if (!byCourse.has(id)) {
        byCourse.set(id, {
          courseId: id,
          title: row.title,
          completionPercent: 0,
          lessons: [],
        });
      }
      byCourse.get(id).lessons.push({
        id: row.lesson_id,
        title: row.lesson_title,
        sortOrder: row.sort_order,
        estimatedMinutes: row.estimated_minutes,
        completed: !!row.completed_at,
      });
    }
    const courses = [];
    for (const c of byCourse.values()) {
      const total = c.lessons.length;
      const done = c.lessons.filter((l) => l.completed).length;
      c.completionPercent = total ? Math.round((done / total) * 1000) / 10 : 0;
      courses.push(c);
    }

    const recent = await query(
      `SELECT CAST(JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.lessonId')) AS UNSIGNED) AS lid
       FROM activity_events
       WHERE user_id = ? AND event_type = 'lesson_view'
         AND created_at >= DATE_SUB(NOW(), INTERVAL 3 DAY)
       ORDER BY created_at DESC
       LIMIT 30`,
      [studentId]
    );
    const recentLessonIds = [...new Set(recent.map((r) => r.lid).filter(Boolean))];

    const recommendations = buildRecommendations({ courses, recentLessonIds, limit: 6 });
    return res.json({ recommendations });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to build recommendations' });
  }
});

export default router;
