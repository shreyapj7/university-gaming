
-- ============================================================================
-- PIXEL QUEST - MYSQL 8.0 SQL REFERENCE QUERIES
-- Covers SELECT, filtering, JOINs, aggregation, leaderboards and normalization.
-- Main database: pixel_quest
-- ============================================================================

-- ============================================================================
-- SECTION 1: BASIC SELECT AND FILTERING
-- ============================================================================

-- 1.1 List all departments
SELECT department_code, department_name
FROM departments
ORDER BY department_name;

-- 1.2 List registered students
SELECT usn, department_code, academic_year, roll_no, role, created_at
FROM users
WHERE role = 'student'
ORDER BY usn;

-- 1.3 Find game sessions completed today
SELECT usn, game_type, score, completed, completed_at
FROM game_sessions
WHERE game_date = CURDATE()
ORDER BY score DESC;

-- 1.4 Find sessions with scores of at least 40
SELECT usn, game_type, score, game_date
FROM game_sessions
WHERE score >= 40
ORDER BY score DESC;

-- 1.5 List active Query Quest challenges
SELECT id, title, difficulty, topic, points, challenge_date
FROM query_quest_challenges
WHERE is_active = 1
ORDER BY challenge_date DESC;


-- ============================================================================
-- SECTION 2: RELATIONAL JOINS
-- ============================================================================

-- 2.1 Students with their department names
SELECT
    u.usn,
    d.department_code,
    d.department_name,
    u.academic_year,
    u.role
FROM users u
JOIN departments d
    ON u.department_code = d.department_code
WHERE u.role = 'student'
ORDER BY d.department_name, u.usn;

-- 2.2 Game sessions with student details
SELECT
    gs.game_date,
    gs.usn,
    u.department_code,
    gs.game_type,
    gs.score,
    gs.completed
FROM game_sessions gs
JOIN users u
    ON gs.usn = u.usn
ORDER BY gs.score DESC;

-- 2.3 Game sessions with student and department information
SELECT
    gs.game_date,
    gs.usn,
    d.department_name,
    gs.game_type,
    gs.score,
    gs.completed_at
FROM game_sessions gs
JOIN users u
    ON gs.usn = u.usn
JOIN departments d
    ON u.department_code = d.department_code
ORDER BY gs.score DESC;

-- 2.4 Query Quest attempts with student and challenge details
SELECT
    qa.id AS attempt_id,
    qa.usn,
    u.department_code,
    qc.title AS challenge_title,
    qa.is_correct,
    qa.is_optimal,
    qa.points_earned,
    qa.created_at
FROM query_quest_attempts qa
JOIN users u
    ON qa.usn = u.usn
LEFT JOIN query_quest_challenges qc
    ON qa.challenge_id = qc.id
ORDER BY qa.created_at DESC;


-- ============================================================================
-- SECTION 3: AGGREGATION AND GROUP BY
-- ============================================================================

-- 3.1 Number of students in each department
SELECT
    d.department_code,
    d.department_name,
    COUNT(u.usn) AS total_students
FROM departments d
LEFT JOIN users u
    ON d.department_code = u.department_code
    AND u.role = 'student'
GROUP BY d.department_code, d.department_name
ORDER BY total_students DESC;

-- 3.2 Total points and sessions per student
SELECT
    usn,
    COUNT(*) AS sessions_played,
    SUM(score) AS total_points,
    ROUND(AVG(score), 2) AS average_score
FROM game_sessions
GROUP BY usn
ORDER BY total_points DESC;

-- 3.3 Average score by game type
SELECT
    game_type,
    COUNT(*) AS total_sessions,
    ROUND(AVG(score), 2) AS average_score,
    MAX(score) AS highest_score,
    MIN(score) AS lowest_score
FROM game_sessions
GROUP BY game_type
ORDER BY total_sessions DESC;

-- 3.4 Correct and incorrect Query Quest attempts
SELECT
    is_correct,
    COUNT(*) AS total_attempts
FROM query_quest_attempts
GROUP BY is_correct;


-- ============================================================================
-- SECTION 4: LEADERBOARD QUERIES
-- ============================================================================

-- 4.1 Student leaderboard based on game-session points
SELECT
    u.usn,
    d.department_name,
    COALESCE(SUM(gs.score), 0) AS total_points,
    COUNT(gs.id) AS sessions_played,
    DENSE_RANK() OVER (
        ORDER BY COALESCE(SUM(gs.score), 0) DESC
    ) AS student_rank
FROM users u
JOIN departments d
    ON u.department_code = d.department_code
LEFT JOIN game_sessions gs
    ON u.usn = gs.usn
WHERE u.role = 'student'
GROUP BY u.usn, d.department_name
ORDER BY total_points DESC;

-- 4.2 Department leaderboard
SELECT
    d.department_code,
    d.department_name,
    COALESCE(SUM(gs.score), 0) AS total_points,
    COUNT(DISTINCT CASE
        WHEN gs.score > 0 THEN u.usn
    END) AS active_students,
    DENSE_RANK() OVER (
        ORDER BY COALESCE(SUM(gs.score), 0) DESC
    ) AS department_rank
FROM departments d
LEFT JOIN users u
    ON d.department_code = u.department_code
    AND u.role = 'student'
LEFT JOIN game_sessions gs
    ON u.usn = gs.usn
GROUP BY d.department_code, d.department_name
ORDER BY total_points DESC;


-- ============================================================================
-- SECTION 5: QUERY QUEST ANALYSIS
-- ============================================================================

-- 5.1 Attempts per challenge
SELECT
    challenge_id,
    COUNT(*) AS total_attempts,
    SUM(is_correct) AS correct_attempts,
    SUM(points_earned) AS total_points_awarded
FROM query_quest_attempts
WHERE challenge_id IS NOT NULL
GROUP BY challenge_id
ORDER BY total_attempts DESC;

-- 5.2 Student Query Quest performance
SELECT
    usn,
    COUNT(*) AS attempts,
    SUM(is_correct) AS correct_attempts,
    SUM(points_earned) AS points_earned,
    ROUND(AVG(execution_time), 2) AS average_execution_time
FROM query_quest_attempts
GROUP BY usn
ORDER BY points_earned DESC;

-- 5.3 Execution status summary
SELECT
    execution_status,
    COUNT(*) AS total_executions
FROM query_quest_execution_logs
GROUP BY execution_status
ORDER BY total_executions DESC;


-- ============================================================================
-- SECTION 6: NORMALIZATION CONCEPTS
-- ============================================================================

/*
Normalization organizes relational data to reduce unnecessary duplication
and improve data consistency.

Examples from Pixel Quest:

1. departments
   - department_code identifies a department.
   - department_code determines department_name.

2. users
   - usn identifies a user.
   - Department information is associated through department_code.
   - Department names are stored in departments rather than repeated
     in every user record.

3. daily_games
   - Stores daily game content separately from individual game sessions.

4. game_sessions
   - Stores each user's game activity and score separately from
     the daily game content.

5. query_quest_challenges
   - Stores challenge definitions separately from student attempts.

6. query_quest_attempts
   - Stores student submissions and their evaluation details.

7. query_quest_execution_logs
   - Stores execution information separately from challenge definitions.

A formal BCNF proof requires checking all functional dependencies and
candidate keys, including the actual UNIQUE constraints. This reference
file does not assume those constraints without verification.
*/

-- ============================================================================
-- END OF PIXEL QUEST MYSQL QUERY REFERENCE
-- ============================================================================
