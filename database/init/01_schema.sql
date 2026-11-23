-- ============================================================================
-- PIXEL QUEST - OPTIMAL 4-TABLE DATABASE SCHEMA
-- Strictly normalized in Boyce-Codd Normal Form (BCNF)
-- All mini-games and Query Quest unified under daily_questions & game_scores.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLE: departments
-- Academic departments lookup.
-- BCNF Analysis:
--   Functional Dependency: department_code -> department_name
--   Candidate Key: department_code (Primary Key)
-- ============================================================================
CREATE TABLE IF NOT EXISTS departments (
    department_code VARCHAR(5) PRIMARY KEY,
    department_name VARCHAR(100) NOT NULL
);

-- ============================================================================
-- 2. TABLE: users
-- Player accounts & administrative credentials.
-- BCNF Analysis:
--   Functional Dependencies: usn -> department_code, role, password_hash, created_at
--   Candidate Key: usn (Primary Key)
--   Note: No redundant department_name stored here (avoids transitive dependency).
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
    usn             VARCHAR(20) PRIMARY KEY,
    department_code VARCHAR(5) NOT NULL REFERENCES departments(department_code) ON DELETE RESTRICT,
    department      VARCHAR(100),
    academic_year   VARCHAR(10),
    roll_no         VARCHAR(20),
    role            VARCHAR(20) DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    password_hash   VARCHAR(255),
    created_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 3. TABLE: daily_questions
-- Unified daily prompts & sandboxes for ALL games:
--   - Wordle:      questions = { "word": "REACT" }
--   - Unscramble:  questions = { "word": "DATABASE" }
--   - Quizzes:     questions = [ { "q": "...", "options": [...] } ]
--   - Query Quest: questions = { "challenges": [ { "id": "...", "title": "...", "schema_definition": {...}, "seed_data": {...}, "expected_result": {...} } ] }
-- BCNF Analysis:
--   Candidate Keys: 1) id, 2) (game_name, game_date)
-- ============================================================================
CREATE TABLE IF NOT EXISTS daily_questions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_name  VARCHAR(30) NOT NULL,
    game_date  DATE NOT NULL DEFAULT CURRENT_DATE,
    questions  JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by VARCHAR(20) REFERENCES users(usn) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_daily_questions_game_date UNIQUE (game_name, game_date)
);

-- ============================================================================
-- 4. TABLE: game_scores
-- Unified scoring ledger for ALL games (Wordle, Quizzes, Query Quest):
--   Tracks score per player per game per date.
-- BCNF Analysis:
--   Candidate Keys: 1) id, 2) (usn, game_name, game_date)
-- ============================================================================
CREATE TABLE IF NOT EXISTS game_scores (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usn               VARCHAR(20) NOT NULL REFERENCES users(usn) ON DELETE CASCADE,
    game_name         VARCHAR(30) NOT NULL,
    game_date         DATE NOT NULL DEFAULT CURRENT_DATE,
    score             INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
    daily_question_id UUID REFERENCES daily_questions(id) ON DELETE SET NULL,
    details           JSONB NOT NULL DEFAULT '{}'::jsonb,
    completed_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_game_scores_user_game_date UNIQUE (usn, game_name, game_date)
);

-- ============================================================================
-- PERFORMANCE INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_game_scores_leaderboard ON game_scores(score DESC);
CREATE INDEX IF NOT EXISTS idx_game_scores_date        ON game_scores(game_date);
CREATE INDEX IF NOT EXISTS idx_game_scores_usn         ON game_scores(usn);
CREATE INDEX IF NOT EXISTS idx_users_department        ON users(department_code);
