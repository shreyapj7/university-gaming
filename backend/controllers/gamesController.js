const db = require('../config/db');
const {
    QUIZ_GAME_KEYS,
    normalizeGameKey,
    isScoreCompleted,
    getDefaultContentForKey,
    unwrapWordContent,
    unwrapQuizQuestions,
} = require('../utils/gameKeys');

function getTodayDate() {
    return new Date().toISOString().split('T')[0];
}

function getISTDate() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date());
}

async function getDailyGameRecord(rawGameType, date = getTodayDate()) {
    const gameKey = normalizeGameKey(rawGameType);
    if (!gameKey) {
        return { id: null, content: getDefaultContentForKey('wordle') };
    }

    const res = await db.query(
        'SELECT id, questions FROM daily_questions WHERE game_name = $1 AND game_date = $2 LIMIT 1',
        [gameKey, date]
    );

    const row = res.rows[0];
    if (!row || !row.questions) {
        return { id: null, content: getDefaultContentForKey(gameKey) };
    }

    return { id: row.id, content: row.questions };
}

function evaluateGuess(guess, targetWord) {
    const result = Array(5).fill('absent');
    const targetLetters = targetWord.split('');
    const guessLetters = guess.split('');

    for (let i = 0; i < 5; i++) {
        if (guessLetters[i] === targetLetters[i]) {
            result[i] = 'correct';
            targetLetters[i] = null;
            guessLetters[i] = null;
        }
    }

    for (let i = 0; i < 5; i++) {
        if (guessLetters[i] && targetLetters.includes(guessLetters[i])) {
            result[i] = 'present';
            targetLetters[targetLetters.indexOf(guessLetters[i])] = null;
        }
    }

    return result;
}

function scrambleWord(word) {
    let scrambled = word;
    let limit = 20;
    while (scrambled === word && limit > 0) {
        scrambled = word
            .split('')
            .sort(() => 0.5 - Math.random())
            .join('');
        limit--;
    }
    return scrambled;
}

/**
 * GET /api/games/today
 * Returns today's points, total points, and played status from game_scores.
 */
exports.getStatus = async (req, res, next) => {
    try {
        const today = getTodayDate();
        const istToday = getISTDate();

        const scoreRes = await db.query(
            'SELECT game_date, game_name, score, details FROM game_scores WHERE usn = $1',
            [req.user.usn]
        );

        let todayPoints = 0;
        let totalPoints = 0;
        const played = {
            wordle: false,
            aptitude: false,
            tech: false,
            unscramble: false,
            fluency: false,
            output: false,
            query_quest: false,
        };

        for (const s of scoreRes.rows) {
            const key = normalizeGameKey(s.game_name);
            if (!key) continue;

            const isCompleted = isScoreCompleted(s);
            if (isCompleted) {
                const pts = Number(s.score) || 0;
                totalPoints += pts;

                // Dates come as Date objects or YYYY-MM-DD strings from pg
                const dateStr = s.game_date instanceof Date ? s.game_date.toISOString().split('T')[0] : String(s.game_date);
                const isToday = key === 'query_quest' ? dateStr === istToday : dateStr === today;

                if (isToday) {
                    todayPoints += pts;
                    if (key === 'query_quest') {
                        played.query_quest = Boolean(s.details?.completed ?? (pts > 0));
                    } else if (Object.prototype.hasOwnProperty.call(played, key)) {
                        played[key] = true;
                    }
                }
            }
        }

        return res.json({ todayPoints, totalPoints, played });
    } catch (err) {
        next(err);
    }
};

/**
 * GET /api/games/wordle
 * Checks daily Wordle status in game_scores.
 */
exports.getWordle = async (req, res, next) => {
    try {
        const today = getTodayDate();
        const scoreRes = await db.query(
            "SELECT score, details FROM game_scores WHERE usn = $1 AND game_date = $2 AND game_name = 'wordle' LIMIT 1",
            [req.user.usn, today]
        );
        const scoreRow = scoreRes.rows[0];

        if (scoreRow && isScoreCompleted(scoreRow)) {
            return res.json({ alreadyPlayed: true });
        }

        if (scoreRow && !isScoreCompleted(scoreRow)) {
            return res.json({
                alreadyPlayed: false,
                inProgress: true,
                guesses: scoreRow.details?.guesses || [],
                results: scoreRow.details?.results || [],
                wordLength: 5,
                maxGuesses: 6,
            });
        }

        return res.json({
            alreadyPlayed: false,
            inProgress: false,
            wordLength: 5,
            maxGuesses: 6,
        });
    } catch (err) {
        next(err);
    }
};

