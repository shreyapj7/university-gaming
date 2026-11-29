
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'pixel_quest',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

module.exports = {
    pool,

    query: async (sql, params = []) => {
        const [result] = await pool.execute(sql, params);

        if (Array.isArray(result)) {
            return {
                rows: result,
                rowCount: result.length
            };
        }

        return {
            rows: [],
            rowCount: result.affectedRows || 0,
            insertId: result.insertId || null,
            affectedRows: result.affectedRows || 0
        };
    }
};
