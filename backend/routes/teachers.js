// backend/routes/teachers.js
const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcrypt');
const db = require('../config/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');

// Get all teachers (for admin)
router.get('/', requireAuth, async (req, res) => {
    try {
        const [teachers] = await db.query(`
            SELECT u.*, t.qualification, t.experience, t.subjects, t.preferred_grades
            FROM users u
            LEFT JOIN teachers t ON u.id = t.user_id
            WHERE u.role = 'teacher'
            ORDER BY u.created_at DESC
        `);

        const parsedTeachers = teachers.map(teacher => ({
            ...teacher,
            subjects: teacher.subjects ? JSON.parse(teacher.subjects) : [],
            preferred_grades: teacher.preferred_grades ? JSON.parse(teacher.preferred_grades) : []
        }));

        res.json(parsedTeachers);
    } catch (error) {
        console.error('Error fetching teachers:', error);
        res.status(500).json({ message: 'Failed to fetch teachers' });
    }
});

// ============================================
// GET TEACHER'S STUDENTS - THIS IS THE IMPORTANT ONE
// ============================================
router.get('/students', requireAuth, async (req, res) => {
    try {
        console.log('📚 Fetching students for teacher');
        console.log('Session userId:', req.session?.userId);
        console.log('JWT user:', req.user);

        // Support both session and JWT authentication
        const userId = req.user?.userId || req.session?.userId;
        
        if (!userId) {
            return res.status(401).json({ 
                success: false,
                message: 'User not authenticated' 
            });
        }

        console.log('Using userId:', userId);

        // First, get the teacher's ID from the teachers table
        const [teacherInfo] = await db.query(
            'SELECT id FROM teachers WHERE user_id = ?',
            [userId]
        );

        if (teacherInfo.length === 0) {
            console.log('❌ No teacher record found for user:', userId);
            return res.status(404).json({ 
                success: false,
                message: 'Teacher profile not found' 
            });
        }

        const teacherId = teacherInfo[0].id;
        console.log('✅ Teacher ID:', teacherId);

        // Get students allocated to this teacher
        const [students] = await db.query(`
            SELECT 
                s.id,
                s.name,
                s.age,
                s.gender,
                s.standard,
                s.section,
                s.guardian_name,
                s.contact_number,
                s.email,
                s.address,
                s.status,
                a.subjects,
                COALESCE(AVG(CASE WHEN att.status = 'present' THEN 100 ELSE 0 END), 0) as attendance
            FROM allocations a
            INNER JOIN students s ON a.student_id = s.id
            LEFT JOIN attendance att ON s.id = att.student_id
            WHERE a.teacher_id = ? AND a.status = 'active'
            GROUP BY s.id, s.name, s.age, s.gender, s.standard, s.section, 
                     s.guardian_name, s.contact_number, s.email, s.address, s.status, a.subjects
            ORDER BY s.name ASC
        `, [teacherId]);

        console.log(`✅ Found ${students.length} students`);

        // Parse JSON subjects
        const parsedStudents = students.map(student => ({
            ...student,
            subjects: student.subjects ? JSON.parse(student.subjects) : [],
            attendance: Math.round(student.attendance)
        }));

        res.json({
            success: true,
            students: parsedStudents,
            count: parsedStudents.length
        });

    } catch (error) {
        console.error('❌ Error fetching students:', error);
        res.status(500).json({ 
            success: false,
            message: 'Failed to fetch students',
            error: error.message 
        });
    }
});

// Get single teacher
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const [teachers] = await db.query(`
            SELECT u.*, t.*
            FROM users u
            LEFT JOIN teachers t ON u.id = t.user_id
            WHERE u.id = ? OR t.id = ?
        `, [req.params.id, req.params.id]);

        if (teachers.length === 0) {
            return res.status(404).json({ message: 'Teacher not found' });
        }

        const teacher = teachers[0];
        teacher.subjects = teacher.subjects ? JSON.parse(teacher.subjects) : [];
        teacher.preferred_grades = teacher.preferred_grades ? JSON.parse(teacher.preferred_grades) : [];
        teacher.preferred_days = teacher.preferred_days ? JSON.parse(teacher.preferred_days) : [];
        teacher.preferred_time_slots = teacher.preferred_time_slots ? JSON.parse(teacher.preferred_time_slots) : [];

        res.json(teacher);
    } catch (error) {
        console.error('Error fetching teacher:', error);
        res.status(500).json({ message: 'Failed to fetch teacher' });
    }
});

// Approve teacher
router.post('/:id/approve', requireAdmin, async (req, res) => {
    try {
        await db.query(
            'UPDATE users SET status = "active" WHERE id = ?',
            [req.params.id]
        );

        res.json({ 
            success: true,
            message: 'Teacher approved successfully' 
        });
    } catch (error) {
        console.error('Error approving teacher:', error);
        res.status(500).json({ message: 'Failed to approve teacher' });
    }
});

// Reject teacher
router.post('/:id/reject', requireAdmin, async (req, res) => {
    try {
        await db.query(
            'UPDATE users SET status = "rejected" WHERE id = ?',
            [req.params.id]
        );

        res.json({ 
            success: true,
            message: 'Teacher rejected' 
        });
    } catch (error) {
        console.error('Error rejecting teacher:', error);
        res.status(500).json({ message: 'Failed to reject teacher' });
    }
});

module.exports = router;