/**
 * POST /api/games/wordle/guess
 * Evaluates Wordle guess server-side and saves state in game_scores.
 */
exports.submitWordleGuess = async (req, res, next) => {
    try {
        const rawGuess = (req.body.guess || '').trim().toUpperCase();
        if (!/^[A-Z]{5}$/.test(rawGuess)) {
            return res.status(400).json({ error: 'Guess must be 5 letters' });
        }

        const today = getTodayDate();
        const scoreRes = await db.query(
            "SELECT id, score, details, daily_question_id FROM game_scores WHERE usn = $1 AND game_date = $2 AND game_name = 'wordle' LIMIT 1",
            [req.user.usn, today]
        );
        const existing = scoreRes.rows[0];

        if (existing && isScoreCompleted(existing)) {
            return res.status(400).json({ error: 'You already played Wordle today!' });
        }

        const { id: dailyQuestionId, content } = await getDailyGameRecord('wordle', today);
        const targetWord = (content.word || 'FLAME').toUpperCase();
        const result = evaluateGuess(rawGuess, targetWord);

        const prevGuesses = existing?.details?.guesses || [];
        const prevResults = existing?.details?.results || [];
        const guesses = [...prevGuesses, rawGuess];
        const results = [...prevResults, result];

        const won = rawGuess === targetWord;
        const gameOver = won || guesses.length >= 6;
        const score = won ? 50 : gameOver ? 5 : 0;

        const details = {
            guesses,
            results,
            won,
            completed: gameOver,
            ...(gameOver ? { word: targetWord } : {}),
        };

        if (existing) {
            await db.query(
                `UPDATE game_scores
                 SET score = $1, details = $2, daily_question_id = COALESCE($3, daily_question_id), completed_at = $4
                 WHERE id = $5`,
                [score, JSON.stringify(details), dailyQuestionId, gameOver ? new Date().toISOString() : null, existing.id]
            );
        } else {
            try {
                await db.query(
                    `INSERT INTO game_scores (usn, game_date, game_name, score, details, daily_question_id)
                     VALUES ($1, $2, 'wordle', $3, $4, $5)`,
                    [req.user.usn, today, score, JSON.stringify(details), dailyQuestionId]
                );
            } catch (insertErr) {
                if (insertErr.code === '23505') {
                    return res.status(400).json({ error: 'You already played Wordle today!' });
                }
                throw insertErr;
            }
        }

        return res.json({
            result,
            guessNumber: guesses.length,
            gameOver,
            won,
            ...(gameOver && { score, word: targetWord }),
        });
    } catch (err) {
        next(err);
    }
};

/**
 * GET /api/games/quiz/:type
 * Serves today's quiz without revealing correct answers.
 */
exports.getQuiz = async (req, res, next) => {
    try {
        const gameKey = normalizeGameKey(req.params.type);
        if (!gameKey || !QUIZ_GAME_KEYS.has(gameKey)) {
            return res.status(400).json({ error: 'Invalid quiz type' });
        }

        const today = getTodayDate();
        const scoreRes = await db.query(
            'SELECT id, details FROM game_scores WHERE usn = $1 AND game_date = $2 AND game_name = $3 LIMIT 1',
            [req.user.usn, today, gameKey]
        );
        const scoreRow = scoreRes.rows[0];

        if (scoreRow && isScoreCompleted(scoreRow)) {
            return res.json({ alreadyPlayed: true });
        }

        const { content } = await getDailyGameRecord(gameKey, today);
        const safeQuestions = (content.questions || []).map(({ q, options, code }) => ({
            q,
            options,
            ...(code !== undefined ? { code } : {}),
        }));

        return res.json({
            alreadyPlayed: false,
            questions: safeQuestions,
        });
    } catch (err) {
        next(err);
    }
};

/**
 * POST /api/games/quiz/:type/submit
 * Grades quiz server-side and records score in game_scores.
 */
