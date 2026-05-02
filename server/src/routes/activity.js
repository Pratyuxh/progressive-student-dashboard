import { Router } from 'express';
import { query } from '../db.js';
import { authMiddleware, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

/**
 * POST /api/activity
 * body: { eventType, metadata? }
 * Special: lesson_complete will upsert lesson_progress for enrolled student
 */
router.post('/', requireRole('student'), async (req, res) => {
  try {
    const { eventType, metadata = {} } = req.body ?? {};
    if (!eventType || typeof eventType !== 'string') {
      return res.status(400).json({ error: 'eventType required' });
    }
    const userId = req.user.id;
    const metaJson = JSON.stringify(metadata ?? {});

    await query(`INSERT INTO activity_events (user_id, event_type, metadata) VALUES (?, ?, ?)`, [
      userId,
      eventType.slice(0, 64),
      metaJson,
    ]);

    if (eventType === 'lesson_complete' && metadata.lessonId && metadata.enrollmentId) {
      const lessonId = Number(metadata.lessonId);
      const enrollmentId = Number(metadata.enrollmentId);
      const seconds = Math.max(0, Number(metadata.seconds) || 0);
      const own = await query(
        `SELECT id FROM enrollments WHERE id = ? AND student_id = ? LIMIT 1`,
        [enrollmentId, userId]
      );
      if (own.length) {
        await query(
          `INSERT INTO lesson_progress (enrollment_id, lesson_id, completed_at, time_spent_seconds)
           VALUES (?, ?, NOW(), ?)
           ON DUPLICATE KEY UPDATE
             completed_at = NOW(),
             time_spent_seconds = time_spent_seconds + VALUES(time_spent_seconds)`,
          [enrollmentId, lessonId, seconds]
        );
      }
    }

    if (eventType === 'lesson_time' && metadata.lessonId && metadata.enrollmentId && metadata.seconds) {
      const lessonId = Number(metadata.lessonId);
      const enrollmentId = Number(metadata.enrollmentId);
      const seconds = Math.max(0, Number(metadata.seconds) || 0);
      const own = await query(
        `SELECT id FROM enrollments WHERE id = ? AND student_id = ? LIMIT 1`,
        [enrollmentId, userId]
      );
      if (own.length) {
        await query(
          `INSERT INTO lesson_progress (enrollment_id, lesson_id, time_spent_seconds)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE time_spent_seconds = time_spent_seconds + VALUES(time_spent_seconds)`,
          [enrollmentId, lessonId, seconds]
        );
      }
    }

    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to record activity' });
  }
});

/** GET /api/activity/recent?limit=20 */
router.get('/recent', requireRole('student'), async (req, res) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const rows = await query(
      `SELECT id, event_type, metadata, created_at
       FROM activity_events
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
      [req.user.id, limit]
    );
    return res.json({
      events: rows.map((r) => ({
        id: r.id,
        eventType: r.event_type,
        metadata: typeof r.metadata === 'string' ? JSON.parse(r.metadata) : r.metadata,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load activity' });
  }
});

export default router;
