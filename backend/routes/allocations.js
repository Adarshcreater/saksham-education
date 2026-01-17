const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');

// Get all allocations
router.get('/', requireAuth, async (req, res) => {
    try {
        const [allocations] = await db.query(`
            SELECT a.*, 
                   s.name as studentName, s.standard,
                   u.name as teacherName
            FROM allocations a
            JOIN students s ON a.student_id = s.id
            JOIN teachers t ON a.teacher_id = t.id
            JOIN users u ON t.user_id = u.id
            WHERE a.status = 'active'
            ORDER BY a.created_at DESC
        `);

        const parsedAllocations = allocations.map(allocation => ({
            ...allocation,
            subjects: allocation.subjects ? JSON.parse(allocation.subjects) : []
        }));

        // Get stats
        const [students] = await db.query('SELECT COUNT(*) as total FROM students WHERE status = "active"');
        const [allocated] = await db.query('SELECT COUNT(DISTINCT student_id) as count FROM allocations WHERE status = "active"');
        const [teachers] = await db.query('SELECT COUNT(*) as count FROM teachers');

        const stats = {
            totalStudents: students[0].total,
            allocated: allocated[0].count,
            pending: students[0].total - allocated[0].count,
            activeTeachers: teachers[0].count
        };

        res.json({
            allocations: parsedAllocations,
            stats: stats,
            teachers: [], // Will be populated separately
            unallocatedStudents: [] // Will be populated separately
        });
    } catch (error) {
        console.error('Error fetching allocations:', error);
        res.status(500).json({ message: 'Failed to fetch allocations' });
    }
});

// Create allocation
router.post('/', requireAdmin, async (req, res) => {
    try {
        const { teacherId, studentIds } = req.body;

        if (!teacherId || !studentIds || studentIds.length === 0) {
            return res.status(400).json({ message: 'Teacher and students are required' });
        }

        // Create allocations for each student
        for (const studentId of studentIds) {
            const allocationId = 'ALC-' + uuidv4().slice(0, 8).toUpperCase();
            
            // Get student's standard
            const [students] = await db.query('SELECT standard FROM students WHERE id = ?', [studentId]);
            const standard = students[0]?.standard || '';

            await db.query(
                `INSERT INTO allocations (id, teacher_id, student_id, standard, subjects) 
                VALUES (?, ?, ?, ?, ?)`,
                [allocationId, teacherId, studentId, standard, JSON.stringify([])]
            );
        }

        res.status(201).json({ 
            success: true,
            message: 'Students allocated successfully'
        });
    } catch (error) {
        console.error('Error creating allocation:', error);
        res.status(500).json({ message: 'Failed to create allocation' });
    }
});

// Delete allocation
router.delete('/:id', requireAdmin, async (req, res) => {
    try {
        await db.query('DELETE FROM allocations WHERE id = ?', [req.params.id]);
        res.json({ 
            success: true,
            message: 'Allocation removed successfully' 
        });
    } catch (error) {
        console.error('Error deleting allocation:', error);
        res.status(500).json({ message: 'Failed to delete allocation' });
    }
});

module.exports = router;