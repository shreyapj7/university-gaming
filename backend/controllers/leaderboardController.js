const db = require('../config/db');

/**
 * GET /api/leaderboard/students
 * Straightforward student leaderboard querying users and game_scores directly with pure SQL.
 */
exports.getStudents = async (req, res, next) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

        const sql = `
            SELECT 
                u.usn,
                COALESCE(d.department_name, u.department, 'General Engineering') AS department,
                COALESCE(SUM(gs.score), 0)::INT AS "totalPoints",
                DENSE_RANK() OVER (ORDER BY COALESCE(SUM(gs.score), 0) DESC)::INT AS rank
            FROM users u
            LEFT JOIN departments d ON u.department_code = d.department_code
            LEFT JOIN game_scores gs ON u.usn = gs.usn AND (gs.details->>'completed' IS NULL OR gs.details->>'completed' <> 'false')
            WHERE u.role <> 'admin'
            GROUP BY u.usn, d.department_name, u.department
            HAVING COALESCE(SUM(gs.score), 0) > 0
            ORDER BY "totalPoints" DESC
            LIMIT $1;
        `;

        const result = await db.query(sql, [limit]);
        return res.json(result.rows);
    } catch (err) {
        next(err);
    }
};

/**
 * GET /api/leaderboard/departments
 * Clean department standings aggregating points directly with pure SQL.
 */
exports.getDepartments = async (req, res, next) => {
    try {
        const sql = `
            SELECT 
                d.department_name AS name,
                COALESCE(SUM(gs.score), 0)::INT AS "totalPoints",
                COUNT(DISTINCT u.usn) FILTER (WHERE gs.score > 0 AND (gs.details->>'completed' IS NULL OR gs.details->>'completed' <> 'false'))::INT AS "activePlayers"
            FROM departments d
            LEFT JOIN users u ON d.department_code = u.department_code AND u.role <> 'admin'
            LEFT JOIN game_scores gs ON u.usn = gs.usn AND (gs.details->>'completed' IS NULL OR gs.details->>'completed' <> 'false')
            GROUP BY d.department_name
            ORDER BY "totalPoints" DESC;
        `;

        const result = await db.query(sql);
        return res.json(result.rows);
    } catch (err) {
        next(err);
    }
};
