const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

const PASSWORD = process.env.APP_PASSWORD || 'Vacation1';

async function initDB() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS weeks (
        id SERIAL PRIMARY KEY,
        week_key VARCHAR(10) NOT NULL UNIQUE,
        schedule_data JSONB NOT NULL DEFAULT '{}',
        metrics_data JSONB NOT NULL DEFAULT '{}',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS employees (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        unit VARCHAR(100),
        building VARCHAR(100),
        description VARCHAR(255),
        active BOOLEAN DEFAULT true
      );
      CREATE TABLE IF NOT EXISTS print_pages (
        id SERIAL PRIMARY KEY,
        page_index INT NOT NULL UNIQUE,
        header VARCHAR(255),
        units JSONB NOT NULL DEFAULT '[]'
      );
      CREATE TABLE IF NOT EXISTS settings (
        id SERIAL PRIMARY KEY,
        key VARCHAR(255) NOT NULL UNIQUE,
        value TEXT
      );
    `);
    console.log('Database schema initialized');
  } catch (err) {
    console.error('DB init error:', err);
  }
}

const authMiddleware = (req, res, next) => {
  const pwd = req.headers['x-app-password'];
  if (pwd !== PASSWORD) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

app.use(authMiddleware);

app.get('/api/state', async (req, res) => {
  try {
    const weeks = await pool.query('SELECT week_key, schedule_data, metrics_data FROM weeks ORDER BY week_key DESC');
    const employees = await pool.query('SELECT * FROM employees ORDER BY name');
    const printPages = await pool.query('SELECT page_index, header, units FROM print_pages ORDER BY page_index');
    const settings = await pool.query('SELECT key, value FROM settings');

    const state = {
      units: [],
      weeks: Object.fromEntries(weeks.rows.map(w => [w.week_key, { schedule: w.schedule_data, metrics: w.metrics_data }])),
      employees: employees.rows.map(e => ({ id: 'e' + e.id, name: e.name, unit: e.unit, building: e.building, desc: e.description, active: e.active })),
      printPages: printPages.rows.map(p => ({ header: p.header, units: p.units })),
      settings: Object.fromEntries(settings.rows.map(s => [s.key, s.value]))
    };
    res.json(state);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/week', async (req, res) => {
  const { weekKey, schedule, metrics } = req.body;
  if (!weekKey) return res.status(400).json({ error: 'weekKey required' });
  try {
    await pool.query(
      `INSERT INTO weeks (week_key, schedule_data, metrics_data)
       VALUES ($1, $2, $3)
       ON CONFLICT (week_key) DO UPDATE
       SET schedule_data = $2, metrics_data = $3, updated_at = NOW()`,
      [weekKey, JSON.stringify(schedule), JSON.stringify(metrics)]
    );
    res.json({ ok: true, weekKey });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/week/:weekKey', async (req, res) => {
  try {
    await pool.query('DELETE FROM weeks WHERE week_key = $1', [req.params.weekKey]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/employees', async (req, res) => {
  const { employees } = req.body;
  if (!Array.isArray(employees)) return res.status(400).json({ error: 'employees must be array' });
  try {
    await pool.query('DELETE FROM employees');
    for (const e of employees) {
      await pool.query(
        'INSERT INTO employees (name, unit, building, description, active) VALUES ($1, $2, $3, $4, $5)',
        [e.name, e.unit, e.building, e.desc, e.active]
      );
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/print-pages', async (req, res) => {
  const { printPages } = req.body;
  if (!Array.isArray(printPages)) return res.status(400).json({ error: 'printPages must be array' });
  try {
    await pool.query('DELETE FROM print_pages');
    for (let i = 0; i < printPages.length; i++) {
      const p = printPages[i];
      await pool.query(
        'INSERT INTO print_pages (page_index, header, units) VALUES ($1, $2, $3)',
        [i, p.header, JSON.stringify(p.units)]
      );
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/settings', async (req, res) => {
  const { settings } = req.body;
  if (typeof settings !== 'object') return res.status(400).json({ error: 'settings must be object' });
  try {
    for (const [k, v] of Object.entries(settings)) {
      await pool.query(
        'INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2',
        [k, String(v)]
      );
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3001;
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}).catch(err => {
  console.error('Failed to start:', err);
  process.exit(1);
});
