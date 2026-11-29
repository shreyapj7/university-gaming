
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UI_TO_DB_DIFFICULTY = {
    ROOKIE: 'easy',
    EASY: 'easy',
    EXPLORER: 'medium',
    MEDIUM: 'medium',
    MASTER: 'hard',
    HARD: 'hard',
};

const DB_TO_UI_DIFFICULTY = {
    easy: 'ROOKIE',
    medium: 'EXPLORER',
    hard: 'MASTER',
};

function parseJson(value, fallback = {}) {
    if (!value) return fallback;
    if (typeof value === 'object') return value;

    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
}

function isValidUuid(value) {
    return typeof value === 'string' && UUID_RE.test(value.trim());
}

function getISTDate() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date());
}

function toDbDifficulty(value) {
    const key = String(value || '').trim().toUpperCase();
    return UI_TO_DB_DIFFICULTY[key] || null;
}

function toUiDifficulty(value) {
    const raw = String(value || '').trim();
    const lower = raw.toLowerCase();
    return DB_TO_UI_DIFFICULTY[lower] || raw.toUpperCase() || 'ROOKIE';
}

function unpackChallengeMeta(challenge) {
    const expectedResult = parseJson(
        challenge?.expected_output ?? challenge?.expected_result
    );

    const schemaDefinition = parseJson(challenge?.schema_definition);
    const meta = expectedResult?._meta || {};

    return {
        description: meta.description || challenge?.description || '',

        missionOrder: Number(meta.missionOrder || 1),

        hints: Array.isArray(meta.hints) ? meta.hints : [],

        explanation:
            meta.explanation && typeof meta.explanation === 'object'
                ? meta.explanation
                : {},

        starterQuery:
            meta.starterQuery ||
            `SELECT *\nFROM ${schemaDefinition?.tables?.[0]?.name || 'table_name'};`,

        expectedResult: {
            columns: expectedResult?.columns || [],
            rows: expectedResult?.rows || [],
            orderMatters: Boolean(expectedResult?.orderMatters),
            optimalRules: expectedResult?.optimalRules || {},
        },
    };
}

function packExpectedResult({
    expectedResult,
    missionOrder,
    hints,
    explanation,
    starterQuery,
    description,
}) {
    return {
        columns: expectedResult?.columns || [],
        rows: expectedResult?.rows || [],
        orderMatters: Boolean(expectedResult?.orderMatters),
        optimalRules: expectedResult?.optimalRules || {},

        _meta: {
            description: String(description || ''),
            missionOrder: Number(missionOrder || 1),
            hints: Array.isArray(hints) ? hints : [],

            explanation:
                explanation && typeof explanation === 'object'
                    ? explanation
                    : {},

            starterQuery: String(
                starterQuery || 'SELECT *\nFROM table_name;'
            ),
        },
    };
}

function formatAdminChallenge(row) {
    if (!row) return null;

    const expectedResult = parseJson(
        row.expected_output ?? row.expected_result
    );

    const meta = unpackChallengeMeta({
        ...row,
        expected_output: expectedResult,
    });

    return {
        ...row,

        description: meta.description,

        schema_definition: parseJson(row.schema_definition),
        seed_data: parseJson(row.seed_data),

        difficulty: toUiDifficulty(row.difficulty),

        mission_order: meta.missionOrder,
        hints: meta.hints,
        explanation: meta.explanation,
        starter_query: meta.starterQuery,

        expected_result: meta.expectedResult,
    };
}

function formatChallengeForApi(challenge) {
    if (!challenge) return null;

    const meta = unpackChallengeMeta(challenge);

    return {
        id: challenge.id,
        title: challenge.title,
        description: meta.description,
        difficulty: toUiDifficulty(challenge.difficulty),
        topic: challenge.topic,
        scenario: challenge.scenario,
        schemaDefinition: parseJson(challenge.schema_definition),
        challengeDate: challenge.challenge_date,
        points: challenge.points,
        missionOrder: meta.missionOrder,
        starterQuery: meta.starterQuery,
    };
}

module.exports = {
    isValidUuid,
    getISTDate,
    toDbDifficulty,
    toUiDifficulty,
    unpackChallengeMeta,
    packExpectedResult,
    formatAdminChallenge,
    formatChallengeForApi,
};
