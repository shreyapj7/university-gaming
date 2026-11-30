
const db = require('../config/db');
const DEFAULT_MISSIONS = require('../utils/queryQuestDefaults');
const { validateStudentQuery, ValidationError } = require('../services/sqlValidationService');
const { executeSandboxedQuery } = require('../services/sqlExecutionService');
const { evaluateQueryResult } = require('../services/queryEvaluationService');
const { scoreQuerySolution } = require('../services/queryScoringService');
const {
    getISTDate,
    toDbDifficulty,
    toUiDifficulty,
    unpackChallengeMeta,
    packExpectedResult,
    formatChallengeForApi,
} = require('../utils/queryQuestMeta');

const MAX_DAILY_MISSIONS = 6;
const DEFAULT_MAX_POINTS = 60;

function parseJson(value, fallback = {}) {
    if (!value) return fallback;
    if (typeof value === 'object') return value;

    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
}

function buildSampleData(seedData) {
    const tables = parseJson(seedData)?.tables || {};
    const samples = {};

    for (const [tableName, rows] of Object.entries(tables)) {
        samples[tableName] = Array.isArray(rows) ? rows.slice(0, 3) : [];
    }

    return samples;
}

function getDefaultChallenges() {
    return DEFAULT_MISSIONS.slice(0, MAX_DAILY_MISSIONS).map((mission, index) => {
        const expectedResult = packExpectedResult({
            expectedResult: mission.expected_result,
            missionOrder: mission.mission_order || index + 1,
            hints: mission.hints || [],
            explanation: mission.explanation || '',
            starterQuery: mission.starter_query || 'SELECT * FROM table_name;',
        });

        return {
            id: mission.id || `33333333-3333-3333-3333-${String(index + 1).padStart(12, '0')}`,
            mission_order: mission.mission_order || index + 1,
            title: mission.title,
            description: mission.description,
            difficulty: toDbDifficulty(mission.difficulty) || 'ROOKIE',
            topic: mission.topic,
            scenario: mission.scenario,
            schema_definition: mission.schema_definition,
            seed_data: mission.seed_data,
            expected_result: expectedResult,
            points: mission.points || 10,
            is_active: true,
        };
    });
}

/**
 * Ensures today's IST Query Quest challenges exist in daily_games.
 */

async function ensureTodayChallenges(today, usn) {
    // 1. Prefer active challenges created by the admin
    const adminResult = await db.query(
        `SELECT *
         FROM query_quest_challenges
         WHERE challenge_date = ? AND is_active = 1
         ORDER BY id ASC`,
        [today]
    );

    if (adminResult.rows.length > 0) {
        const challenges = adminResult.rows.map((row) => ({
            ...row,
            expected_result: parseJson(row.expected_output),
            schema_definition: parseJson(row.schema_definition),
            seed_data: parseJson(row.seed_data),
            hints: parseJson(row.hints, []),
            explanation: parseJson(row.explanation, {}),
        }));

        return {
            dailyGameId: null,
            challenges,
        };
    }

    // 2. Fall back to existing daily_games challenges
    const existing = await db.query(
        `SELECT id, content
         FROM daily_games
         WHERE game_type = ? AND game_date = ?`,
        ['queryquest', today]
    );

    if (existing.rows.length > 0) {
        const content = parseJson(existing.rows[0].content);

        if (content.challenges?.length > 0) {
            return {
                dailyGameId: existing.rows[0].id,
                challenges: content.challenges,
            };
        }
    }

    // 3. Generate default challenges if neither source has data
    const challenges = getDefaultChallenges();

    await db.query(
        `INSERT INTO daily_games (game_date, game_type, content, created_by)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE content = VALUES(content)`,
        [today, 'queryquest', JSON.stringify({ challenges }), usn]
    );

    const saved = await db.query(
        `SELECT id, content
         FROM daily_games
         WHERE game_type = ? AND game_date = ?`,
        ['queryquest', today]
    );

    const content = parseJson(saved.rows[0]?.content);

    return {
        dailyGameId: saved.rows[0]?.id,
        challenges: content.challenges || challenges,
    };
}


async function getProgressRecord(usn, today) {
    const result = await db.query(
        `SELECT *
         FROM game_sessions
         WHERE usn = ? AND game_type = ? AND game_date = ?`,
        [usn, 'queryquest', today]
    );

    const record = result.rows[0] || null;

    if (record) {
        record.details = parseJson(record.details);
    }

    return record;
}

