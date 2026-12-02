# Pixel Quest - Complete Project Report

**Repository:** `shreyapj7/university-gaming`  
**Report date:** 2 December 2026  
**Application:** Retro university gaming platform  
**Primary purpose:** Gamified daily technical practice, SQL learning, and competitive leaderboards

---

## 1. Executive Summary

Pixel Quest is a full-stack university gaming application built with React, Vite, Node.js, Express, and MySQL. Students authenticate with a University Seat Number (USN), play daily games, earn points, solve SQL challenges in Query Quest, track progress, and compete in student, department, and Query Quest leaderboards.

Administrators can configure daily games and create, update, activate, deactivate, or delete SQL challenges. Query Quest executes student queries against isolated temporary tables in a separate MySQL sandbox, preventing submissions from mutating application or system databases.

The backend is explicitly written for MySQL 8.0 and `mysql2`. PostgreSQL files remain in the repository as legacy migration/reference material and must not be assumed to be the active runtime.

---

## 2. Current Technology Stack

| Layer | Technology | Role |
|---|---|---|
| Frontend framework | React 19 | Interactive user interface |
| Build system | Vite 8 | Development server and production builds |
| Routing | React Router DOM 7 | Client-side navigation |
| SQL editor | React CodeMirror + `@codemirror/lang-sql` | SQL editing and syntax highlighting |
| Schema visualization | `@xyflow/react` | Interactive database ERD |
| Animation | GSAP and CSS | Page and retro-UI effects |
| Backend runtime | Node.js | API and business logic |
| Backend framework | Express 5 | REST routes and middleware |
| Main database | MySQL 8.0 | Users, game content, sessions, and challenges |
| Database driver | `mysql2/promise` | Connection pooling and parameterized SQL |
| Authentication | JWT, bcryptjs | Tokens and admin password hashing |
| SQL parser | `node-sql-parser` | Parse and inspect submitted SQL |
| API documentation | Swagger UI Express | Interactive API docs |
| Security middleware | CORS, Express JSON limit, rate limiting | Request control |
| Development database | Docker + MySQL 8.0 | Isolated Query Quest sandbox |
| Storage | MySQL tables and JSON columns | Persistent application data |

---

## 3. System Architecture

```text
Browser
  |
  | React UI / localStorage token
  v
Vite Frontend
  |
  | HTTP REST / JSON
  v
Node.js + Express API
  |
  +--> Main MySQL Database (`pixel_quest`)
  |      - users
  |      - departments
  |      - daily_games
  |      - game_sessions
  |      - query_quest_challenges
  |      - query_quest_attempts
  |      - query_quest_execution_logs
  |
  +--> Query Quest Sandbox (`query_quest_sandbox`)
         - temporary challenge tables only
         - removed after the connection/session ends
```

The frontend calls the API through `VITE_API_URL`, which defaults to `http://localhost:5000/api`. The JWT is stored in browser `localStorage` as `pq_token`, while the formatted current user is stored as `pixelQuestUser`.

---

## 4. Application Modules

### 4.1 Authentication

- Students log in with a USN.
- USNs beginning with `NNM` are parsed to obtain department, year, and roll number.
- Unknown students are automatically created in the `users` table.
- Supported department codes are `CS`, `AD`, `IS`, `EC`, `ME`, and `CV`.
- Student tokens are valid for 24 hours.
- Admin login uses a password and a bcrypt password hash.
- JWT payload includes `usn`, `role`, and `isAdmin`.
- Protected routes require `Authorization: Bearer <token>`.
- Admin routes additionally require `isAdmin`.

### 4.2 Daily Games

The platform contains:

1. Pixel Wordle
2. Aptitude Blitz
3. Tech Quest
4. Word Scramble
5. English Fluency
6. Guess Output
7. Query Quest

The frontend shows the player's points for the current date and whether they have completed each game.

The backend can retrieve, store, and update daily game content. The default configuration includes:

