import { Router } from 'express';
import { query } from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

/** GET /api/courses — catalog */
router.get('/', async (_req, res) => {
  try {
    const rows = await query(
      `SELECT c.id, c.title, c.description,
              COUNT(l.id) AS lesson_count
       FROM courses c
       LEFT JOIN lessons l ON l.course_id = c.id
       GROUP BY c.id, c.title, c.description
       ORDER BY c.title`
    );
    return res.json({
      courses: rows.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        lessonCount: Number(r.lesson_count),
      })),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list courses' });
  }
});

/** GET /api/courses/my-enrollments — student’s enrollments with ids */
router.get('/my-enrollments', async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Students only' });
    }
    const rows = await query(
      `SELECT e.id AS enrollment_id, e.course_id, c.title, e.enrolled_at
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       WHERE e.student_id = ?
       ORDER BY c.title`,
      [req.user.id]
    );
    return res.json({
      enrollments: rows.map((r) => ({
        enrollmentId: r.enrollment_id,
        courseId: r.course_id,
        title: r.title,
        enrolledAt: r.enrolled_at,
      })),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load enrollments' });
  }
});

export default router;
