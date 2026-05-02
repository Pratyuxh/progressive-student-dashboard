import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import lessonsRoutes from './routes/lessons.js';
import activityRoutes from './routes/activity.js';
import coursesRoutes from './routes/courses.js';
import mentorRoutes from './routes/mentor.js';
import exportRoutes from './routes/export.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const origin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

app.use(cors({ origin, credentials: true }));
app.use(express.json({ limit: '256kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'student-dashboard-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/lessons', lessonsRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/courses', coursesRoutes);
app.use('/api/mentor', mentorRoutes);
app.use('/api/export', exportRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
