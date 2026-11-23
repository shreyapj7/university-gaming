const db = require('../config/db');
const {
    isValidUuid,
    getISTDate,
    toDbDifficulty,
    unpackChallengeMeta,
    packExpectedResult,
    formatAdminChallenge,
} = require('../utils/queryQuestMeta');

const VALID_DIFFICULTIES = ['ROOKIE', 'EXPLORER', 'MASTER', 'EASY', 'MEDIUM', 'HARD'];
const IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/;
const ALLOWED_TYPES = new Set([
    'INT',
    'INTEGER',
    'BIGINT',
    'SMALLINT',
    'NUMERIC',
    'DECIMAL',
    'REAL',
    'DOUBLE PRECISION',
    'TEXT',
    'BOOLEAN',
    'BOOL',
    'DATE',
    'TIMESTAMP',
    'TIMESTAMPTZ',
]);

function isValidColumnType(typeStr) {
    const cleaned = String(typeStr || '').trim().toUpperCase();
    if (ALLOWED_TYPES.has(cleaned)) return true;
    return /^(VARCHAR|CHAR)\(\d{1,4}\)$/.test(cleaned) || /^NUMERIC\(\d{1,2},\d{1,2}\)$/.test(cleaned);
}

function validateChallengePayload(body) {
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const difficultyRaw = String(body.difficulty || '').trim().toUpperCase();
    const difficulty = toDbDifficulty(difficultyRaw);
    const topic = String(body.topic || '').trim();
    const scenario = String(body.scenario || '').trim();
    const challengeDate = body.challengeDate || body.challenge_date || getISTDate();
    const missionOrder = Number(body.missionOrder ?? body.mission_order ?? 1);
    const isActive =
        body.isActive !== undefined
            ? Boolean(body.isActive)
            : (body.is_active !== undefined ? Boolean(body.is_active) : true);
    const starterQuery = String(body.starterQuery || body.starter_query || 'SELECT *\nFROM table_name;');

    const schemaDefinition = body.schemaDefinition || body.schema_definition;
    const seedData = body.seedData || body.seed_data;
    const expectedResult = body.expectedResult || body.expected_result;
    const hints = Array.isArray(body.hints) ? body.hints.map((h) => String(h || '').trim()).filter(Boolean) : [];
    const explanation = body.explanation && typeof body.explanation === 'object' ? body.explanation : {};

    if (!title || !description || !scenario || !topic) {
        return { error: 'Title, topic, scenario, and mission description are required.' };
    }
    if (!difficulty) {
        return { error: `Difficulty must be one of: ${VALID_DIFFICULTIES.join(', ')}` };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(challengeDate)) {
        return { error: 'challengeDate must be YYYY-MM-DD.' };
    }
    if (!Number.isInteger(missionOrder) || missionOrder < 1 || missionOrder > 20) {
        return { error: 'missionOrder must be an integer between 1 and 20.' };
    }
    if (!schemaDefinition || !Array.isArray(schemaDefinition.tables) || schemaDefinition.tables.length === 0) {
        return { error: 'schemaDefinition.tables must contain at least one practice table.' };
    }

    const tableNames = new Set();
    for (const tbl of schemaDefinition.tables) {
        if (!IDENTIFIER_RE.test(tbl?.name || '')) {
            return { error: `Invalid table identifier: '${tbl?.name}'. Use letters, digits, and underscores only.` };
        }
        tableNames.add(tbl.name);
        if (!Array.isArray(tbl.columns) || tbl.columns.length === 0) {
            return { error: `Table '${tbl.name}' must define at least one column.` };
        }
        for (const col of tbl.columns) {
            if (!IDENTIFIER_RE.test(col?.name || '')) {
                return { error: `Invalid column name '${col?.name}' on table '${tbl.name}'.` };
            }
            if (!isValidColumnType(col?.type)) {
                return { error: `Unsupported column type '${col?.type}' on '${tbl.name}.${col.name}'.` };
            }
            if (col.foreignKey) {
                if (!IDENTIFIER_RE.test(col.foreignKey.table || '') || !IDENTIFIER_RE.test(col.foreignKey.column || '')) {
                    return { error: `Invalid foreign key on '${tbl.name}.${col.name}'.` };
                }
            }
        }
    }

    if (!seedData || typeof seedData !== 'object' || typeof seedData.tables !== 'object') {
        return { error: 'seedData.tables object is required.' };
    }
    for (const tName of Object.keys(seedData.tables)) {
        if (!tableNames.has(tName) || !Array.isArray(seedData.tables[tName])) {
            return { error: `seedData.tables['${tName}'] must match a defined table and be an array of rows.` };
        }
    }

    if (
        !expectedResult ||
        !Array.isArray(expectedResult.columns) ||
        expectedResult.columns.length === 0 ||
        !Array.isArray(expectedResult.rows)
    ) {
        return { error: 'expectedResult must define non-empty columns array and rows array.' };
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
            }),
            challenge_date: challengeDate,
            points: 10,
            is_active: isActive,
        },
    };
}

