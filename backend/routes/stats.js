// server/routes/stats.js
const express = require('express');
const router = express.Router();
const db = require('../config/database'); // use same DB module as admin.js

// helper
async function runQuery(sql, params = []) {
  const [rows] = await db.query(sql, params);
  return rows;
}

/**
 * Public dashboard summary:
 * GET /api/stats/dashboard/summary
 */
router.get('/dashboard/summary', async (req, res, next) => {
  try {
    const [studentsRow] = await runQuery("SELECT COUNT(*) AS total FROM students");
    const [teachersRow] = await runQuery("SELECT COUNT(*) AS total FROM users WHERE role = 'teacher' AND status = 'approved'");
    const [classesRow] = await runQuery("SELECT COUNT(*) AS total FROM classes");
    const [allocationsRow] = await runQuery("SELECT COUNT(*) AS total FROM allocations");

    res.json({
      success: true,
      students: studentsRow.total || 0,
      teachers: teachersRow.total || 0,
      classes: classesRow.total || 0,
      allocations: allocationsRow.total || 0
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Backwards-compatible individual endpoints:
 * GET /api/stats/students
 * GET /api/stats/teachers
 * GET /api/stats/classes
 * GET /api/stats/allocations
 */
router.get('/students', async (req, res, next) => {
  try {
    const [r] = await runQuery("SELECT COUNT(*) AS total FROM students");
    res.json({ success: true, count: r.total || 0 });
  } catch (err) { next(err); }
});

router.get('/teachers', async (req, res, next) => {
  try {
    const [r] = await runQuery("SELECT COUNT(*) AS total FROM users WHERE role = 'teacher' AND status = 'approved'");
    res.json({ success: true, count: r.total || 0 });
  } catch (err) { next(err); }
});

router.get('/classes', async (req, res, next) => {
  try {
    const [r] = await runQuery("SELECT COUNT(*) AS total FROM classes");
    res.json({ success: true, count: r.total || 0 });
  } catch (err) { next(err); }
});

router.get('/allocations', async (req, res, next) => {
  try {
    const [r] = await runQuery("SELECT COUNT(*) AS total FROM allocations");
    res.json({ success: true, count: r.total || 0 });
  } catch (err) { next(err); }
});

module.exports = router;
