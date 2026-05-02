/**
 * Loads env from server/.env, inserts demo users, courses, progress, and activity.
 * Run from repo root: npm run seed  (or npm run seed --workspace server)
 */
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '.env') });

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.MYSQL_HOST ?? '127.0.0.1',
    port: Number(process.env.MYSQL_PORT ?? 3306),
    user: process.env.MYSQL_USER ?? 'root',
    password: process.env.MYSQL_PASSWORD ?? '',
    multipleStatements: true,
  });

  const db = process.env.MYSQL_DATABASE ?? 'student_dashboard';
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${db}\``);
  await conn.query(`USE \`${db}\``);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('student', 'mentor') NOT NULL DEFAULT 'student',
      display_name VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS courses (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS lessons (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      course_id INT UNSIGNED NOT NULL,
      title VARCHAR(255) NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      estimated_minutes INT UNSIGNED NOT NULL DEFAULT 15,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS enrollments (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      student_id INT UNSIGNED NOT NULL,
      course_id INT UNSIGNED NOT NULL,
      enrolled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_enrollment (student_id, course_id),
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS lesson_progress (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      enrollment_id INT UNSIGNED NOT NULL,
      lesson_id INT UNSIGNED NOT NULL,
      completed_at TIMESTAMP NULL DEFAULT NULL,
      time_spent_seconds INT UNSIGNED NOT NULL DEFAULT 0,
      UNIQUE KEY uq_progress (enrollment_id, lesson_id),
      FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE,
      FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS activity_events (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id INT UNSIGNED NOT NULL,
      event_type VARCHAR(64) NOT NULL,
      metadata JSON NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  await conn.query('SET FOREIGN_KEY_CHECKS = 0');
  await conn.query('TRUNCATE TABLE activity_events');
  await conn.query('TRUNCATE TABLE lesson_progress');
  await conn.query('TRUNCATE TABLE enrollments');
  await conn.query('TRUNCATE TABLE lessons');
  await conn.query('TRUNCATE TABLE courses');
  await conn.query('TRUNCATE TABLE users');
  await conn.query('SET FOREIGN_KEY_CHECKS = 1');

  const passwordHash = await bcrypt.hash('password123', 10);

  await conn.query(
    `INSERT INTO users (email, password_hash, role, display_name) VALUES (?, ?, 'mentor', ?)`,
    ['mentor@demo.edu', passwordHash, 'Alex Mentor']
  );

  const [s1] = await conn.query(
    `INSERT INTO users (email, password_hash, role, display_name) VALUES (?, ?, 'student', ?)`,
    ['jamie@demo.edu', passwordHash, 'Jamie Learner']
  );
  const student1Id = s1.insertId;

  const [s2] = await conn.query(
    `INSERT INTO users (email, password_hash, role, display_name) VALUES (?, ?, 'student', ?)`,
    ['river@demo.edu', passwordHash, 'River Student']
  );
  const student2Id = s2.insertId;

  const courses = [
    ['Web Foundations', 'HTML, CSS, and JS essentials'],
    ['Data & SQL', 'Queries, joins, and modeling'],
    ['Algorithms', 'Big-O, sorting, and graphs'],
  ];
  const courseIds = [];
  for (const [title, desc] of courses) {
    const [r] = await conn.query(`INSERT INTO courses (title, description) VALUES (?, ?)`, [title, desc]);
    courseIds.push(r.insertId);
  }

  const lessonSpecs = [
    // Web
    [
      ['Semantic HTML', 20],
      ['CSS Layout', 25],
      ['JavaScript DOM', 30],
      ['Fetch & APIs', 35],
    ],
    // SQL
    [
      ['SELECT & filters', 18],
      ['JOINs', 22],
      ['Aggregations', 20],
    ],
    // Algo
    [
      ['Complexity basics', 25],
      ['Sorting', 30],
      ['Graph BFS', 40],
      ['Dynamic programming intro', 45],
    ],
  ];

  const lessonIdsByCourse = [];
  for (let ci = 0; ci < courseIds.length; ci++) {
    const lid = [];
    let order = 0;
    for (const [title, mins] of lessonSpecs[ci]) {
      const [lr] = await conn.query(
        `INSERT INTO lessons (course_id, title, sort_order, estimated_minutes) VALUES (?, ?, ?, ?)`,
        [courseIds[ci], title, order++, mins]
      );
      lid.push(lr.insertId);
    }
    lessonIdsByCourse.push(lid);
  }

  async function enroll(studentId, courseIndex) {
    const [er] = await conn.query(`INSERT INTO enrollments (student_id, course_id) VALUES (?, ?)`, [
      studentId,
      courseIds[courseIndex],
    ]);
    return er.insertId;
  }

  const eJamieWeb = await enroll(student1Id, 0);
  const eJamieSql = await enroll(student1Id, 1);
  const eJamieAlgo = await enroll(student1Id, 2);

  const eRiverWeb = await enroll(student2Id, 0);
  const eRiverAlgo = await enroll(student2Id, 2);

  async function completeLesson(enrollmentId, lessonId, daysAgo, seconds) {
    await conn.query(
      `INSERT INTO lesson_progress (enrollment_id, lesson_id, completed_at, time_spent_seconds)
       VALUES (?, ?, DATE_SUB(NOW(), INTERVAL ? DAY), ?)
       ON DUPLICATE KEY UPDATE completed_at = VALUES(completed_at), time_spent_seconds = VALUES(time_spent_seconds)`,
      [enrollmentId, lessonId, daysAgo, seconds]
    );
  }

  // Jamie: mixed progress
  await completeLesson(eJamieWeb, lessonIdsByCourse[0][0], 12, 1200);
  await completeLesson(eJamieWeb, lessonIdsByCourse[0][1], 10, 1500);
  await conn.query(
    `INSERT INTO lesson_progress (enrollment_id, lesson_id, time_spent_seconds) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE time_spent_seconds = time_spent_seconds + VALUES(time_spent_seconds)`,
    [eJamieWeb, lessonIdsByCourse[0][2], 400]
  );

  await completeLesson(eJamieSql, lessonIdsByCourse[1][0], 8, 900);
  await completeLesson(eJamieSql, lessonIdsByCourse[1][1], 5, 1100);

  await completeLesson(eJamieAlgo, lessonIdsByCourse[2][0], 20, 1400);
  await conn.query(
    `INSERT INTO lesson_progress (enrollment_id, lesson_id, time_spent_seconds) VALUES (?, ?, ?)`,
    [eJamieAlgo, lessonIdsByCourse[2][1], 600]
  );

  // River: fewer completions
  await completeLesson(eRiverWeb, lessonIdsByCourse[0][0], 3, 800);
  await completeLesson(eRiverAlgo, lessonIdsByCourse[2][0], 7, 950);

  function spreadEvents(userId, pairs) {
    return pairs.map(([daysAgo, type, meta]) => ({
      userId,
      daysAgo,
      type,
      meta: JSON.stringify(meta),
    }));
  }

  const events = [
    ...spreadEvents(student1Id, [
      [0, 'lesson_view', { lessonId: lessonIdsByCourse[0][2], courseId: courseIds[0] }],
      [1, 'lesson_time', { lessonId: lessonIdsByCourse[0][2], enrollmentId: eJamieWeb, seconds: 600 }],
      [2, 'lesson_time', { lessonId: lessonIdsByCourse[1][2], enrollmentId: eJamieSql, seconds: 720 }],
      [4, 'lesson_complete', { lessonId: lessonIdsByCourse[1][1], enrollmentId: eJamieSql, seconds: 300 }],
      [6, 'session', { device: 'web' }],
      [9, 'lesson_time', { lessonId: lessonIdsByCourse[2][1], enrollmentId: eJamieAlgo, seconds: 480 }],
      [14, 'lesson_time', { lessonId: lessonIdsByCourse[0][0], enrollmentId: eJamieWeb, seconds: 900 }],
      [18, 'lesson_view', { lessonId: lessonIdsByCourse[2][3], courseId: courseIds[2] }],
    ]),
    ...spreadEvents(student2Id, [
      [1, 'lesson_time', { lessonId: lessonIdsByCourse[0][1], enrollmentId: eRiverWeb, seconds: 400 }],
      [4, 'session', { device: 'mobile' }],
    ]),
  ];

  for (const ev of events) {
    await conn.query(
      `INSERT INTO activity_events (user_id, event_type, metadata, created_at)
       VALUES (?, ?, ?, DATE_SUB(NOW(), INTERVAL ? DAY))`,
      [ev.userId, ev.type, ev.meta, ev.daysAgo]
    );
  }

  await conn.end();

  console.log('Seed complete.');
  console.log('Demo logins (password: password123):');
  console.log('  Mentor:  mentor@demo.edu');
  console.log('  Student: jamie@demo.edu');
  console.log('  Student: river@demo.edu');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