/**
 * GET /api/admin/query-quest/challenges
 * Lists all Query Quest challenges using pure SQL.
 */
exports.listChallenges = async (req, res, next) => {
    try {
        let sql = 'SELECT * FROM query_quest_challenges';
        const params = [];

        if (req.query.date) {
            sql += ' WHERE challenge_date = $1';
            params.push(req.query.date);
        }

        sql += ' ORDER BY challenge_date DESC';

        const result = await db.query(sql, params);

        const formatted = result.rows
            .map(formatAdminChallenge)
            .sort((a, b) => {
                if (a.challenge_date !== b.challenge_date) {
                    return a.challenge_date < b.challenge_date ? 1 : -1;
                }
                return (a.mission_order || 1) - (b.mission_order || 1);
            });

        return res.json({ challenges: formatted });
    } catch (err) {
        next(err);
    }
};

/**
 * POST /api/admin/query-quest/challenges
 * Creates a new Query Quest challenge using pure SQL.
 */
exports.createChallenge = async (req, res, next) => {
    try {
        const { error: valErr, record } = validateChallengePayload(req.body);
        if (valErr) {
            return res.status(400).json({ error: valErr });
        }

        const sql = `
            INSERT INTO query_quest_challenges 
            (title, description, difficulty, topic, scenario, schema_definition, seed_data, expected_result, challenge_date, points, is_active)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            RETURNING *
        `;

        const params = [
            record.title,
            record.description,
            record.difficulty,
            record.topic,
            record.scenario,
            JSON.stringify(record.schema_definition),
            JSON.stringify(record.seed_data),
            JSON.stringify(record.expected_result),
            record.challenge_date,
            record.points,
            record.is_active,
        ];

        const result = await db.query(sql, params);
        return res.status(201).json({ challenge: formatAdminChallenge(result.rows[0]) });
    } catch (err) {
        next(err);
    }
};

/**
 * PUT /api/admin/query-quest/challenges/:id
 * Updates a Query Quest challenge using pure SQL.
 */
exports.updateChallenge = async (req, res, next) => {
    try {
        const challengeId = req.params.id;
        if (!isValidUuid(challengeId)) {
            return res.status(400).json({ error: 'Invalid challenge ID' });
        }

        const fetchRes = await db.query('SELECT * FROM query_quest_challenges WHERE id = $1', [challengeId]);
        const existing = fetchRes.rows[0];

        if (!existing) {
            return res.status(404).json({ error: 'Challenge not found' });
        }

        if (Object.keys(req.body).length === 1 && req.body.isActive !== undefined) {
            const toggleRes = await db.query(
                'UPDATE query_quest_challenges SET is_active = $1 WHERE id = $2 RETURNING *',
                [Boolean(req.body.isActive), challengeId]
            );
            return res.json({ challenge: formatAdminChallenge(toggleRes.rows[0]) });
        }

        const meta = unpackChallengeMeta(existing);
        const mergedInput = {
            ...existing,
            mission_order: meta.missionOrder,
            hints: meta.hints,
            explanation: meta.explanation,
            starter_query: meta.starterQuery,
            ...req.body,
        };

        const { error: valErr, record } = validateChallengePayload(mergedInput);
        if (valErr) {
            return res.status(400).json({ error: valErr });
        }

        const sql = `
            UPDATE query_quest_challenges
            SET title = $1, description = $2, difficulty = $3, topic = $4, scenario = $5,
                schema_definition = $6, seed_data = $7, expected_result = $8, challenge_date = $9,
                points = $10, is_active = $11
            WHERE id = $12
            RETURNING *
        `;

        const params = [
            record.title,
            record.description,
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
        ];

        const updateRes = await db.query(sql, params);
        return res.json({ challenge: formatAdminChallenge(updateRes.rows[0]) });
    } catch (err) {
        next(err);
    }
};

/**
 * DELETE /api/admin/query-quest/challenges/:id
 * Deactivates (?mode=deactivate) or deletes a challenge using pure SQL.
 */
exports.deleteChallenge = async (req, res, next) => {
    try {
        const challengeId = req.params.id;
        if (!isValidUuid(challengeId)) {
            return res.status(400).json({ error: 'Invalid challenge ID' });
        }

        if (req.query.mode === 'deactivate') {
            const deactRes = await db.query(
                'UPDATE query_quest_challenges SET is_active = false WHERE id = $1 RETURNING *',
                [challengeId]
            );

            if (deactRes.rows.length === 0) {
                return res.status(404).json({ error: 'Challenge not found' });
            }
            return res.json({ success: true, deactivated: true, challenge: formatAdminChallenge(deactRes.rows[0]) });
        }

        const delRes = await db.query('DELETE FROM query_quest_challenges WHERE id = $1', [challengeId]);
        if (delRes.rowCount === 0) {
            return res.status(404).json({ error: 'Challenge not found' });
        }

        return res.json({ success: true, deleted: true });
    } catch (err) {
        next(err);
    }
};