async function saveProgress(usn, today, score, details, completed = false) {
    await db.query(
        `INSERT INTO game_sessions
            (usn, game_date, game_type, score, completed, details, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            score = VALUES(score),
            completed = VALUES(completed),
            details = VALUES(details),
            completed_at = VALUES(completed_at)`,
        [
            usn,
            today,
            'queryquest',
            score,
            completed,
            JSON.stringify(details),
            completed ? new Date() : null,
        ]
    );
}

async function saveQueryHistory({
    usn,
    challengeId,
    sql,
    isCorrect = false,
    isOptimal = false,
    durationMs = 0,
    errorCategory = null,
    pointsEarned = 0,
    hintsUsed = 0,
    attemptsCount = 1,
    completed = false,
}) {
    const numericId = Number(challengeId);
    const adminChallengeId =
        Number.isInteger(numericId) && numericId > 0
            ? numericId
            : null;

    await db.query(
        `INSERT INTO query_quest_attempts
            (usn, challenge_id, challenge_ref, submitted_query,
             is_correct, is_optimal, execution_time, attempts_count,
             hints_used, points_earned, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            usn, adminChallengeId, String(challengeId), sql,
            isCorrect, isOptimal, durationMs, attemptsCount,
            hintsUsed, pointsEarned, completed ? new Date() : null
        ]
    );

    await db.query(
        `INSERT INTO query_quest_execution_logs
            (usn, challenge_id, challenge_ref, submitted_query,
             execution_status, execution_duration, error_category)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            usn, adminChallengeId, String(challengeId), sql,
            errorCategory ? 'failed' : 'success',
            durationMs,
            errorCategory
        ]
    );
}

/**
 * GET /api/query-quest/today
 */
exports.getTodayChallenges = async (req, res, next) => {
    try {
        const today = getISTDate();
        const usn = req.user.usn;

        const { challenges } = await ensureTodayChallenges(today, usn);
        const userProgress = await getProgressRecord(usn, today);

        const progressDetails = userProgress?.details || {};
        const completedMissions = new Set(progressDetails.completedMissions || []);
        const hintsByChallenge = progressDetails.hintsByChallenge || {};
        const attemptsByChallenge = progressDetails.attemptsByChallenge || {};
        const missionPoints = progressDetails.missionPoints || {};

        const formattedChallenges = challenges.map((challenge) => {
            const meta = unpackChallengeMeta(challenge);
            const challengeId = String(challenge.id);
            const isCompleted = completedMissions.has(challengeId);
            const hintsUsed = hintsByChallenge[challengeId] || 0;

            return {
                id: challengeId,
                missionOrder: meta.missionOrder,
                title: challenge.title,
                difficulty: toUiDifficulty(challenge.difficulty),
                topic: challenge.topic,
                scenario: challenge.scenario,
                description: challenge.description,
                schemaDefinition: parseJson(challenge.schema_definition),
                sampleData: buildSampleData(challenge.seed_data),
                starterQuery: meta.starterQuery,
                challengeDate: today,
                maxPoints: challenge.points || 10,
                totalHints: meta.hints.length,
                hintsUsed,
                revealedHints: meta.hints.slice(0, hintsUsed),
                completed: isCompleted,
                isOptimal: Boolean(progressDetails.isOptimal?.[challengeId]),
                pointsAwarded: isCompleted
                    ? (missionPoints[challengeId] || challenge.points || 10)
                    : 0,
                attemptsCount: attemptsByChallenge[challengeId] || 0,
            };
        });

        return res.json({
            date: today,
            challenges: formattedChallenges,
            progress: {
                completedCount: completedMissions.size,
                totalMissions: challenges.length,
                todayPoints: userProgress?.score || 0,
                maxPoints: DEFAULT_MAX_POINTS,
            },
        });
    } catch (err) {
        next(err);
    }
};

/**
 * GET /api/query-quest/challenges/:id
 */
exports.getChallengeById = async (req, res, next) => {
    try {
        const { id } = req.params;
        const today = getISTDate();
        const { challenges } = await ensureTodayChallenges(today, req.user.usn);

        const challenge = challenges.find(
            (item) => String(item.id) === String(id)
        );

        if (!challenge) {
            return res.status(404).json({ error: 'Challenge not found' });
        }

        const progressRecord = await getProgressRecord(req.user.usn, today);
        const details = progressRecord?.details || {};
        const meta = unpackChallengeMeta(challenge);
        const hintsUsed = details.hintsByChallenge?.[id] || 0;

        return res.json({
            ...formatChallengeForApi(challenge),
            sampleData: buildSampleData(challenge.seed_data),
            hintsUsed,
            revealedHints: meta.hints.slice(0, hintsUsed),
            completed: Boolean(details.completedMissions?.includes(id)),
            pointsAwarded: details.missionPoints?.[id] || 0,
        });
    } catch (err) {
        next(err);
    }
};

