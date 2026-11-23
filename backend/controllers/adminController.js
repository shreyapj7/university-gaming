const db = require('../config/db');
const {
    DAILY_QUESTION_KEYS,
    normalizeGameKey,
    getDefaultContentForKey,
    unwrapWordContent,
    unwrapQuizQuestions,
} = require('../utils/gameKeys');

function getTodayDate() {
    return new Date().toISOString().split('T')[0];
}

function formatAdminContent(gameKey, storedQuestions) {
    if (!storedQuestions) return null;
    if (gameKey === 'wordle' || gameKey === 'unscramble') {
        return { word: unwrapWordContent(storedQuestions, null) };
    }
    return { questions: unwrapQuizQuestions(storedQuestions, null) };
}

/**
 * POST /api/admin/games/:gameType
 * Saves daily_questions with pure SQL upsert.
 */
exports.setDailyGame = async (req, res, next) => {
    try {
        const gameKey = normalizeGameKey(req.params.gameType);
        if (!gameKey || !DAILY_QUESTION_KEYS.has(gameKey)) {
            return res.status(400).json({ error: 'Invalid game type' });
        }

        const targetDate = req.body.date || getTodayDate();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
            return res.status(400).json({ error: 'Date must be YYYY-MM-DD' });
        }

        let questionsPayload;

        if (gameKey === 'wordle') {
            const word = (req.body.word || '').trim().toUpperCase();
            if (!/^[A-Z]{5}$/.test(word)) {
                return res.status(400).json({ error: 'Wordle word must be exactly 5 letters' });
            }
            questionsPayload = { word };
        } else if (gameKey === 'unscramble') {
            const word = (req.body.word || '').trim().toUpperCase();
            if (word.length < 2) {
                return res.status(400).json({ error: 'Unscramble word must be at least 2 letters' });
            }
            questionsPayload = { word };
        } else {
            const { questions } = req.body;
            if (!Array.isArray(questions) || questions.length !== 5) {
                return res.status(400).json({ error: 'Exactly 5 questions are required' });
            }
            questionsPayload = questions.map((item) => ({
                q: item.q.trim(),
                options: item.options.map((o) => o.trim()),
                answer: item.answer.trim(),
                ...(item.code !== undefined && item.code !== '' ? { code: String(item.code) } : {}),
            }));
        }

        const sql = `
            INSERT INTO daily_questions (game_name, game_date, questions, created_by)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (game_name, game_date)
            DO UPDATE SET questions = EXCLUDED.questions;
        `;

        await db.query(sql, [gameKey, targetDate, JSON.stringify(questionsPayload), req.user?.usn || 'ADMIN']);

        return res.json({
            success: true,
            gameKey,
            date: targetDate,
            message: `${gameKey} saved for ${targetDate}`,
        });
    } catch (err) {
        next(err);
    }
};

/**
 * GET /api/admin/games/:gameType
 */
exports.getDailyGame = async (req, res, next) => {
    try {
        const gameKey = normalizeGameKey(req.params.gameType);
        if (!gameKey || !DAILY_QUESTION_KEYS.has(gameKey)) {
            return res.status(400).json({ error: 'Invalid game type' });
        }

        const targetDate = req.query.date || getTodayDate();
        const sql = 'SELECT questions FROM daily_questions WHERE game_name = $1 AND game_date = $2';
        const result = await db.query(sql, [gameKey, targetDate]);

        const stored = result.rows[0]?.questions || null;
        const fallback = getDefaultContentForKey(gameKey);

        return res.json({
            content: stored ? formatAdminContent(gameKey, stored) : null,
            defaults: formatAdminContent(gameKey, fallback),
            gameKey,
            date: targetDate,
        });
    } catch (err) {
        next(err);
    }
};
