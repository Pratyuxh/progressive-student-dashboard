import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { authMiddleware, signToken } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const { email, password, displayName, role = 'student' } = req.body ?? {};
    if (!email || !password || !displayName) {
      return res.status(400).json({ error: 'email, password, and displayName are required' });
    }
    const normalized = String(email).trim().toLowerCase();
    if (normalized.length > 255 || password.length < 8) {
      return res.status(400).json({ error: 'Invalid email or password (min 8 chars)' });
    }
    const allowedRoles = ['student', 'mentor'];
    const r = allowedRoles.includes(role) ? role : 'student';
    const hash = await bcrypt.hash(password, 10);
    const result = await query(
      `INSERT INTO users (email, password_hash, role, display_name) VALUES (?, ?, ?, ?)`,
      [normalized, hash, r, String(displayName).slice(0, 255)]
    );
    const userId = result.insertId;
    const token = signToken({ id: userId, role: r, email: normalized });
    return res.status(201).json({
      token,
      user: { id: userId, email: normalized, role: r, displayName },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password required' });
    }
    const normalized = String(email).trim().toLowerCase();
    const rows = await query(`SELECT id, email, password_hash, role, display_name FROM users WHERE email = ? LIMIT 1`, [
      normalized,
    ]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = signToken({ id: user.id, role: user.role, email: user.email });
    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: user.display_name,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', authMiddleware, async (req, res) => {
  try {
    const rows = await query(
      `SELECT id, email, role, display_name, created_at FROM users WHERE id = ? LIMIT 1`,
      [req.user.id]
    );
    const u = rows[0];
    if (!u) return res.status(404).json({ error: 'User not found' });
    return res.json({
      id: u.id,
      email: u.email,
      role: u.role,
      displayName: u.display_name,
      createdAt: u.created_at,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load profile' });
  }
});

export default router;