- Wordle word: `FLAME`
- Unscramble word: `REACT`
- Five aptitude questions
- Five technology questions
- Five English fluency questions
- Five JavaScript/Python/C++ output questions

### 4.3 Leaderboards

The platform exposes three views:

- Student leaderboard aggregated from `game_sessions`
- Department leaderboard aggregated by department
- Query Quest leaderboard aggregated from attempt statistics

Student rankings use MySQL `DENSE_RANK()`. Department totals use `SUM(score)`, and active-player counts count distinct users with positive scores.

### 4.4 Database Schema Page

The frontend includes an interactive ERD page built with React Flow. It supports zooming, entity lookup, relationship highlighting, groups, and popups.

The ERD data currently describes a simplified four-table PostgreSQL model. It is a presentation/reference view and should be synchronized with the MySQL runtime schema before it is used as a final database-design deliverable.

### 4.5 Administration

Admin capabilities include:

- Configure the daily word for Wordle
- Configure the daily word for Unscramble
- Configure five-question sets for aptitude, tech, fluency, and output games
- Create Query Quest challenges
- Edit challenge fields
- Activate or deactivate challenges
- Permanently delete challenges
- Select challenge date, mission order, points, schema, seed data, expected output, hints, and explanation

---

## 5. Backend Structure

```text
backend/
  config/db.js                         # Main MySQL pool
  controllers/
    authController.js                  # Login and account bootstrap
    gamesController.js                 # Daily games and score storage
    leaderboardController.js           # Student and department rankings
    adminController.js                 # Daily game administration
    queryQuestController.js            # Challenges, execution, hints, progress
    adminQueryQuestController.js       # SQL challenge administration
  middleware/auth.js                   # JWT and admin authorization
  routes/
    auth.js
    games.js
    leaderboard.js
    admin.js
    queryQuest.js
    adminQueryQuest.js
  services/
    sqlValidationService.js            # SQL syntax and permission validation
    sqlExecutionService.js             # Temporary sandbox table execution
    queryEvaluationService.js          # Output/result comparison
    queryScoringService.js             # Optimality and point calculation
  utils/
    defaults.js                        # Daily-game defaults
    gameKeys.js                        # Game key normalization
    queryQuestDefaults.js              # Six default SQL missions
    queryQuestMeta.js                  # Challenge formatting and metadata
  tests/queryQuest.test.js
  server.js
  swagger.json
```

---

## 6. REST API

Base URL: `http://localhost:5000/api`

| Module | Method | Endpoint | Authentication |
|---|---|---:|---|
| Status | GET | `/health` | No |
| Auth | POST | `/auth/login` | No |
| Auth | POST | `/auth/admin-login` | No |
| Auth | GET | `/auth/me` | Student/Admin |
| Games | GET | `/games/today` | Student/Admin |
| Games | GET | `/games/wordle` | Student/Admin |
| Games | POST | `/games/wordle/guess` | Student/Admin |
| Games | GET | `/games/quiz/:type` | Student/Admin |
| Games | POST | `/games/quiz/:type/submit` | Student/Admin |
| Games | GET | `/games/unscramble` | Student/Admin |
| Games | POST | `/games/unscramble/submit` | Student/Admin |
| Leaderboards | GET | `/leaderboard/students` | No |
| Leaderboards | GET | `/leaderboard/departments` | No |
| Query Quest | GET | `/query-quest/today` | Student/Admin |
| Query Quest | GET | `/query-quest/challenges/:id` | Student/Admin |
| Query Quest | POST | `/query-quest/execute` | Student/Admin |
| Query Quest | POST | `/query-quest/hint` | Student/Admin |
| Query Quest | GET | `/query-quest/progress` | Student/Admin |
| Query Quest | GET | `/query-quest/leaderboard` | No |
| Admin Games | POST | `/admin/games/:gameType` | Admin |
| Admin Games | GET | `/admin/games/:gameType` | Admin |
| Admin Query Quest | GET | `/admin/query-quest/challenges` | Admin |
| Admin Query Quest | POST | `/admin/query-quest/challenges` | Admin |
| Admin Query Quest | PUT | `/admin/query-quest/challenges/:id` | Admin |
| Admin Query Quest | DELETE | `/admin/query-quest/challenges/:id` | Admin |

