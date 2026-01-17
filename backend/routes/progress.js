const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');

// Get progress reports
router.get('/', requireAuth, async (req, res) => {
    try {
        const { standard, subject } = req.query;

        let query = `
            SELECT pr.*, 
                   s.name as studentName, s.id as studentId, s.standard,
                   u.name as teacherName
            FROM progress_reports pr
            JOIN students s ON pr.student_id = s.id
            JOIN teachers t ON pr.teacher_id = t.id
            JOIN users u ON t.user_id = u.id
            WHERE 1=1
        `;
        let params = [];

        if (standard && standard !== 'All') {
            query += ' AND s.standard = ?';
            params.push(standard);
        }

        if (subject && subject !== 'All') {
            query += ' AND pr.subject = ?';
            params.push(subject);
        }

        query += ' ORDER BY pr.last_updated DESC';

        const [reports] = await db.query(query, params);

        // Parse JSON fields and format data
        const formattedReports = reports.map(report => ({
            ...report,
            assessments: report.assessments ? JSON.parse(report.assessments) : [],
            lastUpdated: report.last_updated || new Date().toISOString().split('T')[0]
        }));

        // Calculate stats
        const gradeDistribution = {};
        const improvementTrends = {
            excellent: 0,
            good: 0,
            stable: 0,
            attention: 0
        };

        formattedReports.forEach(report => {
            // Grade distribution
            if (report.current_grade) {
                gradeDistribution[report.current_grade] = (gradeDistribution[report.current_grade] || 0) + 1;
            }

            // Improvement trends
            const improvement = parseFloat(report.improvement) || 0;
            if (improvement > 20) improvementTrends.excellent++;
            else if (improvement >= 10) improvementTrends.good++;
            else if (improvement >= 0) improvementTrends.stable++;
            else improvementTrends.attention++;
        });

        const stats = {
            totalStudents: formattedReports.length,
            avgImprovement: formattedReports.length > 0 
                ? (formattedReports.reduce((sum, r) => sum + (parseFloat(r.improvement) || 0), 0) / formattedReports.length).toFixed(1)
                : 0,
            aGradeStudents: gradeDistribution['A'] || 0,
            improvingStudents: improvementTrends.excellent + improvementTrends.good
        };

        res.json({
            stats,
            gradeDistribution,
            improvementTrends,
            detailedReports: formattedReports
        });
    } catch (error) {
        console.error('Error fetching progress reports:', error);
        res.status(500).json({ message: 'Failed to fetch progress reports' });
    }
});

// Get student progress for teacher
router.get('/students/progress', requireAuth, async (req, res) => {
    try {
        // Get teacher's students with their progress
        const [students] = await db.query(`
            SELECT s.*,
                   pr.notes,
                   pr.assessments,
                   pr.subject,
                   pr.last_updated as lastUpdated,
                   COALESCE(AVG(CASE WHEN a.status = 'present' THEN 100 ELSE 0 END), 0) as attendance
            FROM students s
            JOIN allocations al ON s.id = al.student_id
            LEFT JOIN progress_reports pr ON s.id = pr.student_id
            LEFT JOIN attendance a ON s.id = a.student_id
            WHERE al.teacher_id = (SELECT id FROM teachers WHERE user_id = ?)
            GROUP BY s.id
        `, [req.session.userId]);

        const formattedStudents = students.map(student => ({
            ...student,
            assessments: student.assessments ? JSON.parse(student.assessments) : [],
            attendance: Math.round(student.attendance)
        }));

        res.json(formattedStudents);
    } catch (error) {
        console.error('Error fetching student progress:', error);
        res.status(500).json({ message: 'Failed to fetch student progress' });
    }
});

// Export progress report
router.get('/export', requireAuth, async (req, res) => {
    try {
        // This would generate a PDF or Excel file
        // For now, returning JSON
        const [reports] = await db.query(`
            SELECT pr.*, s.name as studentName, s.standard, u.name as teacherName
            FROM progress_reports pr
            JOIN students s ON pr.student_id = s.id
            JOIN teachers t ON pr.teacher_id = t.id
            JOIN users u ON t.user_id = u.id
            ORDER BY pr.last_updated DESC
        `);

        res.json(reports);
    } catch (error) {
        console.error('Error exporting reports:', error);
        res.status(500).json({ message: 'Failed to export reports' });
    }
});

module.exports = router;