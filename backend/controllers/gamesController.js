
const db = require('../config/db');

const {
    QUIZ_GAME_KEYS,
    normalizeGameKey,
    isScoreCompleted,
    getDefaultContentForKey,
} = require('../utils/gameKeys');

function getTodayDate() {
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

    const result = await db.query(
        `SELECT id, content
         FROM daily_games
         WHERE game_type = ? AND game_date = ?
         LIMIT 1`,
        [gameKey, date]
    );

    const row = result.rows[0];

    if (!row || !row.content) {
        return { id: null, content: getDefaultContentForKey(gameKey) };
    }

    return {
        id: row.id,
        content: typeof row.content === 'string'
            ? JSON.parse(row.content)
            : row.content,
    };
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

function parseDetails(row) {
    if (!row || !row.details) return {};
    return typeof row.details === 'string'
        ? JSON.parse(row.details)
        : row.details;
}

// GET /api/games/today
exports.getStatus = async (req, res, next) => {
    try {
        const today = getTodayDate();

        const scoreRes = await db.query(
            `SELECT game_date, game_type, score, completed, details
             FROM game_sessions
             WHERE usn = ?`,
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
            const key = normalizeGameKey(s.game_type);

            if (!key || !isScoreCompleted(s)) continue;

            const points = Number(s.score) || 0;
            totalPoints += points;

            const dateStr = String(s.game_date).slice(0, 10);

            if (dateStr === today) {
                todayPoints += points;

                if (Object.prototype.hasOwnProperty.call(played, key)) {
                    played[key] = true;
                }
            }
        }

        return res.json({ todayPoints, totalPoints, played });
    } catch (err) {
        next(err);
    }
};

// GET /api/games/wordle
exports.getWordle = async (req, res, next) => {
    try {
        const today = getTodayDate();

        const result = await db.query(
            `SELECT score, details, completed
             FROM game_sessions
             WHERE usn = ? AND game_date = ? AND game_type = 'wordle'
             LIMIT 1`,
            [req.user.usn, today]
        );

        const row = result.rows[0];

        if (row && isScoreCompleted(row)) {
            return res.json({ alreadyPlayed: true });
        }

        if (row) {
            const details = parseDetails(row);

            return res.json({
                alreadyPlayed: false,
                inProgress: true,
                guesses: details.guesses || [],
                results: details.results || [],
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

// POST /api/games/wordle/guess
exports.submitWordleGuess = async (req, res, next) => {
    try {
        const rawGuess = (req.body.guess || '').trim().toUpperCase();

        if (!/^[A-Z]{5}$/.test(rawGuess)) {
            return res.status(400).json({ error: 'Guess must be 5 letters' });
        }

        const today = getTodayDate();

        const scoreRes = await db.query(
            `SELECT id, score, details, completed
             FROM game_sessions
             WHERE usn = ? AND game_date = ? AND game_type = 'wordle'
             LIMIT 1`,
            [req.user.usn, today]
        );

        const existing = scoreRes.rows[0];

        if (existing && isScoreCompleted(existing)) {
            return res.status(400).json({
                error: 'You already played Wordle today!',
            });
        }

        const { content } = await getDailyGameRecord('wordle', today);
        const targetWord = (content.word || 'FLAME').toUpperCase();
        const result = evaluateGuess(rawGuess, targetWord);

        const previousDetails = parseDetails(existing);
        const previousGuesses = previousDetails.guesses || [];
        const previousResults = previousDetails.results || [];

        const guesses = [...previousGuesses, rawGuess];
        const results = [...previousResults, result];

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

        await db.query(
            `INSERT INTO game_sessions
             (usn, game_date, game_type, score, completed, details, completed_at)
             VALUES (?, ?, 'wordle', ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                 score = VALUES(score),
                 completed = VALUES(completed),
                 details = VALUES(details),
                 completed_at = VALUES(completed_at)`,
            [
                req.user.usn,
                today,
                score,
                gameOver,
                JSON.stringify(details),
                gameOver ? new Date() : null,
            ]
        );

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

// GET /api/games/quiz/:type
exports.getQuiz = async (req, res, next) => {
    try {
        const gameKey = normalizeGameKey(req.params.type);

        if (!gameKey || !QUIZ_GAME_KEYS.has(gameKey)) {
            return res.status(400).json({ error: 'Invalid quiz type' });
        }

        const today = getTodayDate();

        const scoreRes = await db.query(
            `SELECT id, details, completed
             FROM game_sessions
             WHERE usn = ? AND game_date = ? AND game_type = ?
             LIMIT 1`,
            [req.user.usn, today, gameKey]
        );

        const scoreRow = scoreRes.rows[0];

        if (scoreRow && isScoreCompleted(scoreRow)) {
            return res.json({ alreadyPlayed: true });
        }

        const { content } = await getDailyGameRecord(gameKey, today);

        const safeQuestions = (content.questions || []).map(
            ({ q, options, code }) => ({
                q,
                options,
                ...(code !== undefined ? { code } : {}),
            })
        );

        return res.json({
            alreadyPlayed: false,
            questions: safeQuestions,
        });
    } catch (err) {
        next(err);
    }
};

// POST /api/games/quiz/:type/submit
exports.submitQuiz = async (req, res, next) => {
    try {
        const gameKey = normalizeGameKey(req.params.type);
        const { answers } = req.body;

        if (!gameKey || !QUIZ_GAME_KEYS.has(gameKey)) {
            return res.status(400).json({ error: 'Invalid quiz type' });
        }

        if (!Array.isArray(answers)) {
            return res.status(400).json({
                error: 'Answers array is required',
            });
        }

        const today = getTodayDate();

        const scoreRes = await db.query(
            `SELECT id, details, completed
             FROM game_sessions
             WHERE usn = ? AND game_date = ? AND game_type = ?
             LIMIT 1`,
            [req.user.usn, today, gameKey]
        );

        const existing = scoreRes.rows[0];

        if (existing && isScoreCompleted(existing)) {
            return res.status(400).json({
                error: 'You already played this quiz today!',
            });
        }

        const { content } = await getDailyGameRecord(gameKey, today);
        const questions = content.questions || [];

        let score = 0;

        const correctAnswers = questions.map((question, index) => {
            if (answers[index] === question.answer) {
                score += 10;
            }
            return question.answer;
        });

        const details = {
            completed: true,
            answers,
            totalQuestions: questions.length,
        };

        await db.query(
            `INSERT INTO game_sessions
             (usn, game_date, game_type, score, completed, details, completed_at)
             VALUES (?, ?, ?, ?, TRUE, ?, CURRENT_TIMESTAMP)
             ON DUPLICATE KEY UPDATE
                 score = VALUES(score),
                 completed = TRUE,
                 details = VALUES(details),
                 completed_at = CURRENT_TIMESTAMP`,
            [
                req.user.usn,
                today,
                gameKey,
                score,
                JSON.stringify(details),
            ]
        );

        return res.json({
            score,
            total: questions.length * 10,
            correctAnswers,
        });
    } catch (err) {
        next(err);
    }
};

// GET /api/games/unscramble
exports.getUnscramble = async (req, res, next) => {
    try {
        const today = getTodayDate();

        const scoreRes = await db.query(
            `SELECT details, completed
             FROM game_sessions
             WHERE usn = ? AND game_date = ? AND game_type = 'unscramble'
             LIMIT 1`,
            [req.user.usn, today]
        );

        const scoreRow = scoreRes.rows[0];

        if (scoreRow && isScoreCompleted(scoreRow)) {
            const details = parseDetails(scoreRow);

            return res.json({
                alreadyPlayed: true,
                win: Boolean(details.win),
                word: details.word || '',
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

// POST /api/games/unscramble/submit
exports.submitUnscramble = async (req, res, next) => {
    try {
        const rawGuess = (req.body.guess || '').trim().toUpperCase();

        if (!rawGuess) {
            return res.status(400).json({ error: 'Guess is required' });
        }

        const today = getTodayDate();

        const scoreRes = await db.query(
            `SELECT id, details, completed
             FROM game_sessions
             WHERE usn = ? AND game_date = ? AND game_type = 'unscramble'
             LIMIT 1`,
            [req.user.usn, today]
        );

        const existing = scoreRes.rows[0];

        if (existing && isScoreCompleted(existing)) {
            return res.status(400).json({
                error: 'You already played Unscramble today!',
            });
        }

        const { content } = await getDailyGameRecord('unscramble', today);
        const targetWord = (content.word || 'REACT').toUpperCase();

        const correct = rawGuess === targetWord;
        const score = correct ? 50 : 0;

        const details = {
            completed: true,
            win: correct,
            word: targetWord,
            guess: rawGuess,
        };

        await db.query(
            `INSERT INTO game_sessions
             (usn, game_date, game_type, score, completed, details, completed_at)
             VALUES (?, ?, 'unscramble', ?, TRUE, ?, CURRENT_TIMESTAMP)
             ON DUPLICATE KEY UPDATE
                 score = VALUES(score),
                 completed = TRUE,
                 details = VALUES(details),
                 completed_at = CURRENT_TIMESTAMP`,
            [
                req.user.usn,
                today,
                score,
                JSON.stringify(details),
            ]
        );

        return res.json({
            correct,
            score,
            word: targetWord,
        });
    } catch (err) {
        next(err);
    }
};
