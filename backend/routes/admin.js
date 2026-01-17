const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { requireAdmin } = require('../middleware/auth');

// ============================================
// STATISTICS ENDPOINTS
// ============================================
router.get('/stats/students', requireAdmin, async (req, res) => {
    try {
        const [result] = await db.query(
            "SELECT COUNT(*) as count FROM students WHERE status = 'active'"
        );
        res.json({ success: true, count: result[0].count });
    } catch (error) {
        console.error('Error fetching students count:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

router.get('/stats/teachers', requireAdmin, async (req, res) => {
    try {
        const [result] = await db.query(
            "SELECT COUNT(*) as count FROM users WHERE role = 'teacher' AND status = 'approved'"
        );
        res.json({ success: true, count: result[0].count });
    } catch (error) {
        console.error('Error fetching teachers count:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

router.get('/stats/classes', requireAdmin, async (req, res) => {
    try {
        const [result] = await db.query("SELECT COUNT(*) as count FROM classes");
        res.json({ success: true, count: result[0].count });
    } catch (error) {
        console.error('Error fetching classes count:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

router.get('/stats/allocations', requireAdmin, async (req, res) => {
    try {
        const [result] = await db.query("SELECT COUNT(*) as count FROM allocations");
        res.json({ success: true, count: result[0].count });
    } catch (error) {
        console.error('Error fetching allocations count:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// ============================================
// TEACHER MANAGEMENT
// ============================================

// Get Pending Teachers
router.get('/pending-teachers', requireAdmin, async (req, res) => {
    try {
        const [rows] = await db.query(
            "SELECT id, name, email, username FROM users WHERE role = 'teacher' AND status = 'pending'"
        );
        res.json({ success: true, teachers: rows });
    } catch (error) {
        console.error('Error fetching pending teachers:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Approve Teacher
router.put('/approve/:id', requireAdmin, async (req, res) => {
    try {
        await db.query("UPDATE users SET status = 'approved' WHERE id = ?", [req.params.id]);
        res.json({ success: true, message: 'Teacher approved successfully' });
    } catch (error) {
        console.error('Error approving teacher:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Reject Teacher
router.put('/reject/:id', requireAdmin, async (req, res) => {
    try {
        await db.query("UPDATE users SET status = 'rejected' WHERE id = ?", [req.params.id]);
        res.json({ success: true, message: 'Teacher rejected' });
    } catch (error) {
        console.error('Error rejecting teacher:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

module.exports = router;