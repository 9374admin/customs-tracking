const express = require('express');
const { db } = require('../db');
const { auth } = require('../middleware/auth');
const router = express.Router();

// GET /api/settings/step-owners  → { value: { talex: '同步', ... } }
router.get('/step-owners', auth, async (req, res) => {
  try {
    const row = await db.get('SELECT value FROM app_settings WHERE key = ?', ['step_owners']);
    let value = {};
    if (row && row.value) {
      try { value = JSON.parse(row.value); } catch { value = {}; }
    }
    res.json({ value });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PUT /api/settings/step-owners  { stepName: 'talex', value: '同步' }
router.put('/step-owners', auth, async (req, res) => {
  try {
    const stepName = req.body.stepName;
    const value = req.body.value || '';
    if (!stepName) return res.status(400).json({ error: 'stepName é obrigatório' });
    const row = await db.get('SELECT value FROM app_settings WHERE key = ?', ['step_owners']);
    let map = {};
    if (row && row.value) {
      try { map = JSON.parse(row.value); } catch { map = {}; }
    }
    map[stepName] = value;
    const json = JSON.stringify(map);
    if (db.isPostgres) {
      await db.run(
        "INSERT INTO app_settings (key, value, updated_at) VALUES ('step_owners', ?, NOW()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()",
        [json]
      );
    } else {
      await db.run(
        "INSERT INTO app_settings (key, value, updated_at) VALUES ('step_owners', ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')",
        [json]
      );
    }
    const io = req.app.get('io');
    if (io) io.emit('step_owners:updated', { stepName, value });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;