-- ============================================================================
-- PIXEL QUEST - SEED DATA FOR OPTIMAL 4-TABLE DATABASE
-- ============================================================================

-- 1. SEED DEPARTMENTS
INSERT INTO departments (department_code, department_name) VALUES
    ('CS', 'Computer Science & Engineering'),
    ('AD', 'Artificial Intelligence & Data Science'),
    ('IS', 'Information Science & Engineering'),
    ('EC', 'Electronics & Communication Engineering'),
    ('ME', 'Mechanical Engineering'),
    ('CV', 'Civil Engineering')
ON CONFLICT (department_code) DO NOTHING;

-- 2. SEED USERS
INSERT INTO users (usn, department_code, department, role, password_hash) VALUES
    ('ADMIN',      'CS', 'System Administration', 'admin',   '$2b$10$wT0j4vK9hZ8G1.P9pS5v9.1234567890123456789012345678901'),
    ('NNM24CS001', 'CS', 'Computer Science & Engineering', 'student', NULL),
    ('NNM24CS042', 'CS', 'Computer Science & Engineering', 'student', NULL),
    ('NNM24AD015', 'AD', 'Artificial Intelligence & Data Science', 'student', NULL),
    ('NNM24IS023', 'IS', 'Information Science & Engineering', 'student', NULL),
    ('NNM24EC008', 'EC', 'Electronics & Communication Engineering', 'student', NULL)
ON CONFLICT (usn) DO NOTHING;

-- 3. SEED DAILY QUESTIONS (Wordle, Unscramble, Aptitude, Query Quest)
INSERT INTO daily_questions (id, game_name, game_date, questions) VALUES
    ('11111111-1111-1111-1111-111111111111', 'wordle', CURRENT_DATE, '{"word": "PIXEL"}'),
    ('22222222-2222-2222-2222-222222222222', 'unscramble', CURRENT_DATE, '{"word": "DATABASE", "hint": "Organized collection of structured information"}'),
    ('33333333-3333-3333-3333-333333333333', 'queryquest', CURRENT_DATE, '{
        "challenges": [
            {
                "id": "33333333-3333-3333-3333-333333333333",
                "mission_order": 1,
                "title": "Find High Scoring Students",
                "difficulty": "ROOKIE",
                "topic": "SELECT & WHERE",
                "scenario": "The arcade wants to identify high-scoring players.",
                "description": "Write a query to retrieve the name and score of players with a score strictly greater than 80, ordered by score descending.",
                "schema_definition": {
                    "tables": {
                        "players": {
                            "columns": {
                                "id": "INT PRIMARY KEY",
                                "name": "VARCHAR(50)",
                                "score": "INT"
                            }
                        }
                    }
                },
                "seed_data": {
                    "tables": {
                        "players": [
                            {"id": 1, "name": "Alice", "score": 95},
                            {"id": 2, "name": "Bob", "score": 75},
                            {"id": 3, "name": "Charlie", "score": 88}
                        ]
                    }
                },
                "expected_result": {
                    "columns": ["name", "score"],
                    "rows": [
                        {"name": "Alice", "score": 95},
                        {"name": "Charlie", "score": 88}
                    ]
                },
                "points": 10
            }
        ]
    }')
ON CONFLICT (game_name, game_date) DO UPDATE SET questions = EXCLUDED.questions;

-- 4. SEED GAME SCORES
INSERT INTO game_scores (usn, game_name, game_date, score, daily_question_id, details) VALUES
    ('NNM24CS001', 'wordle', CURRENT_DATE, 30, '11111111-1111-1111-1111-111111111111', '{"completed": true, "attempts": 3}'),
    ('NNM24CS001', 'queryquest', CURRENT_DATE, 30, '33333333-3333-3333-3333-333333333333', '{"completed": true, "completedMissions": ["33333333-3333-3333-3333-333333333333"]}'),
    ('NNM24AD015', 'wordle', CURRENT_DATE, 50, '11111111-1111-1111-1111-111111111111', '{"completed": true, "attempts": 1}'),
    ('NNM24CS042', 'unscramble', CURRENT_DATE, 40, '22222222-2222-2222-2222-222222222222', '{"completed": true}'),
    ('NNM24IS023', 'wordle', CURRENT_DATE, 30, '11111111-1111-1111-1111-111111111111', '{"completed": true}'),
    ('NNM24EC008', 'unscramble', CURRENT_DATE, 20, '22222222-2222-2222-2222-222222222222', '{"completed": true}')
ON CONFLICT (usn, game_name, game_date) DO UPDATE SET score = EXCLUDED.score, details = EXCLUDED.details;
