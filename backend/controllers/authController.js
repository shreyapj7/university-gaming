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

/**
 * Parses and validates a USN string.
 * Gracefully handles standard NNM-format (e.g. NNM24CS001) as well as custom test USNs.
 */
function parseUSN(usnString) {
    if (!usnString || typeof usnString !== 'string') return null;
    const trimmed = usnString.trim().toUpperCase();
    if (trimmed.length < 3) return null;

    // Check for NNM format (e.g. NNM24CS001)
    if (trimmed.length >= 10 && trimmed.startsWith('NNM')) {
        const year = trimmed.substring(3, 5);
        const deptCodeRaw = trimmed.substring(5, 7);
        const rollNo = trimmed.substring(7);
        const deptCode = VALID_DEPT_CODES.has(deptCodeRaw) ? deptCodeRaw : 'CS';
        const department = DEPT_MAP[deptCode] || 'Computer Science & Engineering';

        return {
            usn: trimmed,
            departmentCode: deptCode,
            department,
            year,
            rollNo,
        };
    }

    // Fallback for custom/short test USNs: default to CS
    return {
        usn: trimmed,
        departmentCode: 'CS',
        department: 'Computer Science & Engineering',
        year: '24',
        rollNo: trimmed.slice(-3) || '001',
    };
}

function isAdminUser(user) {
    return user?.role === 'admin' || Boolean(user?.is_admin);
}

function signToken(user) {
    const isAdmin = isAdminUser(user);
    return jwt.sign(
        {
            usn: user.usn,
            role: user.role || (isAdmin ? 'admin' : 'student'),
            isAdmin,
        },
        JWT_SECRET,
        { expiresIn: '24h' }
    );
}

/**
 * Retrieves user's live score statistics from game_scores.
 */
async function getUserStats(usn) {
    try {
        const res = await db.query(
            `SELECT 
                COALESCE(SUM(score), 0)::INT AS "totalPoints",
                COALESCE(SUM(score) FILTER (WHERE game_date = CURRENT_DATE), 0)::INT AS "todayPoints",
                COUNT(DISTINCT game_name) FILTER (WHERE game_date = CURRENT_DATE AND score > 0)::INT AS "gamesPlayedToday"
             FROM game_scores
             WHERE usn = $1`,
            [usn]
        );
        return res.rows[0] || { totalPoints: 0, todayPoints: 0, gamesPlayedToday: 0 };
    } catch {
        return { totalPoints: 0, todayPoints: 0, gamesPlayedToday: 0 };
    }
}

function formatUser(user, stats = {}) {
    const isAdmin = isAdminUser(user);
    return {
        usn: user.usn,
        department: isAdmin ? 'System Administration' : (user.department || DEPT_MAP[user.department_code] || 'Computer Science & Engineering'),
        year: user.academic_year ?? user.year ?? null,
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

/**
 * POST /api/auth/login
 * Validates USN, creates student record if new, and returns profile with score stats & JWT.
 */
exports.login = async (req, res, next) => {
    try {
        const { usn } = req.body;
        const parsed = parseUSN(usn);
        if (!parsed) {
            return res.status(400).json({ error: 'INVALID ENTRY: Please provide a valid USN' });
        }

        const userRes = await db.query('SELECT * FROM users WHERE usn = $1', [parsed.usn]);
        let user = userRes.rows[0];

        if (!user) {
            const insertRes = await db.query(
                `INSERT INTO users (usn, department, department_code, academic_year, roll_no, role)
                 VALUES ($1, $2, $3, $4, $5, 'student')
                 RETURNING *`,
                [parsed.usn, parsed.department, parsed.departmentCode, parsed.year, parsed.rollNo]
            );
            user = insertRes.rows[0];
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

/**
 * POST /api/auth/admin-login
 */
exports.adminLogin = async (req, res, next) => {
    try {
        const { password } = req.body;
        if (!password || typeof password !== 'string') {
            return res.status(400).json({ error: 'Password is required' });
        }

        const configuredAdminPassword = process.env.ADMIN_PASSWORD || 'hey1234';

        const adminRes = await db.query("SELECT * FROM users WHERE role = 'admin' LIMIT 1");
        let adminUser = adminRes.rows[0];

        if (!adminUser) {
            const defaultHash = await bcrypt.hash(configuredAdminPassword, 10);
            const insertAdmin = await db.query(
                `INSERT INTO users (usn, department, department_code, academic_year, roll_no, role, password_hash)
                 VALUES ('ADMIN', 'System Administration', 'CS', '00', '000', 'admin', $1)
                 RETURNING *`,
                [defaultHash]
            );
            adminUser = insertAdmin.rows[0];
        }

        let isMatch = false;
        if (adminUser.password_hash) {
            isMatch = await bcrypt.compare(password, adminUser.password_hash);
        }

        if (!isMatch && timingSafeMatch(password, configuredAdminPassword)) {
            isMatch = true;
            const updatedHash = await bcrypt.hash(configuredAdminPassword, 10);
            await db.query('UPDATE users SET password_hash = $1 WHERE usn = $2', [updatedHash, adminUser.usn]);
        }

        if (!isMatch) {
            return res.status(401).json({ error: 'Incorrect admin password' });
        }

        const token = signToken(adminUser);
        return res.json({
            user: formatUser(adminUser),
            token,
        });
    } catch (err) {
        next(err);
    }
};

/**
 * GET /api/auth/me
 */
exports.getMe = async (req, res, next) => {
    try {
        const userRes = await db.query('SELECT * FROM users WHERE usn = $1', [req.user.usn]);
        const user = userRes.rows[0];
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const stats = await getUserStats(user.usn);
        return res.json({ user: formatUser(user, stats) });
    } catch (err) {
        next(err);
    }
};
