
const db = require('../config/db');

// GET /api/leaderboard/students
exports.getStudents = async (req, res, next) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 20, 1),
            100
        );

        const sql = `
            SELECT
                u.usn,
                COALESCE(d.department_name, 'General Engineering') AS department,
                COALESCE(SUM(gs.score), 0) AS totalPoints,
             DENSE_RANK() OVER (
    ORDER BY COALESCE(SUM(gs.score), 0) DESC
) AS student_rank
            FROM users u
            LEFT JOIN departments d
                ON u.department_code = d.department_code
            LEFT JOIN game_sessions gs
                ON u.usn = gs.usn AND gs.completed = TRUE
            WHERE u.role <> 'admin'
            GROUP BY u.usn, d.department_name
            HAVING COALESCE(SUM(gs.score), 0) > 0
            ORDER BY totalPoints DESC
            LIMIT ?;
        `;

        const result = await db.query(sql, [limit]);
        return res.json(result.rows);
    } catch (err) {
        next(err);
    }
};

// GET /api/leaderboard/departments
exports.getDepartments = async (req, res, next) => {
    try {
        const sql = `
            SELECT
                d.department_name AS name,
                COALESCE(SUM(gs.score), 0) AS totalPoints,
                COUNT(DISTINCT CASE
                    WHEN gs.score > 0 THEN u.usn
                    ELSE NULL
                END) AS activePlayers
            FROM departments d
            LEFT JOIN users u
                ON d.department_code = u.department_code
                AND u.role <> 'admin'
            LEFT JOIN game_sessions gs
                ON u.usn = gs.usn AND gs.completed = TRUE
            GROUP BY d.department_code, d.department_name
            ORDER BY totalPoints DESC;
        `;

        const result = await db.query(sql);
        return res.json(result.rows);
    } catch (err) {
        next(err);
    }
};
