// routes/teacher-schedules.js
const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');

console.log('📚 Teacher Schedules Router Loading...');

// Public ping endpoint (no auth required)
router.get('/ping', (req, res) => {
  res.json({ success: true, message: 'Teacher schedules ping' });
});

// GET teacher schedule (protected)
router.get('/', requireAuth, async (req, res) => {
  console.log('\n📅 GET /api/teacher-schedules');
  console.log('Session:', req.session);
  console.log('User:', req.user);

  try {
    const userId = req.session?.userId || req.user?.id;
    console.log('User ID from session:', userId);

    if (!userId) {
      console.log('❌ No userId found');
      return res.status(401).json({
        success: false,
        message: 'Not authenticated. Please login again.'
      });
    }

    // Get teacher ID
    console.log('🔍 Finding teacher for user:', userId);
    const [teachers] = await db.query(
      'SELECT id, user_id FROM teachers WHERE user_id = ?',
      [userId]
    );

    console.log('Teachers found:', teachers);

    if (teachers.length === 0) {
      console.log('❌ No teacher record found');
      return res.status(404).json({
        success: false,
        message: 'Teacher record not found'
      });
    }

    const teacherId = teachers[0].id;
    console.log('✅ Teacher ID:', teacherId);

    // Get schedule (latest)
    console.log('🔍 Fetching schedule for teacher:', teacherId);
    const [schedules] = await db.query(
      `SELECT 
          id,
          teacher_id,
          week_offset,
          selected_days,
          time_slots,
          created_at,
          updated_at
       FROM teacher_schedules 
       WHERE teacher_id = ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [teacherId]
    );

    console.log('Schedules found:', schedules.length);

    let schedule = null;

    if (schedules.length > 0) {
      const rawSchedule = schedules[0];
      console.log('Raw schedule data:', rawSchedule);

      // Safely parse JSON fields
      let selected_days = [];
      let time_slots = [];

      try { selected_days = rawSchedule.selected_days ? JSON.parse(rawSchedule.selected_days) : []; }
      catch (e) { console.warn('Invalid selected_days JSON, returning empty array'); }

      try { time_slots = rawSchedule.time_slots ? JSON.parse(rawSchedule.time_slots) : []; }
      catch (e) { console.warn('Invalid time_slots JSON, returning empty array'); }

      schedule = {
        id: rawSchedule.id,
        teacher_id: rawSchedule.teacher_id,
        week_offset: rawSchedule.week_offset || 0,
        selected_days,
        time_slots
      };

      console.log('Parsed schedule:', schedule);
    } else {
      console.log('No schedule found in database');
    }

    res.json({
      success: true,
      schedule,
      teacherId
    });

  } catch (error) {
    console.error('❌ Error in GET /teacher-schedules:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch schedule: ' + error.message
    });
  }
});

// POST - Save/Update schedule (protected)
router.post('/', requireAuth, async (req, res) => {
  console.log('\n💾 POST /api/teacher-schedules');
  console.log('Body:', req.body);

  try {
    const userId = req.session?.userId || req.user?.id;
    const { week_offset, selected_days, time_slots } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated'
      });
    }

    // Get teacher ID
    const [teachers] = await db.query(
      'SELECT id FROM teachers WHERE user_id = ?',
      [userId]
    );

    if (teachers.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Teacher record not found'
      });
    }

    const teacherId = teachers[0].id;

    // Check if schedule exists
    const [existing] = await db.query(
      'SELECT id FROM teacher_schedules WHERE teacher_id = ?',
      [teacherId]
    );

    if (existing.length > 0) {
      // Update
      await db.query(
        `UPDATE teacher_schedules 
         SET week_offset = ?,
             selected_days = ?,
             time_slots = ?,
             updated_at = NOW()
         WHERE teacher_id = ?`,
        [
          week_offset || 0,
          JSON.stringify(selected_days || []),
          JSON.stringify(time_slots || []),
          teacherId
        ]
      );

      console.log('✅ Schedule updated');
      res.json({ success: true, message: 'Schedule updated successfully' });

    } else {
      // Create
      // NOTE: ensure your DB `id` column accepts this string format; otherwise use auto-increment
      const scheduleId = 'SCH-' + Date.now();

      await db.query(
        `INSERT INTO teacher_schedules 
         (id, teacher_id, week_offset, selected_days, time_slots, created_at)
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [
          scheduleId,
          teacherId,
          week_offset || 0,
          JSON.stringify(selected_days || []),
          JSON.stringify(time_slots || [])
        ]
      );

      console.log('✅ Schedule created');
      res.json({ success: true, message: 'Schedule created successfully' });
    }

  } catch (error) {
    console.error('❌ Error saving schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save schedule: ' + error.message
    });
  }
});

console.log('✅ Teacher Schedules Router Loaded Successfully');

module.exports = router;
