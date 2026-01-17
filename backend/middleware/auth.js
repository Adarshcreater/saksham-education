function requireAuth(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ 
            success: false, 
            message: 'Authentication required' 
        });
    }
    next();
}

function requireAdmin(req, res, next) {
    if (!req.session.userId || req.session.role !== 'admin') {
        return res.status(403).json({ 
            success: false, 
            message: 'Admin access required' 
        });
    }
    next();
}

function requireTeacher(req, res, next) {
    if (!req.session.userId || req.session.role !== 'teacher') {
        return res.status(403).json({ 
            success: false, 
            message: 'Teacher access required' 
        });
    }
    next();
}

module.exports = { requireAuth, requireAdmin, requireTeacher };