const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');

// Get students for attendance
router.get('/students', requireAuth, async (req, res) => {
    try {
        const { date, standard } = req.query;

        let query = `
            SELECT s.*, 
                   COALESCE(a.status, NULL) as attendance
            FROM students s
            LEFT JOIN attendance a ON s.id = a.student_id AND a.date = ?
            WHERE s.status = 'active'
        `;
        let params = [date];

        if (standard && standard !== 'all') {
            query += ' AND s.standard = ?';
            params.push(standard);
        }

        query += ' ORDER BY s.name';

        const [students] = await db.query(query, params);

        // Add roll numbers
        const studentsWithRoll = students.map((student, index) => ({
            ...student,
            rollNo: index + 1
        }));

        res.json(studentsWithRoll);
    } catch (error) {
        console.error('Error fetching students for attendance:', error);
        res.status(500).json({ message: 'Failed to fetch students' });
    }
});

// Bulk mark attendance
router.post('/bulk', requireAuth, async (req, res) => {
    try {
        const { date, standard, records } = req.body;

        if (!date || !records || records.length === 0) {
            return res.status(400).json({ message: 'Date and attendance records are required' });
        }

        // Insert or update attendance records
        for (const record of records) {
            const attendanceId = 'ATT-' + uuidv4().slice(0, 8).toUpperCase();
            
            await db.query(
                `INSERT INTO attendance (id, student_id, date, status, marked_by) 
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE status = ?, marked_by = ?`,
                [attendanceId, record.studentId, date, record.status, req.session.userId, record.status, req.session.userId]
            );
        }

        res.json({ 
            success: true,
            message: 'Attendance marked successfully' 
        });
    } catch (error) {
        console.error('Error marking attendance:', error);
        res.status(500).json({ message: 'Failed to mark attendance' });
    }
});

// Get attendance report
router.get('/report', requireAuth, async (req, res) => {
    try {
        const { studentId, startDate, endDate } = req.query;

        let query = `
            SELECT a.*, s.name as studentName, s.standard
            FROM attendance a
            JOIN students s ON a.student_id = s.id
            WHERE 1=1
        `;
        let params = [];

        if (studentId) {
            query += ' AND a.student_id = ?';
            params.push(studentId);
        }

        if (startDate) {
            query += ' AND a.date >= ?';
            params.push(startDate);
        }

        if (endDate) {
            query += ' AND a.date <= ?';
            params.push(endDate);
        }

        query += ' ORDER BY a.date DESC';

        const [attendance] = await db.query(query, params);
        res.json(attendance);
    } catch (error) {
        console.error('Error fetching attendance report:', error);
        res.status(500).json({ message: 'Failed to fetch attendance report' });
    }
});

module.exports = router;
