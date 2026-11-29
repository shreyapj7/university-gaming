
const db = require('../config/db');

const {
    DAILY_QUESTION_KEYS,
    normalizeGameKey,
    getDefaultContentForKey,
    unwrapWordContent,
    unwrapQuizQuestions,
} = require('../utils/gameKeys');

function getTodayDate() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date());
}

function formatAdminContent(gameKey, storedContent) {
    if (!storedContent) return null;

    const content = typeof storedContent === 'string'
        ? JSON.parse(storedContent)
        : storedContent;

    if (gameKey === 'wordle' || gameKey === 'unscramble') {
        return { word: unwrapWordContent(content, null) };
    }

    return { questions: unwrapQuizQuestions(content.questions || content, null) };
}

// POST /api/admin/games/:gameType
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

        let content;

        if (gameKey === 'wordle') {
            const word = (req.body.word || '').trim().toUpperCase();

            if (!/^[A-Z]{5}$/.test(word)) {
                return res.status(400).json({
                    error: 'Wordle word must be exactly 5 letters',
                });
            }

            content = { word };
        } else if (gameKey === 'unscramble') {
            const word = (req.body.word || '').trim().toUpperCase();

            if (word.length < 2) {
                return res.status(400).json({
                    error: 'Unscramble word must be at least 2 letters',
                });
            }

            content = { word };
        } else {
            const { questions } = req.body;

            if (!Array.isArray(questions) || questions.length !== 5) {
                return res.status(400).json({
                    error: 'Exactly 5 questions are required',
                });
            }

            content = {
                questions: questions.map((item) => ({
                    q: item.q.trim(),
                    options: item.options.map((o) => o.trim()),
                    answer: item.answer.trim(),
                    ...(item.code !== undefined && item.code !== ''
                        ? { code: String(item.code) }
                        : {}),
                })),
            };
        }

        await db.query(
            `INSERT INTO daily_games
                (game_date, game_type, content, created_by)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                content = VALUES(content),
                created_by = VALUES(created_by)`,
            [
                targetDate,
                gameKey,
                JSON.stringify(content),
                req.user?.usn || 'ADMIN',
            ]
        );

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

// GET /api/admin/games/:gameType
exports.getDailyGame = async (req, res, next) => {
    try {
        const gameKey = normalizeGameKey(req.params.gameType);

        if (!gameKey || !DAILY_QUESTION_KEYS.has(gameKey)) {
            return res.status(400).json({ error: 'Invalid game type' });
        }

        const targetDate = req.query.date || getTodayDate();

        const result = await db.query(
            `SELECT content
             FROM daily_games
             WHERE game_type = ? AND game_date = ?`,
            [gameKey, targetDate]
        );

        const stored = result.rows[0]?.content || null;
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
