
const db = require('../config/db');

const {
    getISTDate,
    toDbDifficulty,
    unpackChallengeMeta,
    packExpectedResult,
    formatAdminChallenge,
} = require('../utils/queryQuestMeta');

const VALID_DIFFICULTIES = [
    'ROOKIE', 'EXPLORER', 'MASTER',
    'EASY', 'MEDIUM', 'HARD'
];

const IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/;

const ALLOWED_TYPES = new Set([
    'INT', 'INTEGER', 'BIGINT', 'SMALLINT',
    'NUMERIC', 'DECIMAL', 'REAL', 'DOUBLE',
    'DOUBLE PRECISION', 'TEXT', 'BOOLEAN', 'BOOL',
    'DATE', 'TIMESTAMP', 'DATETIME',
]);

function isValidColumnType(typeStr) {
    const cleaned = String(typeStr || '').trim().toUpperCase();

    if (ALLOWED_TYPES.has(cleaned)) return true;

    return /^(VARCHAR|CHAR)\(\d{1,4}\)$/.test(cleaned) ||
        /^(NUMERIC|DECIMAL)\(\d{1,2},\d{1,2}\)$/.test(cleaned);
}

function validateChallengePayload(body) {
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const difficulty = toDbDifficulty(
        String(body.difficulty || '').trim().toUpperCase()
    );
    const topic = String(body.topic || '').trim();
    const scenario = String(body.scenario || '').trim();

    const challengeDate =
        body.challengeDate ||
        body.challenge_date ||
        getISTDate();

    const missionOrder = Number(
        body.missionOrder ?? body.mission_order ?? 1
    );

    const isActive = body.isActive !== undefined
        ? Boolean(body.isActive)
        : (body.is_active !== undefined ? Boolean(body.is_active) : true);

    const starterQuery = String(
        body.starterQuery ||
        body.starter_query ||
        'SELECT *\nFROM table_name;'
    );

    const schemaDefinition =
        body.schemaDefinition || body.schema_definition;

    const seedData = body.seedData || body.seed_data;

    const expectedResult =
        body.expectedResult || body.expected_result;

    const hints = Array.isArray(body.hints)
        ? body.hints.map(h => String(h || '').trim()).filter(Boolean)
        : [];

    const explanation =
        body.explanation && typeof body.explanation === 'object'
            ? body.explanation
            : {};

    if (!title || !description || !scenario || !topic) {
        return {
            error: 'Title, topic, scenario, and mission description are required.'
        };
    }

    if (!difficulty) {
        return {
            error: `Difficulty must be one of: ${VALID_DIFFICULTIES.join(', ')}`
        };
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(challengeDate)) {
        return { error: 'challengeDate must be YYYY-MM-DD.' };
    }

    if (!Number.isInteger(missionOrder) ||
        missionOrder < 1 ||
        missionOrder > 20) {
        return {
            error: 'missionOrder must be an integer between 1 and 20.'
        };
    }

    if (!schemaDefinition ||
        !Array.isArray(schemaDefinition.tables) ||
        !schemaDefinition.tables.length) {
        return {
            error: 'schemaDefinition.tables must contain at least one practice table.'
        };
    }

    const tableNames = new Set();

    for (const tbl of schemaDefinition.tables) {
        if (!IDENTIFIER_RE.test(tbl?.name || '')) {
            return {
                error: `Invalid table identifier: '${tbl?.name}'.`
            };
        }

        tableNames.add(tbl.name);

        if (!Array.isArray(tbl.columns) || !tbl.columns.length) {
            return {
                error: `Table '${tbl.name}' must define at least one column.`
            };
        }

        for (const col of tbl.columns) {
            if (!IDENTIFIER_RE.test(col?.name || '')) {
                return {
                    error: `Invalid column name '${col?.name}' on table '${tbl.name}'.`
                };
            }

            if (!isValidColumnType(col?.type)) {
                return {
                    error: `Unsupported column type '${col?.type}' on '${tbl.name}.${col.name}'.`
                };
            }

            if (col.foreignKey &&
                (!IDENTIFIER_RE.test(col.foreignKey.table || '') ||
                 !IDENTIFIER_RE.test(col.foreignKey.column || ''))) {
                return {
                    error: `Invalid foreign key on '${tbl.name}.${col.name}'.`
                };
            }
        }
    }

    if (!seedData ||
        typeof seedData !== 'object' ||
        !seedData.tables ||
        typeof seedData.tables !== 'object' ||
        Array.isArray(seedData.tables)) {
        return { error: 'seedData.tables object is required.' };
    }

    for (const tName of Object.keys(seedData.tables)) {
        if (!tableNames.has(tName) ||
            !Array.isArray(seedData.tables[tName])) {
            return {
                error: `seedData.tables['${tName}'] must match a defined table and be an array of rows.`
            };
        }
    }

    if (!expectedResult ||
        !Array.isArray(expectedResult.columns) ||
        !expectedResult.columns.length ||
        !Array.isArray(expectedResult.rows)) {
        return {
            error: 'expectedResult must define non-empty columns array and rows array.'
        };
    }

    return {
        record: {
            title,
            description,
            difficulty,
            topic,
            scenario,
            schema_definition: schemaDefinition,
            seed_data: seedData,

            expected_result: packExpectedResult({
                expectedResult,
                missionOrder,
                hints,
                explanation,
                starterQuery,
                description,
            }),

            challenge_date: challengeDate,
            points: 10,
            is_active: isActive,
        },
    };
}

