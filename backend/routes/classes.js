const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');

// Get all classes
router.get('/', requireAuth, async (req, res) => {
    try {
        const { day } = req.query;
        
        let query = 'SELECT * FROM classes ORDER BY day, startTime';
        let params = [];
        
        if (day && day !== 'all') {
            query = 'SELECT * FROM classes WHERE day = ? ORDER BY startTime';
            params = [day];
        }

        const [classes] = await db.query(query, params);
        res.json(classes);
    } catch (error) {
        console.error('Error fetching classes:', error);
        res.status(500).json({ message: 'Failed to fetch classes' });
    }
});

// Get single class
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const [classes] = await db.query(
            'SELECT * FROM classes WHERE id = ?',
            [req.params.id]
        );

        if (classes.length === 0) {
            return res.status(404).json({ message: 'Class not found' });
        }

        res.json(classes[0]);
    } catch (error) {
        console.error('Error fetching class:', error);
        res.status(500).json({ message: 'Failed to fetch class' });
    }
});

// Create class
router.post('/', requireAdmin, async (req, res) => {
    try {
        const { standard, subject, teacher, day, startTime, endTime, students, room } = req.body;

        const classId = 'CLS-' + uuidv4().slice(0, 8).toUpperCase();

        await db.query(
            `INSERT INTO classes (id, standard, subject, teacher, day, startTime, endTime, students, room) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [classId, standard, subject, teacher, day, startTime, endTime, students, room]
        );

        res.status(201).json({ 
            success: true,
            message: 'Class created successfully',
            classId 
        });
    } catch (error) {
        console.error('Error creating class:', error);
        res.status(500).json({ message: 'Failed to create class' });
    }
});

// Update class
router.put('/:id', requireAdmin, async (req, res) => {
    try {
        const { standard, subject, teacher, day, startTime, endTime, students, room } = req.body;

        await db.query(
            `UPDATE classes SET 
            standard = ?, subject = ?, teacher = ?, day = ?, 
            startTime = ?, endTime = ?, students = ?, room = ?
            WHERE id = ?`,
            [standard, subject, teacher, day, startTime, endTime, students, room, req.params.id]
        );

        res.json({ 
            success: true,
            message: 'Class updated successfully' 
        });
    } catch (error) {
        console.error('Error updating class:', error);
        res.status(500).json({ message: 'Failed to update class' });
    }
});

// Delete class
router.delete('/:id', requireAdmin, async (req, res) => {
    try {
        await db.query('DELETE FROM classes WHERE id = ?', [req.params.id]);
        res.json({ 
            success: true,
            message: 'Class deleted successfully' 
        });
    } catch (error) {
        console.error('Error deleting class:', error);
        res.status(500).json({ message: 'Failed to delete class' });
    }
});

module.exports = router;