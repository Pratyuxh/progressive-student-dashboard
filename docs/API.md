# Student Dashboard API

Base URL: `http://localhost:4000` (dev). All JSON bodies use `Content-Type: application/json` unless noted.

Authenticate with header:

```http
Authorization: Bearer <jwt>
```

---

## Health

### `GET /api/health`

Returns `{ "ok": true, "service": "student-dashboard-api" }`.

---

## Auth

### `POST /api/auth/register`

Body:

```json
{
  "email": "you@school.edu",
  "password": "minimum8chars",
  "displayName": "Your Name",
  "role": "student"
}
```

`role`: `"student"` \| `"mentor"` (defaults to `student`).

Response `201`:

```json
{
  "token": "<jwt>",
  "user": { "id": 1, "email": "...", "role": "student", "displayName": "..." }
}
```

### `POST /api/auth/login`

Body: `{ "email": "...", "password": "..." }`.

Response `200`: same shape as register (without `201`).

### `GET /api/auth/me`

Requires Bearer token. Returns profile fields including `createdAt`.

---

## Courses & enrollments

### `GET /api/courses`

Authenticated. Lists catalog courses with `lessonCount`.

### `GET /api/courses/my-enrollments`

**Student only.** Returns `{ "enrollments": [{ "enrollmentId", "courseId", "title", "enrolledAt" }] }`.

---

## Dashboard (student)

All routes require **student** role.

### `GET /api/dashboard/summary`

Aggregate KPIs: `completedLessons`, `totalLessonsEnrolled`, `timeSpentSeconds`, `timeSpentHours`, `completionPercent`.

### `GET /api/dashboard/course-progress`

Per-course rows: `lessonsTotal`, `lessonsCompleted`, `completionPercent`, `timeSpentSeconds`.

### `GET /api/dashboard/time-series?days=30`

`days`: 7–90. Series built from `lesson_time` events (`metadata.seconds`). Each point: `date`, `seconds`, `minutes`.

### `GET /api/dashboard/distribution`

Segments for charts: `name`, `value` (seconds), `percent`; plus `totalSeconds`.

### `GET /api/dashboard/recommendations`

Adaptive next lessons ranked by simple heuristics (completion %, recency of views).

---

## Lessons

### `GET /api/lessons?courseId=<id>`

**Student:** must be enrolled. **Mentor:** any course.

Returns lessons with progress fields for the current student when applicable.

### `GET /api/lessons/:id`

Lesson metadata plus `progress` for students.

---

## Activity

### `POST /api/activity`

**Student only.** Body:

```json
{
  "eventType": "lesson_time",
  "metadata": { "lessonId": 1, "enrollmentId": 2, "seconds": 300 }
}
```

Supported patterns:

| `eventType`      | Behavior |
|-----------------|----------|
| `lesson_view`   | Stored for recommendation context |
| `lesson_time`   | Adds seconds to `lesson_progress` for owning enrollment |
| `lesson_complete` | Marks lesson completed and adds time |
| Other           | Stored only in `activity_events` |

### `GET /api/activity/recent?limit=20`

**Student only.** Recent events with parsed `metadata`.

---

## Mentor

**Mentor role required.**

### `GET /api/mentor/overview`

All students with `coursesEnrolled`, `lessonsCompleted`, `timeSpentSeconds`.

### `GET /api/mentor/students/:id`

Student summary plus per-course breakdown.

---

## Export

### `GET /api/export/progress.csv`

**Student only.** CSV attachment: course, lesson, order, completed timestamp, seconds.

---

## Errors

Typical shapes:

```json
{ "error": "Human-readable message" }
```

HTTP status: `400` validation, `401` auth, `403` role / enrollment, `404` missing resource, `409` duplicate email, `500` server.
