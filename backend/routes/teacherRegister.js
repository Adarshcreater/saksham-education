const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/database');

// Register a new teacher
router.post('/', async (req, res) => {
    try {
        const { name, email, password, subjects, phone, qualification } = req.body;

        // Validation
        if (!name || !email || !password) {
            return res.status(400).json({ 
                success: false, 
                message: 'Name, email, and password are required' 
            });
        }

        // Check if user already exists
        const [existingUser] = await db.query(
            'SELECT * FROM users WHERE email = ?',
            [email]
        );

        if (existingUser.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Email already registered' 
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Start transaction
        const connection = await db.getConnection();
        await connection.beginTransaction();

        try {
            // Insert into users table
            const [userResult] = await connection.query(
                'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
                [name, email, hashedPassword, 'teacher']
            );

            const userId = userResult.insertId;

            // Insert into teachers table
            await connection.query(
                'INSERT INTO teachers (user_id, name, subjects, phone, qualification) VALUES (?, ?, ?, ?, ?)',
                [userId, name, JSON.stringify(subjects || []), phone || '', qualification || '']
            );

            await connection.commit();
            connection.release();

            res.status(201).json({ 
                success: true, 
                message: 'Teacher registered successfully',
                userId: userId
            });

        } catch (error) {
            await connection.rollback();
            connection.release();
            throw error;
        }

    } catch (error) {
        console.error('Error registering teacher:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to register teacher',
            error: error.message 
        });
    }
});

module.exports = router;