Interactive Swagger UI is available at `http://localhost:5000/docs`, with raw JSON at `/swagger.json`.

---

## 7. Authentication and Security

### JWT

- Signed with `JWT_SECRET`.
- Default development secret exists in code, but production must configure a strong unique secret.
- Expiration: 24 hours.
- `verifyToken` checks a Bearer token and attaches the decoded identity to `req.user`.
- `requireAdmin` checks `req.user.isAdmin`.

### Passwords

- Admin passwords are hashed using bcrypt with 10 rounds.
- The code provides fallback development credentials in source, so real deployment credentials must be supplied through environment variables.
- Student login is USN-based and does not currently use a password.

### Request Protection

- CORS is enabled and accepts the configured origin behavior.
- JSON request payloads are limited to 256 KB.
- Authentication endpoints are limited to 15 requests per 15 minutes.
- Query execution has a dedicated rate limiter.
- SQL submissions are limited to 4000 characters.
- Query execution is configured with a five-second server-side maximum execution time.
- Query output is limited to 100 rows.

### SQL Sandbox

Student SQL is validated before execution. Rejected operations include:

- `INSERT`, `UPDATE`, `DELETE`
- `DROP`, `ALTER`, `TRUNCATE`
- `CREATE`, `GRANT`, `REVOKE`
- Multiple statements
- `SELECT INTO`
- `INTO OUTFILE` and `INTO DUMPFILE`
- `FOR UPDATE` and `FOR SHARE`
- Session variables
- Cross-schema/schema-qualified access
- Access to `information_schema`, `pg_catalog`, and PostgreSQL-only functions
- Long or abusive expressions

Only a single MySQL `SELECT` statement or a `WITH` statement based on `SELECT` is accepted.

Challenge tables are created as MySQL temporary `InnoDB` tables. The sandbox service validates identifiers, normalizes allowed column types, inserts seed data using parameter placeholders, wraps the student query in a bounded `LIMIT`, and closes/releases its connection afterward.

---

## 8. Storage Architecture

### 8.1 Main Database: `pixel_quest`

The active backend queries these application tables:

| Table | Purpose |
|---|---|
| `departments` | Department codes and names |
| `users` | Student/admin identities and account metadata |
| `daily_games` | Daily configuration/content for all games |
| `game_sessions` | Student score, progress, and completion state |
| `query_quest_challenges` | Admin-created SQL missions |
| `query_quest_attempts` | Student submission history and mission completion |
| `query_quest_execution_logs` | Execution status, duration, and error category |

### 8.2 `departments`

Expected fields:

- `department_code` — primary key
- `department_name` — unique human-readable department name

### 8.3 `users`

Expected fields:

- `usn` — primary key
- `department_code` — foreign key to departments
- `academic_year`
- `roll_no`
- `role` — `student` or `admin`
- `password_hash`
- `created_at`

The backend creates a student row automatically when a valid USN is used for the first time.

### 8.4 `daily_games`

Active fields used by the backend:

- `id`
- `game_date`
- `game_type`
- `content`
- `created_by`
- `created_at`

`content` stores JSON data:

- Wordle: `{ "word": "FLAME" }`
- Unscramble: `{ "word": "REACT" }`
- Quiz games: `{ "questions": [...] }`
- Query Quest fallback: `{ "challenges": [...] }`

MySQL should use JSON storage with a unique constraint on `(game_date, game_type)`.

### 8.5 `game_sessions`

Fields:

- `id`
- `usn`
- `game_date`
- `game_type`
- `score`
- `completed`
- `details`
- `completed_at`

`details` stores JSON such as:

