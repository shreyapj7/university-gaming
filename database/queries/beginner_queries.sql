-- ============================================================================
-- PIXEL QUEST - BEGINNER SQL QUERIES REFERENCE GUIDE
-- Includes: Basic SELECTs, Relational JOINs, Aggregations, Leaderboards,
-- and Boyce-Codd Normal Form (BCNF) proofs for college evaluations.
-- ============================================================================

-- ============================================================================
-- SECTION 1: BASIC SELECT & FILTERING QUERIES
-- ============================================================================

-- 1.1 List all engineering departments
SELECT department_code, department_name 
FROM departments
ORDER BY department_name ASC;

-- 1.2 View all registered students (excluding admins)
SELECT usn, department_code, role, created_at 
FROM users
WHERE role = 'student'
ORDER BY usn ASC;

-- 1.3 Find all games played today
SELECT usn, game_name, score, completed_at
FROM game_scores
WHERE game_date = CURRENT_DATE
ORDER BY score DESC;

-- 1.4 Find high scorers who earned at least 40 points in a single game
SELECT usn, game_name, score, game_date
FROM game_scores
WHERE score >= 40
ORDER BY score DESC;

-- ============================================================================
-- SECTION 2: RELATIONAL JOINS (Connecting Tables via Foreign Keys)
-- ============================================================================

-- 2.1 TWO-TABLE JOIN: Get each student along with their full department name
-- Demonstrates: users.department_code -> departments.department_code
SELECT 
    u.usn,
    d.department_code,
    d.department_name,
    u.role
FROM users u
JOIN departments d ON u.department_code = d.department_code
WHERE u.role = 'student'
ORDER BY d.department_name, u.usn;

-- 2.2 TWO-TABLE JOIN: Get game scores with student branch details
SELECT 
    gs.game_date,
    gs.usn,
    u.department_code,
    gs.game_name,
    gs.score
FROM game_scores gs
JOIN users u ON gs.usn = u.usn
ORDER BY gs.score DESC;

-- 2.3 THREE-TABLE JOIN: Score records joined with student AND department
SELECT 
    gs.game_date,
    gs.usn,
    d.department_name,
    gs.game_name,
    gs.score,
    gs.completed_at
FROM game_scores gs
JOIN users u ON gs.usn = u.usn
JOIN departments d ON u.department_code = d.department_code
ORDER BY gs.score DESC;

-- 2.4 FOUR-TABLE LEFT JOIN: Score records with associated daily question / challenge
SELECT 
    gs.game_date,
    gs.usn,
    d.department_name,
    gs.game_name,
    gs.score,
    COALESCE(qc.title, dq.game_name) AS prompt_source
FROM game_scores gs
JOIN users u ON gs.usn = u.usn
JOIN departments d ON u.department_code = d.department_code
LEFT JOIN daily_questions dq ON gs.daily_question_id = dq.id
LEFT JOIN query_quest_challenges qc ON gs.challenge_id = qc.id
ORDER BY gs.score DESC;

-- ============================================================================
-- SECTION 3: AGGREGATIONS & GROUP BY (Summary Statistics)
-- ============================================================================

-- 3.1 Total students registered per department
SELECT 
    d.department_code,
    d.department_name,
    COUNT(u.usn) AS total_students
FROM departments d
LEFT JOIN users u ON d.department_code = u.department_code AND u.role = 'student'
GROUP BY d.department_code, d.department_name
ORDER BY total_students DESC;

-- 3.2 Total score and games played per student
SELECT 
    usn,
    COUNT(game_name) AS games_played,
    SUM(score) AS total_points,
    ROUND(AVG(score), 2) AS average_score
FROM game_scores
GROUP BY usn
ORDER BY total_points DESC;

-- 3.3 Average score per game type across all students
SELECT 
    game_name,
    COUNT(usn) AS total_attempts,
    AVG(score)::NUMERIC(5,2) AS average_score,
    MAX(score) AS highest_score,
    MIN(score) AS lowest_score
FROM game_scores
GROUP BY game_name
ORDER BY total_attempts DESC;

-- ============================================================================
-- SECTION 4: REAL PRODUCTION QUERIES (Hall of Fame Leaderboards)
-- ============================================================================

-- 4.1 STUDENT HALL OF FAME (Ranked by Total Points across ALL games)
SELECT 
    u.usn,
    d.department_name,
    COALESCE(SUM(gs.score), 0) AS total_points,
    COUNT(DISTINCT gs.game_name) AS unique_games_played,
    DENSE_RANK() OVER (ORDER BY COALESCE(SUM(gs.score), 0) DESC) AS rank
FROM users u
JOIN departments d ON u.department_code = d.department_code
LEFT JOIN game_scores gs ON u.usn = gs.usn
WHERE u.role = 'student'
GROUP BY u.usn, d.department_name
HAVING COALESCE(SUM(gs.score), 0) > 0
ORDER BY rank ASC, total_points DESC;

-- 4.2 DEPARTMENT STANDINGS (Branch rivalry leaderboard)
SELECT 
    d.department_code,
    d.department_name,
    COALESCE(SUM(gs.score), 0) AS total_points,
    COUNT(DISTINCT u.usn) FILTER (WHERE gs.score > 0) AS active_students,
    DENSE_RANK() OVER (ORDER BY COALESCE(SUM(gs.score), 0) DESC) AS department_rank
FROM departments d
LEFT JOIN users u ON d.department_code = u.department_code AND u.role = 'student'
LEFT JOIN game_scores gs ON u.usn = gs.usn
GROUP BY d.department_code, d.department_name
ORDER BY total_points DESC;

-- ============================================================================
-- SECTION 5: BOYCE'S LAW (BCNF - BOYCE-CODD NORMAL FORM) EXPLANATION
-- ============================================================================
/*
WHAT IS BOYCE'S LAW (BCNF)?
  A relational schema is in Boyce-Codd Normal Form (BCNF) if for every 
  non-trivial functional dependency X -> Y, X is a Superkey.
  BCNF is a stricter version of Third Normal Form (3NF) that completely 
  eliminates redundancy from functional dependencies.

HOW OUR TABLES SATISFY BCNF:

1. departments(department_code, department_name)
   - Dependency: department_code -> department_name
   - Candidate Key: department_code
   - Since department_code is a superkey, table is in BCNF.

2. users(usn, department_code, role, password_hash, created_at)
   - Dependency: usn -> (department_code, role, password_hash, created_at)
   - Candidate Key: usn
   - Since usn is a superkey, table is in BCNF.
   - [!] Notice: department_name is NOT in users. If department_name were here,
     usn -> department_code -> department_name would be a transitive dependency
     violating 3NF/BCNF. By keeping department_name in departments, BCNF is preserved!

3. daily_questions(id, game_name, game_date, questions, created_by, created_at)
   - Candidate Keys: 1) id, 2) (game_name, game_date)
   - Every determinant is a candidate key. Table is in BCNF.

4. query_quest_challenges(id, title, difficulty, topic, scenario, description, ...)
   - Candidate Key: id
   - The primary key determines all other attributes. Table is in BCNF.

5. game_scores(id, usn, game_name, game_date, score, daily_question_id, challenge_id, ...)
   - Candidate Keys: 1) id, 2) (usn, game_name, game_date)
   - Every determinant is a candidate key. Table is in BCNF.
*/