/**
 * POST /api/query-quest/execute
 */
exports.executeQuery = async (req, res, next) => {
    try {
        const { challengeId, query: rawSql } = req.body;
        const usn = req.user.usn;
        const today = getISTDate();

        if (!challengeId || !rawSql) {
            return res.status(400).json({
                error: 'challengeId and query are required',
            });
        }

        const { challenges } = await ensureTodayChallenges(today, usn);
        const challenge = challenges.find(
            (item) => String(item.id) === String(challengeId)
        );

        if (!challenge) {
            return res.status(404).json({ error: 'Challenge not found' });
        }

        let validated;

        try {
            validated = validateStudentQuery(rawSql);
        } catch (validationError) {
            if (validationError instanceof ValidationError) {
                return res.status(400).json({
                    success: false,
                    columns: [],
                    rows: [],
                    rowCount: 0,
                    durationMs: 0,
                    error: validationError.message,
                    errorCategory: validationError.category,
                    isCorrect: false,
                    pointsAwarded: 0,
                });
            }

            throw validationError;
        }

        const execResult = await executeSandboxedQuery(
            validated.cleanSql,
            challengeId,
            challenge
        );

        if (!execResult.success) {
            await saveQueryHistory({
    usn,
    challengeId,
    sql: rawSql,
    durationMs: execResult.durationMs || 0,
    errorCategory: execResult.errorCategory || 'EXECUTION_ERROR',
});
            return res.json({
                success: false,
                columns: [],
                rows: [],
                rowCount: 0,
                truncated: false,
                durationMs: execResult.durationMs,
                error: execResult.error,
                errorCategory: execResult.errorCategory,
                isCorrect: false,
                pointsAwarded: 0,
            });
        }

        const meta = unpackChallengeMeta(challenge);
        const targetExpected = meta.expectedResult || challenge.expected_result;
        const evaluation = evaluateQueryResult(execResult, targetExpected);
        const scoring = scoreQuerySolution(
    evaluation.isCorrect,
    validated.features,
    targetExpected
);

        const progressRecord = await getProgressRecord(usn, today);
        const progressDetails = progressRecord?.details || {
            completedMissions: [],
            hintsByChallenge: {},
            attemptsByChallenge: {},
            missionPoints: {},
            isOptimal: {},
        };

        const attemptsByChallenge = progressDetails.attemptsByChallenge || {};
        attemptsByChallenge[challengeId] =
            (attemptsByChallenge[challengeId] || 0) + 1;

        progressDetails.attemptsByChallenge = attemptsByChallenge;

        let pointsAwarded = 0;

        const isAlreadyCompleted =
            (progressDetails.completedMissions || []).includes(challengeId);
            
        if (evaluation.isCorrect && scoring.isOptimal) {
    progressDetails.isOptimal = progressDetails.isOptimal || {};
    progressDetails.isOptimal[challengeId] = true;
}

        if (evaluation.isCorrect && !isAlreadyCompleted) {
            const hintsUsed =
                progressDetails.hintsByChallenge?.[challengeId] || 0;

            pointsAwarded = Math.max(
                1,
                (challenge.points || 10) - hintsUsed * 2
            );

            progressDetails.completedMissions =
                progressDetails.completedMissions || [];

            progressDetails.completedMissions.push(challengeId);

            progressDetails.missionPoints =
                progressDetails.missionPoints || {};

            progressDetails.missionPoints[challengeId] = pointsAwarded;
            progressDetails.completed =
    progressDetails.completedMissions.length >= challenges.length;
        }

        const totalScore = Object.values(
            progressDetails.missionPoints || {}
        ).reduce((sum, points) => sum + Number(points || 0), 0);

        await saveProgress(
            usn,
            today,
            totalScore,
            progressDetails,
            progressDetails.completedMissions?.length >= challenges.length
        );
        await saveQueryHistory({
    usn,
    challengeId,
    sql: rawSql,
    isCorrect: evaluation.isCorrect,
    isOptimal: scoring.isOptimal,
    durationMs: execResult.durationMs || 0,
    pointsEarned: pointsAwarded,
    hintsUsed: progressDetails.hintsByChallenge?.[challengeId] || 0,
    attemptsCount: attemptsByChallenge[challengeId],
    completed: evaluation.isCorrect || isAlreadyCompleted,
});

        return res.json({
            ...execResult,
            isCorrect: evaluation.isCorrect,
            pointsAwarded: isAlreadyCompleted
                ? progressDetails.missionPoints?.[challengeId] || 0
                : pointsAwarded,
            completed: isAlreadyCompleted || evaluation.isCorrect,
            explanation: evaluation.isCorrect ? meta.explanation : null,
        });
    } catch (err) {
        next(err);
    }
};

