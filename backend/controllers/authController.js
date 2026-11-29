
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'pixel-quest-dev-secret';

const DEPT_MAP = {
    CS: 'Computer Science & Engineering',
    AD: 'Artificial Intelligence & Data Science',
    IS: 'Information Science & Engineering',
    EC: 'Electronics & Communication Engineering',
    ME: 'Mechanical Engineering',
    CV: 'Civil Engineering',
};

const VALID_DEPT_CODES = new Set(['CS', 'AD', 'IS', 'EC', 'ME', 'CV']);

function parseUSN(usnString) {
    if (!usnString || typeof usnString !== 'string') return null;
    const trimmed = usnString.trim().toUpperCase();
    if (trimmed.length < 3) return null;

    if (trimmed.length >= 10 && trimmed.startsWith('NNM')) {
        const year = trimmed.substring(3, 5);
        const deptCodeRaw = trimmed.substring(5, 7);
        const rollNo = trimmed.substring(7);
        const deptCode = VALID_DEPT_CODES.has(deptCodeRaw) ? deptCodeRaw : 'CS';

        return {
            usn: trimmed,
            departmentCode: deptCode,
            year,
            rollNo,
        };
    }

    return {
        usn: trimmed,
        departmentCode: 'CS',
        year: '24',
        rollNo: trimmed.slice(-3) || '001',
    };
}

function isAdminUser(user) {
    return user?.role === 'admin' || Boolean(user?.is_admin);
}

function signToken(user) {
    const isAdmin = isAdminUser(user);
    return jwt.sign({
        usn: user.usn,
        role: user.role || (isAdmin ? 'admin' : 'student'),
        isAdmin,
    }, JWT_SECRET, { expiresIn: '24h' });
}

async function getUserStats(usn) {
    try {
        const result = await db.query(
            `SELECT
                COALESCE(SUM(score), 0) AS totalPoints,
                COALESCE(SUM(CASE WHEN game_date = CURRENT_DATE
                    THEN score ELSE 0 END), 0) AS todayPoints,
                COUNT(DISTINCT CASE WHEN game_date = CURRENT_DATE
                    AND score > 0 THEN game_type END) AS gamesPlayedToday
             FROM game_sessions
             WHERE usn = ?`,
            [usn]
        );

        const stats = result.rows[0] || {};
        return {
            totalPoints: Number(stats.totalPoints || 0),
            todayPoints: Number(stats.todayPoints || 0),
            gamesPlayedToday: Number(stats.gamesPlayedToday || 0),
        };
    } catch (error) {
        console.error('Could not fetch user stats:', error.message);
        return { totalPoints: 0, todayPoints: 0, gamesPlayedToday: 0 };
    }
}

function formatUser(user, stats = {}) {
    const isAdmin = isAdminUser(user);

    return {
        usn: user.usn,
        department: isAdmin
            ? 'System Administration'
            : (DEPT_MAP[user.department_code] || 'Computer Science & Engineering'),
        year: user.academic_year ?? null,
        rollNo: user.roll_no ?? null,
        role: user.role || (isAdmin ? 'admin' : 'student'),
        isAdmin,
        totalPoints: stats.totalPoints || 0,
        todayPoints: stats.todayPoints || 0,
        gamesPlayedToday: stats.gamesPlayedToday || 0,
    };
}

function timingSafeMatch(input, expected) {
    const a = Buffer.from(String(input), 'utf8');
    const b = Buffer.from(String(expected), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

exports.login = async (req, res, next) => {
    try {
        const parsed = parseUSN(req.body.usn);

        if (!parsed) {
            return res.status(400).json({
                error: 'INVALID ENTRY: Please provide a valid USN',
            });
        }

        let result = await db.query(
            'SELECT * FROM users WHERE usn = ?',
            [parsed.usn]
        );

        let user = result.rows[0];

        if (!user) {
            await db.query(
                `INSERT INTO users
                    (usn, department_code, academic_year, roll_no, role)
                 VALUES (?, ?, ?, ?, 'student')`,
                [parsed.usn, parsed.departmentCode, parsed.year, parsed.rollNo]
            );

            result = await db.query(
                'SELECT * FROM users WHERE usn = ?',
                [parsed.usn]
            );

            user = result.rows[0];
        }

        const stats = await getUserStats(user.usn);
        const token = signToken(user);

        return res.json({
            user: formatUser(user, stats),
            token,
        });
    } catch (err) {
        next(err);
    }
};

exports.adminLogin = async (req, res, next) => {
    try {
        const { password } = req.body;

        if (!password || typeof password !== 'string') {
            return res.status(400).json({ error: 'Password is required' });
        }

        const configuredAdminPassword = process.env.ADMIN_PASSWORD || 'hey1234';

        let result = await db.query(
            "SELECT * FROM users WHERE role = 'admin' LIMIT 1"
        );

        let adminUser = result.rows[0];

        if (!adminUser) {
            const defaultHash = await bcrypt.hash(configuredAdminPassword, 10);

            await db.query(
                `INSERT INTO users
                    (usn, department_code, academic_year, roll_no, role, password_hash)
                 VALUES ('ADMIN', 'CS', '00', 0, 'admin', ?)`,
                [defaultHash]
            );

            result = await db.query(
                "SELECT * FROM users WHERE role = 'admin' LIMIT 1"
            );

            adminUser = result.rows[0];
        }

        let isMatch = false;

        if (adminUser.password_hash) {
            isMatch = await bcrypt.compare(password, adminUser.password_hash);
        }

        if (!isMatch && timingSafeMatch(password, configuredAdminPassword)) {
            isMatch = true;
            const updatedHash = await bcrypt.hash(configuredAdminPassword, 10);

            await db.query(
                'UPDATE users SET password_hash = ? WHERE usn = ?',
                [updatedHash, adminUser.usn]
            );
        }

        if (!isMatch) {
            return res.status(401).json({ error: 'Incorrect admin password' });
        }

        return res.json({
            user: formatUser(adminUser),
            token: signToken(adminUser),
        });
    } catch (err) {
        next(err);
    }
};

exports.getMe = async (req, res, next) => {
    try {
        const result = await db.query(
            'SELECT * FROM users WHERE usn = ?',
            [req.user.usn]
        );

        const user = result.rows[0];

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const stats = await getUserStats(user.usn);

        return res.json({ user: formatUser(user, stats) });
    } catch (err) {
        next(err);
    }
};