- Wordle guesses and rendered guess results
- Quiz answers and completion status
- Query Quest completed mission IDs and hints used

A logical unique key is `(usn, game_date, game_type)`, and insert/update operations use MySQL `ON DUPLICATE KEY UPDATE`.

### 8.6 `query_quest_challenges`

Fields used by the backend:

- `id`
- `mission_order`
- `title`
- `description`
- `difficulty`
- `topic`
- `scenario`
- `schema_definition`
- `seed_data`
- `expected_output`
- `challenge_date`
- `points`
- `is_active`
- `hints`
- `explanation`
- `starter_query`

The challenge schema and seed data are JSON. Expected output, hints, and explanations may be packed together by utility functions.

### 8.7 `query_quest_attempts`

Fields used by the active controller:

- `usn`
- `challenge_id`
- `challenge_ref`
- `submitted_query`
- `is_correct`
- `is_optimal`
- `execution_time`
- `attempts_count`
- `hints_used`
- `points_earned`
- `completed_at`

The controller first converts a numeric challenge ID to `challenge_id`; default mission IDs are stored as string references in `challenge_ref` because they are not rows in the admin challenge table.

### 8.8 `query_quest_execution_logs`

Fields:

- `usn`
- `challenge_id`
- `challenge_ref`
- `submitted_query`
- `execution_status`
- `execution_duration`
- `error_category`

These records provide submission audit and diagnostic information.

### 8.9 Query Quest Sandbox

Database name: `query_quest_sandbox`

Connection variables:

- `QQ_DB_HOST`
- `QQ_DB_PORT`
- `QQ_DB_USER`
- `QQ_DB_PASSWORD`

The sandbox:

- Runs separately from `pixel_quest`
- Creates challenge-specific temporary tables
- Uses a limited connection pool
- Uses `SET SESSION max_execution_time`
- Supports `InnoDB` temporary tables
- Restricts return size to 100 rows
- Does not persist seed or temporary challenge tables after disconnection

The README describes Docker host port `3307`; this must map to MySQL container port `3306`.

---

## 9. Main Database Entity Relationships

```text
departments 1 ----< users

users 1 ----< game_sessions

users 1 ----< query_quest_attempts

users 1 ----< query_quest_execution_logs

users 1 ----< daily_games (created_by)

query_quest_challenges 1 ----< query_quest_attempts

query_quest_challenges 1 ----< query_quest_execution_logs
```

Relationship rules:

- Each user belongs to one department.
- One user can have multiple game sessions.
- One user can submit multiple Query Quest attempts.
- One challenge can receive many attempts and logs.
- Query Quest admin challenge deletion may require `ON DELETE CASCADE` or application-level handling for linked history.

### Normalization Notes

- Departments are separated from users to avoid storing department names repeatedly.
- USN and department codes act as stable identifiers.
- Daily game data is separated from per-user progress.
- JSON is used only for flexible content and progress payloads.
- Query execution history is stored separately from score/session state.

---

## 10. Query Quest Processing Flow

```text
Student opens Query Quest
        |
        v
Backend selects admin missions for today
        |
        v
If none, use daily_games fallback
        |
        v
If none, provision six default missions
        |
        v
Student edits SQL
        |
        v
Backend validates syntax and restrictions
        |
        v
Sandbox creates temporary challenge tables
        |
        v
Student SELECT is executed with timeout and row limit
        |
        v
Returned columns and rows are compared to expected output
        |
        v
Correctness and optimality are calculated
        |
        v
Progress and attempt/log history are stored
```

Challenge priority is:

1. Active `query_quest_challenges` for the current IST date
2. Existing `daily_games` row with `game_type = queryquest`
3. Six built-in default missions

---

## 11. Default Query Quest Missions

The built-in configuration contains six missions:

