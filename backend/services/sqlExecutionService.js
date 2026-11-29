
const mysql = require('mysql2/promise');
const { performance } = require('perf_hooks');

const MAX_EXECUTION_MS = 3000;
const MAX_RETURNED_ROWS = 100;

const IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/;

const ALLOWED_TYPES = new Set([
    'INT',
    'INTEGER',
    'BIGINT',
    'SMALLINT',
    'TINYINT',
    'NUMERIC',
    'DECIMAL',
    'REAL',
    'FLOAT',
    'DOUBLE',
    'DOUBLE PRECISION',
    'TEXT',
    'MEDIUMTEXT',
    'LONGTEXT',
    'BOOLEAN',
    'BOOL',
    'DATE',
    'DATETIME',
    'TIMESTAMP',
    'JSON'
]);

let qqPool = null;

function getExecutionPool() {
    if (qqPool) return qqPool;

    const required = [
        'QQ_DB_HOST',
        'QQ_DB_PORT',
        'QQ_DB_USER',
        'QQ_DB_PASSWORD'
    ];

    const missing = required.filter(
        (key) => !process.env[key]
    );

    if (missing.length > 0) {
        const err = new Error(
            `Missing Query Quest database configuration: ${missing.join(', ')}`
        );
        err.category = 'configuration_error';
        throw err;
    }

    qqPool = mysql.createPool({
        host: process.env.QQ_DB_HOST,
        port: Number(process.env.QQ_DB_PORT),
        user: process.env.QQ_DB_USER,
        password: process.env.QQ_DB_PASSWORD,
        database: 'query_quest_sandbox',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 20,
        connectTimeout: 5000,
        enableKeepAlive: true
    });

    return qqPool;
}

function assertIdentifier(name, label = 'identifier') {
    const value = String(name || '');

    if (!IDENTIFIER_RE.test(value)) {
        const err = new Error(`Invalid SQL ${label}: '${value}'.`);
        err.status = 400;
        err.category = 'validation_error';
        throw err;
    }

    return `\`${value}\``;
}

function normalizeColType(typeStr) {
    const cleaned = String(typeStr || '')
        .trim()
        .toUpperCase();

    if (
        ALLOWED_TYPES.has(cleaned) ||
        /^(VARCHAR|CHAR)\(\d{1,4}\)$/.test(cleaned) ||
        /^(NUMERIC|DECIMAL)\(\d{1,2},\d{1,2}\)$/.test(cleaned)
    ) {
        return cleaned;
    }

    return 'TEXT';
}

function classifyMysqlError(err) {
    const code = err?.code || '';
    const errno = Number(err?.errno || 0);

    if (
        code === 'ER_QUERY_TIMEOUT' ||
        errno === 3024 ||
        err?.category === 'timeout_error'
    ) {
        return {
            category: 'timeout_error',
            message: `Query exceeded the ${MAX_EXECUTION_MS / 1000}-second execution time limit.`
        };
    }

    if (
        code === 'ER_TABLEACCESS_DENIED_ERROR' ||
        code === 'ER_DBACCESS_DENIED_ERROR' ||
        code === 'ER_ACCESS_DENIED_ERROR' ||
        errno === 1142 ||
        errno === 1044
    ) {
        return {
            category: 'permission_error',
            message: 'Permission denied: query attempted a restricted operation.'
        };
    }

    if (
        code.startsWith('ER_PARSE') ||
        code === 'ER_BAD_FIELD_ERROR' ||
        code === 'ER_NO_SUCH_TABLE' ||
        code === 'ER_WRONG_FIELD_WITH_GROUP'
    ) {
        return {
            category: 'syntax_error',
            message: err.message || 'SQL error in query.'
        };
    }

    return {
        category: 'runtime_error',
        message: err.message || 'Failed to execute SQL query.'
    };
}

function createQueryError(message, category = 'validation_error') {
    const err = new Error(message);
    err.status = 400;
    err.category = category;
    return err;
}