exports.submitQuiz = async (req, res, next) => {
    try {
        const gameKey = normalizeGameKey(req.params.type);
        const { answers } = req.body;

        if (!gameKey || !QUIZ_GAME_KEYS.has(gameKey)) {
            return res.status(400).json({ error: 'Invalid quiz type' });
        }
        if (!Array.isArray(answers)) {
            return res.status(400).json({ error: 'Answers array is required' });
        }

        const today = getTodayDate();
        const scoreRes = await db.query(
            'SELECT id, details FROM game_scores WHERE usn = $1 AND game_date = $2 AND game_name = $3 LIMIT 1',
            [req.user.usn, today, gameKey]
        );
        const existing = scoreRes.rows[0];

        if (existing && isScoreCompleted(existing)) {
            return res.status(400).json({ error: 'You already played this quiz today!' });
        }

        const { id: dailyQuestionId, content } = await getDailyGameRecord(gameKey, today);
        const questions = content.questions || [];
        let score = 0;
        const correctAnswers = questions.map((q, idx) => {
            if (answers[idx] === q.answer) {
                score += 10;
            }
            return q.answer;
        });

        const details = {
            completed: true,
            answers,
            totalQuestions: questions.length,
        };

        try {
            await db.query(
                `INSERT INTO game_scores (usn, game_date, game_name, score, completed_at, daily_question_id, details)
                 VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, $5, $6)
                 ON CONFLICT (usn, game_name, game_date)
                 DO UPDATE SET score = EXCLUDED.score, completed_at = EXCLUDED.completed_at, details = EXCLUDED.details`,
                [req.user.usn, today, gameKey, score, dailyQuestionId, JSON.stringify(details)]
            );
        } catch (insertErr) {
            if (insertErr.code === '23505') {
                return res.status(400).json({ error: 'You already played this quiz today!' });
            }
            throw insertErr;
        }

        return res.json({
            score,
            total: questions.length * 10,
            correctAnswers,
        });
    } catch (err) {
        next(err);
    }
};

/**
 * GET /api/games/unscramble
 * Serves scrambled word from daily_questions.
 */
exports.getUnscramble = async (req, res, next) => {
    try {
        const today = getTodayDate();
        const scoreRes = await db.query(
            "SELECT details FROM game_scores WHERE usn = $1 AND game_date = $2 AND game_name = 'unscramble' LIMIT 1",
            [req.user.usn, today]
        );
        const scoreRow = scoreRes.rows[0];

        if (scoreRow && isScoreCompleted(scoreRow)) {
            return res.json({
                alreadyPlayed: true,
                win: Boolean(scoreRow.details?.win),
                word: scoreRow.details?.word || '',
                date: today,
            });
        }

        const { content } = await getDailyGameRecord('unscramble', today);
        const targetWord = (content.word || 'REACT').toUpperCase();

        return res.json({
            alreadyPlayed: false,
            scrambledWord: scrambleWord(targetWord),
            wordLength: targetWord.length,
        });
    } catch (err) {
        next(err);
    }
};

/**
 * POST /api/games/unscramble/submit
 * Validates unscramble guess and records in game_scores.
 */
exports.submitUnscramble = async (req, res, next) => {
    try {
        const rawGuess = (req.body.guess || '').trim().toUpperCase();
        if (!rawGuess) {
            return res.status(400).json({ error: 'Guess is required' });
        }

        const today = getTodayDate();
        const scoreRes = await db.query(
            "SELECT id, details FROM game_scores WHERE usn = $1 AND game_date = $2 AND game_name = 'unscramble' LIMIT 1",
            [req.user.usn, today]
        );
        const existing = scoreRes.rows[0];

        if (existing && isScoreCompleted(existing)) {
            return res.status(400).json({ error: 'You already played Unscramble today!' });
        }

        const { id: dailyQuestionId, content } = await getDailyGameRecord('unscramble', today);
        const targetWord = (content.word || 'REACT').toUpperCase();
        const correct = rawGuess === targetWord;
        const score = correct ? 50 : 0;

        const details = {
            completed: true,
            win: correct,
            word: targetWord,
            guess: rawGuess,
        };

        try {
            await db.query(
                `INSERT INTO game_scores (usn, game_date, game_name, score, completed_at, daily_question_id, details)
                 VALUES ($1, $2, 'unscramble', $3, CURRENT_TIMESTAMP, $4, $5)
                 ON CONFLICT (usn, game_name, game_date)
                 DO UPDATE SET score = EXCLUDED.score, completed_at = EXCLUDED.completed_at, details = EXCLUDED.details`,
                [req.user.usn, today, score, dailyQuestionId, JSON.stringify(details)]
            );
        } catch (insertErr) {
            if (insertErr.code === '23505') {
                return res.status(400).json({ error: 'You already played Unscramble today!' });
            }
            throw insertErr;
        }

        return res.json({
            correct,
            score,
            word: targetWord,
        });
    } catch (err) {
        next(err);
    }
};