// GET /api/admin/query-quest/challenges
exports.listChallenges = async (req, res, next) => {
    try {
        let sql = 'SELECT * FROM query_quest_challenges';
        const params = [];

        if (req.query.date) {
            sql += ' WHERE challenge_date = ?';
            params.push(req.query.date);
        }

        sql += ' ORDER BY challenge_date DESC, id ASC';

        const result = await db.query(sql, params);

        const formatted = result.rows.map(formatAdminChallenge);

        return res.json({ challenges: formatted });
    } catch (err) {
        next(err);
    }
};

// POST /api/admin/query-quest/challenges
exports.createChallenge = async (req, res, next) => {
    try {
        const { error, record } = validateChallengePayload(req.body);

        if (error) {
            return res.status(400).json({ error });
        }

        const result = await db.query(
            `INSERT INTO query_quest_challenges
                (title, difficulty, topic, scenario,
                 schema_definition, seed_data, expected_output,
                 challenge_date, points, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                record.title,
                record.difficulty,
                record.topic,
                record.scenario,
                JSON.stringify(record.schema_definition),
                JSON.stringify(record.seed_data),
                JSON.stringify(record.expected_result),
                record.challenge_date,
                record.points,
                record.is_active,
            ]
        );

        const inserted = await db.query(
            'SELECT * FROM query_quest_challenges WHERE id = ?',
            [result.insertId]
        );

        return res.status(201).json({
            challenge: formatAdminChallenge(inserted.rows[0]),
        });
    } catch (err) {
        next(err);
    }
};

// PUT /api/admin/query-quest/challenges/:id
exports.updateChallenge = async (req, res, next) => {
    try {
        const challengeId = Number(req.params.id);

        if (!Number.isInteger(challengeId) || challengeId < 1) {
            return res.status(400).json({
                error: 'Invalid challenge ID'
            });
        }

        const fetchRes = await db.query(
            'SELECT * FROM query_quest_challenges WHERE id = ?',
            [challengeId]
        );

        const existing = fetchRes.rows[0];

        if (!existing) {
            return res.status(404).json({
                error: 'Challenge not found'
            });
        }

        if (
            Object.keys(req.body).length === 1 &&
            req.body.isActive !== undefined
        ) {
            await db.query(
                'UPDATE query_quest_challenges SET is_active = ? WHERE id = ?',
                [Boolean(req.body.isActive), challengeId]
            );

            const updated = await db.query(
                'SELECT * FROM query_quest_challenges WHERE id = ?',
                [challengeId]
            );

            return res.json({
                challenge: formatAdminChallenge(updated.rows[0])
            });
        }

        const meta = unpackChallengeMeta(existing);

        const mergedInput = {
            title: existing.title,
            description: meta.description,
            difficulty: existing.difficulty,
            topic: existing.topic,
            scenario: existing.scenario,
            challengeDate: existing.challenge_date,
            missionOrder: meta.missionOrder,
            isActive: existing.is_active,
            starterQuery: meta.starterQuery,
            schemaDefinition: existing.schema_definition,
            seedData: existing.seed_data,
            expectedResult: meta.expectedResult,
            hints: meta.hints,
            explanation: meta.explanation,
            ...req.body,
        };

        const { error, record } =
            validateChallengePayload(mergedInput);

        if (error) {
            return res.status(400).json({ error });
        }

        await db.query(
            `UPDATE query_quest_challenges
             SET title = ?,
                 difficulty = ?,
                 topic = ?,
                 scenario = ?,
                 schema_definition = ?,
                 seed_data = ?,
                 expected_output = ?,
                 challenge_date = ?,
                 points = ?,
                 is_active = ?
             WHERE id = ?`,
            [
                record.title,
                record.difficulty,
                record.topic,
                record.scenario,
                JSON.stringify(record.schema_definition),
                JSON.stringify(record.seed_data),
                JSON.stringify(record.expected_result),
                record.challenge_date,
                record.points,
                record.is_active,
                challengeId,
            ]
        );

        const updated = await db.query(
            'SELECT * FROM query_quest_challenges WHERE id = ?',
            [challengeId]
        );

        return res.json({
            challenge: formatAdminChallenge(updated.rows[0])
        });
    } catch (err) {
        next(err);
    }
};

// DELETE /api/admin/query-quest/challenges/:id
exports.deleteChallenge = async (req, res, next) => {
    try {
        const challengeId = Number(req.params.id);

        if (!Number.isInteger(challengeId) || challengeId < 1) {
            return res.status(400).json({
                error: 'Invalid challenge ID'
            });
        }

        const check = await db.query(
            'SELECT id FROM query_quest_challenges WHERE id = ?',
            [challengeId]
        );

        if (!check.rows.length) {
            return res.status(404).json({
                error: 'Challenge not found'
            });
        }

        if (req.query.mode === 'deactivate') {
            await db.query(
                'UPDATE query_quest_challenges SET is_active = FALSE WHERE id = ?',
                [challengeId]
            );

            const updated = await db.query(
                'SELECT * FROM query_quest_challenges WHERE id = ?',
                [challengeId]
            );

            return res.json({
                success: true,
                deactivated: true,
                challenge: formatAdminChallenge(updated.rows[0]),
            });
        }

        await db.query(
            'DELETE FROM query_quest_challenges WHERE id = ?',
            [challengeId]
        );

        return res.json({
            success: true,
            deleted: true
        });
    } catch (err) {
        next(err);
    }
};
