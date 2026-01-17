const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');

// Get all students
router.get('/', requireAuth, async (req, res) => {
    try {
        const [students] = await db.query(
            'SELECT * FROM students WHERE status = "active" ORDER BY created_at DESC'
        );
        res.json(students);
    } catch (error) {
        console.error('Error fetching students:', error);
        res.status(500).json({ message: 'Failed to fetch students' });
    }
});

// Get single student
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const [students] = await db.query(
            'SELECT * FROM students WHERE id = ?',
            [req.params.id]
        );

        if (students.length === 0) {
            return res.status(404).json({ message: 'Student not found' });
        }

        res.json(students[0]);
    } catch (error) {
        console.error('Error fetching student:', error);
        res.status(500).json({ message: 'Failed to fetch student' });
    }
});

// Create student
router.post('/', requireAuth, async (req, res) => {
    try {
        const {
            name, age, gender, dob, standard, section,
            guardianName, contactNumber, email, address
        } = req.body;

        const studentId = 'STU-' + uuidv4().slice(0, 8).toUpperCase();

        await db.query(
            `INSERT INTO students 
            (id, name, age, gender, dob, standard, section, guardian_name, contact_number, email, address) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [studentId, name, age, gender, dob, standard, section, guardianName, contactNumber, email, address]
        );

        res.status(201).json({ 
            success: true,
            message: 'Student created successfully',
            studentId 
        });
    } catch (error) {
        console.error('Error creating student:', error);
        res.status(500).json({ message: 'Failed to create student' });
    }
});

// Update student
router.put('/:id', requireAuth, async (req, res) => {
    try {
        const {
            name, age, gender, dob, standard, section,
            guardianName, contactNumber, email, address
        } = req.body;

        await db.query(
            `UPDATE students SET 
            name = ?, age = ?, gender = ?, dob = ?, standard = ?, section = ?,
            guardian_name = ?, contact_number = ?, email = ?, address = ?
            WHERE id = ?`,
            [name, age, gender, dob, standard, section, guardianName, contactNumber, email, address, req.params.id]
        );

        res.json({ 
            success: true,
            message: 'Student updated successfully' 
        });
    } catch (error) {
        console.error('Error updating student:', error);
        res.status(500).json({ message: 'Failed to update student' });
    }
});

// Delete student
router.delete('/:id', requireAdmin, async (req, res) => {
    try {
        await db.query('DELETE FROM students WHERE id = ?', [req.params.id]);
        res.json({ 
            success: true,
            message: 'Student deleted successfully' 
        });
    } catch (error) {
        console.error('Error deleting student:', error);
        res.status(500).json({ message: 'Failed to delete student' });
    }
});

// Update student notes
router.put('/:id/notes', requireAuth, async (req, res) => {
    try {
        const { notes } = req.body;
        
        // Store notes in progress_reports table
        const reportId = 'REP-' + uuidv4().slice(0, 8).toUpperCase();
        
        await db.query(
            `INSERT INTO progress_reports (id, student_id, teacher_id, notes) 
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE notes = ?`,
            [reportId, req.params.id, req.session.userId, notes, notes]
        );

        res.json({ 
            success: true,
            message: 'Notes updated successfully' 
        });
    } catch (error) {
        console.error('Error updating notes:', error);
        res.status(500).json({ message: 'Failed to update notes' });
    }
});

// Add assessment
router.post('/:id/assessments', requireAuth, async (req, res) => {
    try {
        const { name, date, score } = req.body;
        
        // Get existing assessments
        const [reports] = await db.query(
            'SELECT assessments FROM progress_reports WHERE student_id = ? AND teacher_id = ?',
            [req.params.id, req.session.userId]
        );

        let assessments = [];
        if (reports.length > 0 && reports[0].assessments) {
            assessments = JSON.parse(reports[0].assessments);
        }

        // Add new assessment
        assessments.push({ name, date, score });

        // Update database
        if (reports.length > 0) {
            await db.query(
                'UPDATE progress_reports SET assessments = ? WHERE student_id = ? AND teacher_id = ?',
                [JSON.stringify(assessments), req.params.id, req.session.userId]
            );
        } else {
            const reportId = 'REP-' + uuidv4().slice(0, 8).toUpperCase();
            await db.query(
                'INSERT INTO progress_reports (id, student_id, teacher_id, assessments) VALUES (?, ?, ?, ?)',
                [reportId, req.params.id, req.session.userId, JSON.stringify(assessments)]
            );
        }

        res.json({ 
            success: true,
            message: 'Assessment added successfully',
            assessment: { name, date, score }
        });
    } catch (error) {
        console.error('Error adding assessment:', error);
        res.status(500).json({ message: 'Failed to add assessment' });
    }
});

module.exports = router;