/**
 * POST /api/query-quest/hint
 */
exports.requestHint = async (req, res, next) => {
    try {
        const { challengeId } = req.body;
        const usn = req.user.usn;
        const today = getISTDate();

        const { challenges } = await ensureTodayChallenges(today, usn);

        const challenge = challenges.find(
            (item) => String(item.id) === String(challengeId)
        );

        if (!challenge) {
            return res.status(404).json({ error: 'Challenge not found' });
        }

        const meta = unpackChallengeMeta(challenge);
        const progressRecord = await getProgressRecord(usn, today);

        const details = progressRecord?.details || {
            hintsByChallenge: {},
            completedMissions: [],
            attemptsByChallenge: {},
            missionPoints: {},
            isOptimal: {},
        };

        const hintsByChallenge = details.hintsByChallenge || {};
        const currentHints = hintsByChallenge[challengeId] || 0;

        if (currentHints >= meta.hints.length) {
            return res.json({
                hint: null,
                hintsUsed: currentHints,
                totalHints: meta.hints.length,
                message: 'All available hints revealed',
            });
        }

        const newHints = currentHints + 1;
        hintsByChallenge[challengeId] = newHints;
        details.hintsByChallenge = hintsByChallenge;

        await saveProgress(
            usn,
            today,
            progressRecord?.score || 0,
            details,
            progressRecord?.completed || false
        );

        return res.json({
            hint: meta.hints[newHints - 1],
            hintsUsed: newHints,
            totalHints: meta.hints.length,
            revealedHints: meta.hints.slice(0, newHints),
        });
    } catch (err) {
        next(err);
    }
};

/**
 * GET /api/query-quest/progress
 */
exports.getProgress = async (req, res, next) => {
    try {
        const today = getISTDate();
        const record = await getProgressRecord(req.user.usn, today);
        const details = record?.details || {};

        return res.json({
            score: record?.score || 0,
            completedMissions: details.completedMissions || [],
            hintsByChallenge: details.hintsByChallenge || {},
            attemptsByChallenge: details.attemptsByChallenge || {},
        });
    } catch (err) {
        next(err);
    }
};

/**
 * GET /api/query-quest/leaderboard
 */
exports.getLeaderboard = async (req, res, next) => {
    try {
        const sql = `
            SELECT
                u.usn,
                COALESCE(points.totalPoints, 0) AS totalPoints,
                COALESCE(missions.missionsCompleted, 0) AS missionsCompleted,
                COALESCE(optimal.optimalSolves, 0) AS optimalSolves,
                COALESCE(execution.avgExecutionMs, 0) AS avgExecutionMs
            FROM users u

            LEFT JOIN (
                SELECT usn, SUM(score) AS totalPoints
                FROM game_sessions
                WHERE game_type = 'queryquest'
                GROUP BY usn
            ) points ON points.usn = u.usn

            LEFT JOIN (
                SELECT usn, COUNT(DISTINCT challenge_ref) AS missionsCompleted
                FROM query_quest_attempts
                WHERE is_correct = 1
                GROUP BY usn
            ) missions ON missions.usn = u.usn

            LEFT JOIN (
                SELECT usn, COUNT(DISTINCT challenge_ref) AS optimalSolves
                FROM query_quest_attempts
                WHERE is_correct = 1 AND is_optimal = 1
                GROUP BY usn
            ) optimal ON optimal.usn = u.usn

            LEFT JOIN (
                SELECT usn, ROUND(AVG(execution_duration), 2) AS avgExecutionMs
                FROM query_quest_execution_logs
                WHERE execution_status = 'success'
                GROUP BY usn
            ) execution ON execution.usn = u.usn

            WHERE u.role <> 'admin'
              AND COALESCE(points.totalPoints, 0) > 0

            ORDER BY totalPoints DESC
            LIMIT 20
        `;

        const result = await db.query(sql);
        return res.json(result.rows);
    } catch (err) {
        next(err);
    }
};