async function createChallengeTables(connection, challengeRecord, createdTables) {
    const schemaDef = challengeRecord?.schema_definition;
    const seedTables = challengeRecord?.seed_data?.tables || {};

    if (
        !schemaDef ||
        !Array.isArray(schemaDef.tables) ||
        schemaDef.tables.length === 0
    ) {
        throw createQueryError(
            'Challenge schema_definition is missing.',
            'configuration_error'
        );
    }

    // Create temporary tables for this connection only.
    for (const table of schemaDef.tables) {
        const tableName = assertIdentifier(table.name, 'table');

        if (!Array.isArray(table.columns) || table.columns.length === 0) {
            throw createQueryError(
                `No columns defined for table ${table.name}.`,
                'configuration_error'
            );
        }

        const columnDefinitions = table.columns.map((column) => {
            const columnName = assertIdentifier(column.name, 'column');
            const columnType = normalizeColType(column.type);

            const nullable = column.nullable === false
                ? ' NOT NULL'
                : '';

            const primaryKey = column.primaryKey
                ? ' PRIMARY KEY'
                : '';

            return `${columnName} ${columnType}${nullable}${primaryKey}`;
        });

        await connection.query(
            `CREATE TEMPORARY TABLE ${tableName} (${columnDefinitions.join(', ')}) ENGINE=InnoDB`
        );

        createdTables.push(table.name);
    }

    // Insert seed data using placeholders.
    for (const table of schemaDef.tables) {
        const rows = Array.isArray(seedTables[table.name])
            ? seedTables[table.name]
            : [];

        if (rows.length === 0) continue;

        const tableName = assertIdentifier(table.name, 'table');
        const columnNames = table.columns.map((column) => column.name);
        const columnIdentifiers = columnNames.map(
            (name) => assertIdentifier(name, 'column')
        );

        const placeholders = columnNames.map(() => '?').join(', ');

        const insertSql = `
            INSERT INTO ${tableName}
            (${columnIdentifiers.join(', ')})
            VALUES (${placeholders})
        `;

        for (const row of rows) {
            const values = columnNames.map((columnName) =>
                row?.[columnName] === undefined
                    ? null
                    : row[columnName]
            );

            await connection.execute(insertSql, values);
        }
    }
}

async function executeSandboxedQuery(cleanSql, challengeId, challengeRecord = null) {
    let connection = null;
    let reusableConnection = true;

    const createdTables = [];
    const startTime = performance.now();

    try {
        if (!challengeRecord) {
            throw createQueryError(
                'Challenge schema data is required for SQL execution.',
                'configuration_error'
            );
        }

        if (!String(cleanSql || '').trim()) {
            throw createQueryError('SQL query cannot be empty.');
        }

        // This service expects a query already validated by sqlValidationService.
        const sql = String(cleanSql)
            .trim()
            .replace(/;\s*$/, '');

        if (!/^(SELECT|WITH)\b/i.test(sql)) {
            throw createQueryError(
                'Only SELECT queries and SELECT-based CTEs are allowed.'
            );
        }

        const pool = getExecutionPool();
        connection = await pool.getConnection();

        // Configure a server-side execution timeout.
        await connection.query(
            `SET SESSION max_execution_time = ${MAX_EXECUTION_MS}`
        );

        // Build the challenge's isolated temporary tables.
        await createChallengeTables(
            connection,
            challengeRecord,
            createdTables
        );

        const wrappedSql = `
            SELECT *
            FROM (${sql}) AS _qq_result
            LIMIT ${MAX_RETURNED_ROWS + 1}
        `;

        const [result, fields] = await connection.query(wrappedSql);

        const durationMs = Math.max(
            1,
            Math.round(performance.now() - startTime)
        );

        const truncated = result.length > MAX_RETURNED_ROWS;

        const rows = truncated
            ? result.slice(0, MAX_RETURNED_ROWS)
            : result;

        const columns = (fields || []).map((field) => field.name);

        return {
            success: true,
            columns,
            rows,
            rowCount: rows.length,
            truncated,
            durationMs
        };
    } catch (err) {
        const classified = classifyMysqlError(err);

        return {
            success: false,
            columns: [],
            rows: [],
            rowCount: 0,
            truncated: false,
            durationMs: Math.max(
                0,
                Math.round(performance.now() - startTime)
            ),
            error: classified.message,
            errorCategory: classified.category
        };
    } finally {
        if (connection) {
            // Remove all temporary tables before reusing this connection.
            for (const tableName of [...createdTables].reverse()) {
                try {
                    await connection.query(
                        `DROP TEMPORARY TABLE IF EXISTS ${assertIdentifier(tableName, 'table')}`
                    );
                } catch {
                    reusableConnection = false;
                }
            }

            try {
                await connection.query(
                    'SET SESSION max_execution_time = 0'
                );
            } catch {
                reusableConnection = false;
            }

            if (reusableConnection) {
                connection.release();
            } else {
                connection.destroy();
            }
        }
    }
}

module.exports = {
    executeSandboxedQuery,
    MAX_EXECUTION_MS,
    MAX_RETURNED_ROWS
};