| No. | Title | Difficulty | Topic | Maximum Points |
|---:|---|---|---|---:|
| 1 | The CS Honor Roll | ROOKIE | SELECT, WHERE, ORDER BY, LIMIT | 10 |
| 2 | High-Value Inventory | ROOKIE | DISTINCT, BETWEEN, AND | 10 |
| 3 | Crowded Departments | EXPLORER | INNER JOIN, GROUP BY, HAVING | 10 |
| 4 | Unassigned Engineers | EXPLORER | LEFT JOIN, IS NULL | 10 |
| 5 | The Runner-Up Salary | MASTER | CTE, DENSE_RANK, subquery | 10 |
| 6 | Customer Category Filter | MASTER | JOIN, GROUP BY, HAVING, distinct concepts | 10 |

### Scoring

- Incorrect: 0 points
- Correct but not optimal: 5 points
- Correct and optimal: 10 points
- Maximum daily Query Quest score: 60 points

Hints are counted and may affect progress or future scoring logic. The current scoring implementation distinguishes correct/incorrect and optimal/standard solutions.

### Result Comparison

The evaluator:

- Matches column names without case sensitivity
- Converts numeric strings and BigInt values to numbers
- Supports NULL values
- Compares duplicates
- Either ignores or requires row order based on `orderMatters`
- Rejects truncated results
- Reports missing columns and row-count mismatches

---

## 12. Storage and Configuration

### Environment Variables

```env
PORT=5000
FRONTEND_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=pixel_quest

JWT_SECRET=replace_with_a_long_random_secret
ADMIN_PASSWORD=replace_with_a_secure_admin_password

QQ_DB_HOST=127.0.0.1
QQ_DB_PORT=3307
QQ_DB_USER=qq_executor
QQ_DB_PASSWORD=your_sandbox_password
```

The real `.env` file exists locally but must never be committed.

### Frontend Environment

```env
VITE_API_URL=http://localhost:5000/api
```

### Browser Storage

The frontend uses `localStorage` for:

- `pq_token` — JWT
- `pixelQuestUser` — currently formatted user object

Browser storage is not a database of record. The server must remain authoritative for tokens and scores.

---

## 13. Setup and Running

### Prerequisites

- Node.js and npm
- MySQL 8.0
- Docker Desktop for the optional sandbox container
- Git
- VS Code

### Frontend

```powershell
cd "E:\SHREYA\projects\DBMS proj"
npm install
npm run dev
```

Frontend: `http://localhost:5173`

### Backend

```powershell
cd "E:\SHREYA\projects\DBMS proj\backend"
npm install
npm run dev
```

Backend: `http://localhost:5000`

### Backend Tests

```powershell
cd "E:\SHREYA\projects\DBMS proj\backend"
npm test
```

### Frontend Production Build

```powershell
cd "E:\SHREYA\projects\DBMS proj"
npm run build
```

---

## 14. Verification Status

### Executed Verification

| Verification | Result |
|---|---|
| Backend test suite | 6/6 passed |
| Valid SQL parser tests | Passed |
| Dangerous SQL rejection tests | Passed |
| Result evaluation tests | Passed |
| Query scoring tests | Passed |
| Default mission tests | Passed |
| Authentication middleware tests | Passed |
| Frontend production build | Passed |

### Build Observation

Vite produced a bundle-size warning for the main JavaScript bundle. It does not prevent the build, but code splitting is recommended.

---

## 15. PostgreSQL/MySQL Migration State

### Active Implemented State

- Backend package uses `mysql2`
- Main database pool uses MySQL
- Backend SQL uses MySQL syntax
- SQL parser is configured for MySQL
- Query sandbox is MySQL 8.0
- Controllers use MySQL `ON DUPLICATE KEY UPDATE`
- Student/department leaderboards use MySQL-compatible SQL
- Legacy PostgreSQL scripts are retained under `backend/database/`

### Reference and Stale Material

