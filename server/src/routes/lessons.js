import { Router } from 'express';
import { query } from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

/** GET /api/lessons?courseId= */
router.get('/', async (req, res) => {
  try {
    const courseId = req.query.courseId ? Number(req.query.courseId) : null;
    if (!courseId) {
      return res.status(400).json({ error: 'courseId query required' });
    }
    if (req.user.role === 'student') {
      const enrollment = await query(
        `SELECT e.id FROM enrollments e WHERE e.student_id = ? AND e.course_id = ? LIMIT 1`,
        [req.user.id, courseId]
      );
      if (!enrollment.length) {
        return res.status(403).json({ error: 'Not enrolled in this course' });
      }
    }

    const lessons =
      req.user.role === 'mentor'
        ? await query(
            `SELECT l.id, l.course_id, l.title, l.sort_order, l.estimated_minutes,
                    NULL AS completed_at, 0 AS time_spent_seconds
             FROM lessons l
             WHERE l.course_id = ?
             ORDER BY l.sort_order`,
            [courseId]
          )
        : await query(
            `SELECT l.id, l.course_id, l.title, l.sort_order, l.estimated_minutes,
                    lp.completed_at, lp.time_spent_seconds
             FROM lessons l
             LEFT JOIN enrollments e ON e.course_id = l.course_id AND e.student_id = ?
             LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id AND lp.lesson_id = l.id
             WHERE l.course_id = ?
             ORDER BY l.sort_order`,
            [req.user.id, courseId]
          );
    return res.json({
      lessons: lessons.map((l) => ({
        id: l.id,
        courseId: l.course_id,
        title: l.title,
        sortOrder: l.sort_order,
        estimatedMinutes: l.estimated_minutes,
        completed: !!l.completed_at,
        completedAt: l.completed_at,
        timeSpentSeconds: Number(l.time_spent_seconds ?? 0),
      })),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list lessons' });
  }
});

/** GET /api/lessons/:id */
router.get('/:id', async (req, res) => {
  try {
    const lessonId = Number(req.params.id);
    const rows = await query(
      `SELECT l.id, l.course_id, l.title, l.sort_order, l.estimated_minutes, c.title AS course_title
       FROM lessons l
       JOIN courses c ON c.id = l.course_id
       WHERE l.id = ?
       LIMIT 1`,
      [lessonId]
    );
    const lesson = rows[0];
    if (!lesson) return res.status(404).json({ error: 'Lesson not found' });

    let progress = null;
    if (req.user.role === 'student') {
      const pr = await query(
        `SELECT lp.completed_at, lp.time_spent_seconds
         FROM lesson_progress lp
         JOIN enrollments e ON e.id = lp.enrollment_id
         WHERE e.student_id = ? AND lp.lesson_id = ?
         LIMIT 1`,
        [req.user.id, lessonId]
      );
      progress = pr[0]
        ? {
            completed: !!pr[0].completed_at,
            completedAt: pr[0].completed_at,
            timeSpentSeconds: Number(pr[0].time_spent_seconds ?? 0),
          }
        : null;
    }

    return res.json({
      id: lesson.id,
      courseId: lesson.course_id,
      courseTitle: lesson.course_title,
      title: lesson.title,
      sortOrder: lesson.sort_order,
      estimatedMinutes: lesson.estimated_minutes,
      progress,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load lesson' });
  }
});

export default router;
