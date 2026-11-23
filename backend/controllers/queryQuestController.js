const db = require('../config/db');
const DEFAULT_MISSIONS = require('../utils/queryQuestDefaults');
const { validateStudentQuery, ValidationError } = require('../services/sqlValidationService');
const { executeSandboxedQuery } = require('../services/sqlExecutionService');
const { evaluateQueryResult } = require('../services/queryEvaluationService');
const { scoreQuerySolution } = require('../services/queryScoringService');
const {
    isValidUuid,
    getISTDate,
    toDbDifficulty,
    toUiDifficulty,
    unpackChallengeMeta,
    packExpectedResult,
    formatChallengeForApi,
} = require('../utils/queryQuestMeta');

const MAX_DAILY_MISSIONS = 6;
const DEFAULT_MAX_POINTS = 60;

/**
 * Ensures today's IST challenges exist in daily_questions.
 */
async function ensureTodayChallenges(today) {
    const res = await db.query(
        "SELECT id, questions FROM daily_questions WHERE game_name = 'queryquest' AND game_date = $1",
        [today]
    );

    if (res.rows.length > 0 && res.rows[0].questions?.challenges?.length > 0) {
        return {
            dailyQuestionId: res.rows[0].id,
            challenges: res.rows[0].questions.challenges
        };
    }

    // Insert default daily challenges into daily_questions
    const challenges = DEFAULT_MISSIONS.map((m, idx) => {
        const expectedResult = packExpectedResult({
            expectedResult: m.expected_result,
            missionOrder: m.mission_order || (idx + 1),
            hints: m.hints || [],
            explanation: m.explanation || '',
            starterQuery: m.starter_query || 'SELECT * FROM table_name;',
        });

        return {
            id: m.id || `33333333-3333-3333-3333-${String(idx + 1).padStart(12, '0')}`,
            mission_order: m.mission_order || (idx + 1),
            title: m.title,
            description: m.description,
            difficulty: toDbDifficulty(m.difficulty) || 'ROOKIE',
            topic: m.topic,
            scenario: m.scenario,
            schema_definition: m.schema_definition,
            seed_data: m.seed_data,
            expected_result: expectedResult,
            points: m.points || 10,
            is_active: true
        };
    });

    const insertRes = await db.query(
        `INSERT INTO daily_questions (game_name, game_date, questions)
         VALUES ('queryquest', $1, $2)
         ON CONFLICT (game_name, game_date) DO UPDATE SET questions = EXCLUDED.questions
         RETURNING id, questions`,
        [today, JSON.stringify({ challenges })]
    );

    return {
        dailyQuestionId: insertRes.rows[0].id,
        challenges: insertRes.rows[0].questions.challenges
    };
}

function buildSampleData(seedData) {
    const tables = seedData?.tables || {};
    const samples = {};
    for (const [tableName, rows] of Object.entries(tables)) {
        samples[tableName] = Array.isArray(rows) ? rows.slice(0, 3) : [];
    }
    return samples;
}

/**
 * GET /api/query-quest/today
 */