- `database/init/01_schema.sql` is PostgreSQL, using `UUID`, `JSONB`, `TIMESTAMPTZ`, and `SERIAL`
- `database/docker-compose.yml` starts PostgreSQL 16
- `database/README.md` documents PostgreSQL setup
- `src/data/databaseSchema.js` describes a simplified four-table PostgreSQL ERD
- Some parts of the root README contain PostgreSQL/legacy instructions
- A MySQL 8.0 initialization script is available at backend/database/mysql_init.sql. It creates the seven application tables, indexes, primary keys and foreign-key relationships without inserting application data.

For current MySQL deployment, use the MySQL backend code and environment variables, and create the required MySQL tables separately or add a dedicated MySQL initialization script.

---

## 16. Known Gaps and Risks

1. The MySQL initialization script is available; fresh installations still require the appropriate seed data and environment configuration.
2. The active MySQL table names/columns are embedded in controllers and should be consolidated into migration files.
3. The PostgreSQL and MySQL documentation is mixed and may confuse setup.
4. The frontend ERD is stale compared with the expanded MySQL runtime model.
5. MySQL sandbox credentials and application credentials should be supplied only through environment variables.
6. The fallback admin password and JWT secret should not be relied on in production.
7. Student login is USN-only and may need stronger authentication for a real deployment.
8. The attempt table and challenge table field names need schema-level verification for MySQL compatibility.
9. A challenge deleted permanently may need explicit preservation/cleanup behavior for linked attempts and logs.
10. JSON error handling can be hardened across daily game and challenge payload parsing.
11. Frontend bundle splitting can improve initial load performance.
12. The project needs end-to-end database integration tests against real MySQL instances.
13. Docker sandbox setup and permissions need automated startup scripts.

---

## 17. Academic Database Project Explanation

### Functional Dependencies

- `department_code -> department_name`
- `usn -> department_code, role, password_hash`
- `game_session (usn, game_date, game_type) -> score, completed, details`
- `challenge id -> challenge configuration`
- `attempt (usn, challenge) -> submitted query and progress fields`

### Candidate Keys

- Department: `department_code`
- User: `usn`
- Daily game: `(game_date, game_type)` or `id`
- Game session: `(usn, game_date, game_type)`
- Query challenge: `id`
- Attempt: `(usn, challenge_id)`
- Execution log: `id`

### Key Design Concepts Demonstrated

- Primary and foreign keys
- Referential relationships
- One-to-many department/user and user/game-session relationships
- Unique constraints
- SQL joins
- Aggregation and ranking
- Stored JSON data
- Indexing
- Parameterized queries
- Prepared statements
- Temporary tables
- Query validation
- Progress and leaderboard computation

---

## 18. Recommended Next Improvements

1. Add a complete MySQL migration script for all application tables.
2. Add a Docker Compose setup for both the main MySQL database and the sandbox.
3. Synchronize the frontend ERD with the actual MySQL schema.
4. Remove PostgreSQL setup content from primary documentation or clearly label it legacy.
5. Add refresh-token support or shorter-lived authentication.
6. Add password or institution-identity verification for student accounts.
7. Add database integration tests and CI workflows.
8. Add foreign-key constraints and indexes to all MySQL tables.
9. Record schema versioning/migrations with a migration tool.
10. Add audit logging for administrator changes.
11. Add code splitting and lazy-loaded game routes.
12. Separate challenge history into immutable snapshots if challenge definitions are editable.

---

## 19. Final Assessment

Pixel Quest is a functional full-stack DBMS project with:

- React/Vite frontend
- Express REST backend
- MySQL main database integration
- Separate secure SQL execution sandbox
- JWT and admin authorization
- Daily game persistence
- Game-session scoring
- Query Quest SQL evaluation
- Student/department/Query Quest leaderboards
- Swagger API documentation
- Automated backend unit tests

The repository has strong implementation of authentication, SQL validation, sandbox isolation, result evaluation, scoring, and frontend integration. The highest-priority remaining engineering work is to consolidate database initialization and remove ambiguity between the legacy PostgreSQL design and the active MySQL implementation.