exports.getTodayChallenges = async (req, res, next) => {
    try {
        const today = getISTDate();
        const usn = req.user.usn;

        const { dailyQuestionId, challenges } = await ensureTodayChallenges(today);

        const scoreRes = await db.query(
            "SELECT * FROM game_scores WHERE usn = $1 AND game_name = 'queryquest' AND game_date = $2",
            [usn, today]
        );
        const userProgress = scoreRes.rows[0] || null;
        const progressDetails = userProgress?.details || {};
        const completedMissions = new Set(progressDetails.completedMissions || []);
        const hintsByChallenge = progressDetails.hintsByChallenge || {};
        const attemptsByChallenge = progressDetails.attemptsByChallenge || {};
        const missionPoints = progressDetails.missionPoints || {};

        const formattedChallenges = challenges.map((c) => {
            const meta = unpackChallengeMeta(c);
            const cId = String(c.id);
            const isCompleted = completedMissions.has(cId);
            const hintsUsed = hintsByChallenge[cId] || 0;
            const revealedHints = meta.hints.slice(0, hintsUsed);

            return {
                id: cId,
                missionOrder: meta.missionOrder,
                title: c.title,
                difficulty: toUiDifficulty(c.difficulty),
                topic: c.topic,
                scenario: c.scenario,
                description: c.description,
                schemaDefinition: c.schema_definition,
                sampleData: buildSampleData(c.seed_data),
                starterQuery: meta.starterQuery,
                challengeDate: today,
                maxPoints: c.points || 10,
                totalHints: meta.hints.length,
                hintsUsed,
                revealedHints,
                completed: isCompleted,
                isOptimal: Boolean(progressDetails.isOptimal?.[cId]),
                pointsAwarded: isCompleted ? (missionPoints[cId] || c.points || 10) : 0,
                attemptsCount: attemptsByChallenge[cId] || 0,
            };
        });

        const completedCount = completedMissions.size;
        const todayPoints = userProgress?.score || 0;

        return res.json({
            date: today,
            challenges: formattedChallenges,
            progress: {
                completedCount,
                totalMissions: challenges.length,
                todayPoints,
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
        const { challenges } = await ensureTodayChallenges(today);
        const challenge = challenges.find((c) => String(c.id) === String(id));

        if (!challenge) {
            return res.status(404).json({ error: 'Challenge not found' });
        }

        const scoreRes = await db.query(
            "SELECT * FROM game_scores WHERE usn = $1 AND game_name = 'queryquest' AND game_date = $2",
            [req.user.usn, today]
        );
        const progressDetails = scoreRes.rows[0]?.details || {};
        const meta = unpackChallengeMeta(challenge);
        const hintsUsed = progressDetails.hintsByChallenge?.[id] || 0;

        return res.json({
            ...formatChallengeForApi(challenge),
            sampleData: buildSampleData(challenge.seed_data),
            hintsUsed,
            revealedHints: meta.hints.slice(0, hintsUsed),
            completed: Boolean(progressDetails.completedMissions?.includes(id)),
            pointsAwarded: progressDetails.missionPoints?.[id] || 0,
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
            return res.status(400).json({ error: 'challengeId and query are required' });
        }

        const { dailyQuestionId, challenges } = await ensureTodayChallenges(today);
        const challenge = challenges.find((c) => String(c.id) === String(challengeId));

        if (!challenge) {
            return res.status(404).json({ error: 'Challenge not found' });
        }

        let validated;
        try {
            validated = validateStudentQuery(rawSql);
        } catch (valErr) {
            if (valErr instanceof ValidationError) {
                return res.status(400).json({
                    success: false,
                    columns: [],
                    rows: [],
                    rowCount: 0,
                    durationMs: 0,
                    error: valErr.message,
                    errorCategory: valErr.category,
                    isCorrect: false,
                    pointsAwarded: 0,
                });
            }
            throw valErr;
        }

        const execResult = await executeSandboxedQuery(validated.cleanSql, challengeId, challenge);

        if (!execResult.success) {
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

        // Load current score record
        const scoreRes = await db.query(
            "SELECT * FROM game_scores WHERE usn = $1 AND game_name = 'queryquest' AND game_date = $2",
            [usn, today]
        );
        const progressRecord = scoreRes.rows[0];
        const progressDetails = progressRecord?.details || {
            completedMissions: [],
            hintsByChallenge: {},
            attemptsByChallenge: {},
            missionPoints: {},
            isOptimal: {},
        };

        const attemptsByChallenge = progressDetails.attemptsByChallenge || {};
        attemptsByChallenge[challengeId] = (attemptsByChallenge[challengeId] || 0) + 1;
        progressDetails.attemptsByChallenge = attemptsByChallenge;

        let pointsAwarded = 0;
        const isAlreadyCompleted = (progressDetails.completedMissions || []).includes(challengeId);

        if (evaluation.isCorrect && !isAlreadyCompleted) {
            const hintsUsed = progressDetails.hintsByChallenge?.[challengeId] || 0;
            const penalty = hintsUsed * 2;
            pointsAwarded = Math.max(1, (challenge.points || 10) - penalty);

            progressDetails.completedMissions = progressDetails.completedMissions || [];
            progressDetails.completedMissions.push(challengeId);
            progressDetails.missionPoints = progressDetails.missionPoints || {};
            progressDetails.missionPoints[challengeId] = pointsAwarded;
            progressDetails.completed = true;

            const totalScore = Object.values(progressDetails.missionPoints).reduce((a, b) => a + b, 0);

            await db.query(
                `INSERT INTO game_scores (usn, game_name, game_date, score, daily_question_id, completed_at, details)
                 VALUES ($1, 'queryquest', $2, $3, $4, CURRENT_TIMESTAMP, $5)
                 ON CONFLICT (usn, game_name, game_date)
                 DO UPDATE SET score = EXCLUDED.score, daily_question_id = EXCLUDED.daily_question_id, completed_at = EXCLUDED.completed_at, details = EXCLUDED.details`,
                [usn, today, totalScore, dailyQuestionId, JSON.stringify(progressDetails)]
            );
        } else {
            const currentScore = progressRecord?.score || 0;
            await db.query(
                `INSERT INTO game_scores (usn, game_name, game_date, score, daily_question_id, details)
                 VALUES ($1, 'queryquest', $2, $3, $4, $5)
                 ON CONFLICT (usn, game_name, game_date)
                 DO UPDATE SET details = EXCLUDED.details`,
                [usn, today, currentScore, dailyQuestionId, JSON.stringify(progressDetails)]
            );
        }

        return res.json({
            ...execResult,
            isCorrect: evaluation.isCorrect,
            pointsAwarded: isAlreadyCompleted ? progressDetails.missionPoints?.[challengeId] || 0 : pointsAwarded,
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

        const { dailyQuestionId, challenges } = await ensureTodayChallenges(today);
        const challenge = challenges.find((c) => String(c.id) === String(challengeId));

        if (!challenge) {
            return res.status(404).json({ error: 'Challenge not found' });
        }

        const meta = unpackChallengeMeta(challenge);
        const scoreRes = await db.query(
            "SELECT * FROM game_scores WHERE usn = $1 AND game_name = 'queryquest' AND game_date = $2",
            [usn, today]
        );

        const details = scoreRes.rows[0]?.details || { hintsByChallenge: {} };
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

        await db.query(
            `INSERT INTO game_scores (usn, game_name, game_date, score, daily_question_id, details)
             VALUES ($1, 'queryquest', $2, 0, $3, $4)
             ON CONFLICT (usn, game_name, game_date)
             DO UPDATE SET details = EXCLUDED.details`,
            [usn, today, dailyQuestionId, JSON.stringify(details)]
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
        const usn = req.user.usn;

        const scoreRes = await db.query(
            "SELECT * FROM game_scores WHERE usn = $1 AND game_name = 'queryquest' AND game_date = $2",
            [usn, today]
        );

        const row = scoreRes.rows[0];
        const details = row?.details || {};

        return res.json({
            score: row?.score || 0,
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
                d.department_name AS department,
                COALESCE(SUM(gs.score), 0)::INT AS score,
                DENSE_RANK() OVER (ORDER BY COALESCE(SUM(gs.score), 0) DESC)::INT AS rank
            FROM users u
            JOIN departments d ON u.department_code = d.department_code
            JOIN game_scores gs ON u.usn = gs.usn AND gs.game_name = 'queryquest'
            WHERE u.role <> 'admin'
            GROUP BY u.usn, d.department_name
            HAVING COALESCE(SUM(gs.score), 0) > 0
            ORDER BY score DESC
            LIMIT 20;
        `;
        const result = await db.query(sql);
        return res.json(result.rows);
    } catch (err) {
        next(err);
    }
};
