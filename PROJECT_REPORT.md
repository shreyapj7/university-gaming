# Pixel Quest --- Complete Project Report

**Repository:** `shreyapj7/university-gaming`\
**Report date:** 3 December 2026\
**Application:** Retro university gaming platform\
**Primary purpose:** Gamified daily technical practice, SQL learning,
and competitive leaderboards

------------------------------------------------------------------------

## 1. Executive Summary

Pixel Quest is a full-stack university gaming application built with
React, Vite, Node.js, Express, and MySQL. Students authenticate with a
University Seat Number (USN), play daily games, earn points, solve SQL
challenges in Query Quest, track progress, and compete in student,
department, and Query Quest leaderboards.

Administrators can configure daily games and create, update, activate,
deactivate, or delete SQL challenges. Query Quest executes student
queries against isolated temporary tables in a separate MySQL sandbox,
preventing submissions from mutating application or system databases.

MySQL 8.0 is the active database system. The main application database
is `pixel_quest`; Query Quest uses the separate `query_quest_sandbox`
database. The backend uses `mysql2` and MySQL-compatible SQL.

## 2. Current Technology Stack

  ------------------------------------------------------------------------
  Layer                   Technology               Role
  ----------------------- ------------------------ -----------------------
  Frontend framework      React 19                 Interactive user
                                                   interface

  Build system            Vite 8                   Development server and
                                                   production builds

  Routing                 React Router DOM 7       Client-side navigation

  SQL editor              React CodeMirror +       SQL editing and syntax
                          `@codemirror/lang-sql`   highlighting

  Schema visualization    `@xyflow/react`          Interactive database
                                                   ERD

  Animation               GSAP and CSS             Page and retro-UI
                                                   effects

  Backend runtime         Node.js                  API and business logic

  Backend framework       Express 5                REST routes and
                                                   middleware

  Main database           MySQL 8.0                Users, game content,
                                                   sessions, and
                                                   challenges

  Database driver         `mysql2/promise`         Connection pooling and
                                                   parameterized SQL

  Authentication          JWT, bcryptjs            Tokens and admin
                                                   password hashing

  SQL parser              `node-sql-parser`        Parse and inspect
                                                   submitted SQL

  API documentation       Swagger UI Express       Interactive API docs

  Security middleware     CORS, Express JSON       Request control
                          limit, rate limiting     

  Development database    Docker + MySQL 8.0       Isolated Query Quest
                                                   sandbox

  Storage                 MySQL tables and JSON    Persistent application
                          columns                  data
  ------------------------------------------------------------------------

## 3. System Architecture

``` text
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
  |      - departments
  |      - users
  |      - daily_games
  |      - game_sessions
  |      - query_quest_challenges
  |      - query_quest_attempts
  |      - query_quest_execution_logs
  |
  +--> Query Quest Sandbox (`query_quest_sandbox`)
         - challenge-specific temporary tables
         - isolated SQL execution
```

The frontend calls the API through `VITE_API_URL`, which defaults to
`http://localhost:5000/api`. The JWT is stored in browser `localStorage`
as `pq_token`, while the formatted current user is stored as
`pixelQuestUser`.

## 4. Application Modules

### 4.1 Authentication

-   Students log in with a USN.
-   USNs beginning with `NNM` are parsed to obtain department, year, and
    roll number.
-   Unknown students are automatically created in the `users` table.
-   Supported department codes are `CS`, `AD`, `IS`, `EC`, `ME`, and
    `CV`.
-   Student tokens are valid for 24 hours.
-   Admin login uses a password and a bcrypt password hash.
-   JWT payload includes `usn`, `role`, and `isAdmin`.
-   Protected routes require `Authorization: Bearer <token>`.
-   Admin routes additionally require `isAdmin`.

### 4.2 Daily Games

The platform contains:

1.  Pixel Wordle
2.  Aptitude Blitz
3.  Tech Quest
4.  Word Scramble
5.  English Fluency
6.  Guess Output
7.  Query Quest

The frontend shows the player's points for the current date and whether
they have completed each game.

The backend can retrieve, store, and update daily game content. The
default configuration includes:

-   Wordle word: `FLAME`
-   Unscramble word: `REACT`
-   Five aptitude questions
-   Five technology questions
-   Five English fluency questions
-   Five JavaScript/Python/C++ output questions

### 4.3 Leaderboards

The platform exposes three views:

-   Student leaderboard aggregated from `game_sessions`
-   Department leaderboard aggregated by department
-   Query Quest leaderboard aggregated from attempt statistics

Student rankings use MySQL `DENSE_RANK()`. Department totals use
`SUM(score)`, and active-player counts count distinct users with
positive scores.

### 4.4 Database Schema Page

The frontend includes an interactive ERD page built with React Flow. It
supports zooming, entity lookup, relationship highlighting, groups, and
popups.

The ERD represents the seven tables used by the MySQL application
database:

1.  `departments`
2.  `users`
3.  `daily_games`
4.  `game_sessions`
5.  `query_quest_challenges`
6.  `query_quest_attempts`
7.  `query_quest_execution_logs`

### 4.5 Administration

Admin capabilities include:

-   Configure the daily word for Wordle
-   Configure the daily word for Unscramble
-   Configure five-question sets for aptitude, tech, fluency, and output
    games
-   Create Query Quest challenges
-   Edit challenge fields
-   Activate or deactivate challenges
-   Permanently delete challenges
-   Select challenge date, mission order, points, schema, seed data,
    expected output, hints, and explanation

## 5. Backend Structure

``` text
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

## 6. REST API

Base URL: `http://localhost:5000/api`

  -------------------------------------------------------------------------------------------
  Module            Method            Endpoint                              Authentication
  ----------------- ----------------- ------------------------------------- -----------------
  Status            GET               `/health`                             No

  Auth              POST              `/auth/login`                         No

  Auth              POST              `/auth/admin-login`                   No

  Auth              GET               `/auth/me`                            Student/Admin

  Games             GET               `/games/today`                        Student/Admin

  Games             GET               `/games/wordle`                       Student/Admin

  Games             POST              `/games/wordle/guess`                 Student/Admin

  Games             GET               `/games/quiz/:type`                   Student/Admin

  Games             POST              `/games/quiz/:type/submit`            Student/Admin

  Games             GET               `/games/unscramble`                   Student/Admin

  Games             POST              `/games/unscramble/submit`            Student/Admin

  Leaderboards      GET               `/leaderboard/students`               No

  Leaderboards      GET               `/leaderboard/departments`            No

  Query Quest       GET               `/query-quest/today`                  Student/Admin

  Query Quest       GET               `/query-quest/challenges/:id`         Student/Admin

  Query Quest       POST              `/query-quest/execute`                Student/Admin

  Query Quest       POST              `/query-quest/hint`                   Student/Admin

  Query Quest       GET               `/query-quest/progress`               Student/Admin

  Query Quest       GET               `/query-quest/leaderboard`            No

  Admin Games       POST              `/admin/games/:gameType`              Admin

  Admin Games       GET               `/admin/games/:gameType`              Admin

  Admin Query Quest GET               `/admin/query-quest/challenges`       Admin

  Admin Query Quest POST              `/admin/query-quest/challenges`       Admin

  Admin Query Quest PUT               `/admin/query-quest/challenges/:id`   Admin

  Admin Query Quest DELETE            `/admin/query-quest/challenges/:id`   Admin
  -------------------------------------------------------------------------------------------

Interactive Swagger UI is available at `http://localhost:5000/docs`,
with raw JSON at `/swagger.json`.

## 7. Authentication and Security

### JWT

-   Signed with `JWT_SECRET`.
-   A development fallback secret exists in code; production must
    configure a strong unique secret.
-   Expiration: 24 hours.
-   `verifyToken` checks a Bearer token and attaches the decoded
    identity to `req.user`.
-   `requireAdmin` checks `req.user.isAdmin`.

### Passwords

-   Admin passwords are hashed using bcrypt with 10 rounds.
-   The code provides fallback development credentials in source, so
    real deployment credentials must be supplied through environment
    variables.
-   Student login is USN-based and does not currently use a password.

### Request Protection

-   CORS is enabled and accepts the configured origin behavior.
-   JSON request payloads are limited to 256 KB.
-   Authentication endpoints are limited to 15 requests per 15 minutes.
-   Query execution has a dedicated rate limiter.
-   SQL submissions are limited to 4000 characters.
-   Query execution is configured with a five-second server-side maximum
    execution time.
-   Query output is limited to 100 rows.

### SQL Sandbox

Student SQL is validated before execution. Rejected operations include:

-   `INSERT`, `UPDATE`, `DELETE`
-   `DROP`, `ALTER`, `TRUNCATE`
-   `CREATE`, `GRANT`, `REVOKE`
-   Multiple statements
-   `SELECT INTO`
-   `INTO OUTFILE` and `INTO DUMPFILE`
-   `FOR UPDATE` and `FOR SHARE`
-   Session variables
-   Cross-schema/schema-qualified access
-   Access to `information_schema`, `pg_catalog`, and PostgreSQL-only
    functions
-   Long or abusive expressions

Only a single MySQL `SELECT` statement or a `WITH` statement based on
`SELECT` is accepted.

Challenge tables are created as MySQL temporary `InnoDB` tables. The
sandbox service validates identifiers, normalizes allowed column types,
inserts seed data using parameter placeholders, wraps the student query
in a bounded `LIMIT`, and closes/releases its connection afterward.

## 8. Storage Architecture

### 8.1 Main Database: `pixel_quest`

The active backend queries these seven application tables:

  -----------------------------------------------------------------------
  Table                               Purpose
  ----------------------------------- -----------------------------------
  `departments`                       Department codes and names

  `users`                             Student/admin identities and
                                      account metadata

  `daily_games`                       Daily configuration/content for all
                                      games

  `game_sessions`                     Student score, progress, and
                                      completion state

  `query_quest_challenges`            Admin-created SQL missions

  `query_quest_attempts`              Student submission history and
                                      mission completion

  `query_quest_execution_logs`        Execution status, duration, and
                                      error category
  -----------------------------------------------------------------------

### 8.2 `departments`

Expected fields:

-   `department_code` --- primary key
-   `department_name` --- unique human-readable department name

### 8.3 `users`

Expected fields:

-   `usn` --- primary key
-   `department_code` --- foreign key to departments
-   `academic_year`
-   `roll_no`
-   `role` --- `student` or `admin`
-   `password_hash`
-   `created_at`

The backend creates a student row automatically when a valid USN is used
for the first time.

### 8.4 `daily_games`

Active fields used by the backend:

-   `id`
-   `game_date`
-   `game_type`
-   `content`
-   `created_by`
-   `created_at`

`content` stores JSON data:

-   Wordle: `{ "word": "FLAME" }`
-   Unscramble: `{ "word": "REACT" }`
-   Quiz games: `{ "questions": [...] }`
-   Query Quest fallback: `{ "challenges": [...] }`

MySQL uses JSON storage, with a unique constraint on
`(game_date, game_type)` expected by the application logic.

### 8.5 `game_sessions`

Fields:

-   `id`
-   `usn`
-   `game_date`
-   `game_type`
-   `score`
-   `completed`
-   `details`
-   `completed_at`

`details` stores JSON such as Wordle guesses and results, quiz answers
and completion status, and Query Quest completed mission IDs and hints
used.

A logical unique key is `(usn, game_date, game_type)`, and insert/update
operations use MySQL `ON DUPLICATE KEY UPDATE`.

### 8.6 `query_quest_challenges`

Fields used by the backend:

-   `id`
-   `mission_order`
-   `title`
-   `description`
-   `difficulty`
-   `topic`
-   `scenario`
-   `schema_definition`
-   `seed_data`
-   `expected_output`
-   `challenge_date`
-   `points`
-   `is_active`
-   `hints`
-   `explanation`
-   `starter_query`

The challenge schema and seed data are JSON. Expected output, hints, and
explanations may be packed together by utility functions.

### 8.7 `query_quest_attempts`

Fields used by the active controller:

-   `usn`
-   `challenge_id`
-   `challenge_ref`
-   `submitted_query`
-   `is_correct`
-   `is_optimal`
-   `execution_time`
-   `attempts_count`
-   `hints_used`
-   `points_earned`
-   `completed_at`

The controller first converts a numeric challenge ID to `challenge_id`;
default mission IDs are stored as string references in `challenge_ref`
because they are not rows in the admin challenge table.

### 8.8 `query_quest_execution_logs`

Fields:

-   `usn`
-   `challenge_id`
-   `challenge_ref`
-   `submitted_query`
-   `execution_status`
-   `execution_duration`
-   `error_category`

These records provide submission audit and diagnostic information.

### 8.9 Query Quest Sandbox

Database name: `query_quest_sandbox`

Connection variables:

-   `QQ_DB_HOST`
-   `QQ_DB_PORT`
-   `QQ_DB_USER`
-   `QQ_DB_PASSWORD`

The sandbox runs separately from `pixel_quest`, creates
challenge-specific temporary tables, uses a limited connection pool,
applies `SET SESSION max_execution_time`, restricts return size to 100
rows, and does not persist temporary challenge tables after the
connection is closed.

The Docker configuration uses host port `3307` mapped to MySQL container
port `3306`.

## 9. Main Database Entity Relationships

``` text
departments 1 ----< users
users 1 ----< game_sessions
users 1 ----< query_quest_attempts
users 1 ----< query_quest_execution_logs
users 1 ----< daily_games (created_by)
query_quest_challenges 1 ----< query_quest_attempts
query_quest_challenges 1 ----< query_quest_execution_logs
```

Relationship rules:

-   Each user belongs to one department.
-   One user can have multiple game sessions.
-   One user can submit multiple Query Quest attempts.
-   One challenge can receive many attempts and logs.
-   Query Quest admin challenge deletion may require `ON DELETE CASCADE`
    or application-level handling for linked history.

### Normalization Notes

-   Departments are separated from users to avoid storing department
    names repeatedly.
-   USN and department codes act as stable identifiers.
-   Daily game data is separated from per-user progress.
-   JSON is used for flexible content and progress payloads.
-   Query execution history is stored separately from score/session
    state.

## 10. Query Quest Processing Flow

``` text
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

1.  Active `query_quest_challenges` for the current IST date
2.  Existing `daily_games` row with `game_type = queryquest`
3.  Six built-in default missions

## 11. Default Query Quest Missions

The built-in configuration contains six missions:

  --------------------------------------------------------------------------
               No. Title         Difficulty   Topic           Maximum Points
  ---------------- ------------- ------------ ------------- ----------------
                 1 The CS Honor  ROOKIE       SELECT,                     10
                   Roll                       WHERE, ORDER  
                                              BY, LIMIT     

                 2 High-Value    ROOKIE       DISTINCT,                   10
                   Inventory                  BETWEEN, AND  

                 3 Crowded       EXPLORER     INNER JOIN,                 10
                   Departments                GROUP BY,     
                                              HAVING        

                 4 Unassigned    EXPLORER     LEFT JOIN, IS               10
                   Engineers                  NULL          

                 5 The Runner-Up MASTER       CTE,                        10
                   Salary                     DENSE_RANK,   
                                              subquery      

                 6 Customer      MASTER       JOIN, GROUP                 10
                   Category                   BY, HAVING,   
                   Filter                     distinct      
                                              concepts      
  --------------------------------------------------------------------------

### Scoring

-   Incorrect: 0 points
-   Correct but not optimal: 5 points
-   Correct and optimal: 10 points
-   Maximum daily Query Quest score: 60 points

Hints are counted and may affect progress or scoring logic. The scoring
implementation distinguishes correct/incorrect and optimal/standard
solutions.

### Result Comparison

The evaluator matches column names without case sensitivity, converts
numeric strings and BigInt values to numbers, supports NULL values,
compares duplicates, handles row ordering according to `orderMatters`,
rejects truncated results, and reports missing columns and row-count
mismatches.

## 12. Storage and Configuration

### Environment Variables

``` env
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

``` env
VITE_API_URL=http://localhost:5000/api
```

### Browser Storage

The frontend uses `localStorage` for `pq_token` (JWT) and
`pixelQuestUser` (formatted user object). Browser storage is not a
database of record; the server remains authoritative for tokens and
scores.

## 13. Setup and Running

### Prerequisites

-   Node.js and npm
-   MySQL 8.0
-   Docker Desktop for the Query Quest sandbox
-   Git
-   VS Code

### Frontend

``` powershell
cd "E:\SHREYA\projects\DBMS proj"
npm install
npm run dev
```

Frontend: `http://localhost:5173`

### Backend

``` powershell
cd "E:\SHREYA\projects\DBMS proj\backend"
npm install
npm run dev
```

Backend: `http://localhost:5000`

### API Documentation

Open `http://localhost:5000/docs`.

### Backend Tests

``` powershell
cd "E:\SHREYA\projects\DBMS proj\backend"
npm test
```

### Frontend Production Build

``` powershell
cd "E:\SHREYA\projects\DBMS proj"
npm run build
```

## 14. Verification Status

### Executed Verification

  -----------------------------------------------------------------------
  Verification                        Result
  ----------------------------------- -----------------------------------
  Backend test suite                  6/6 passed

  Valid SQL parser tests              Passed

  Dangerous SQL rejection tests       Passed

  Result evaluation tests             Passed

  Query scoring tests                 Passed

  Default mission tests               Passed

  Authentication middleware tests     Passed

  Frontend production build           Passed

  Backend server startup              Passed

  Frontend development server startup Passed

  Swagger UI                          Loaded successfully

  Student dashboard                   Manually checked

  Games and leaderboards              Manually checked

  Query Quest challenge and query     Manually checked
  execution                           

  Admin dashboard and challenge       Manually checked
  management                          

  MySQL application tables            All 7 tables present; count queries
                                      executed
  -----------------------------------------------------------------------

### Build Observation

Vite produced a bundle-size warning for the main JavaScript bundle. It
does not prevent the build, but code splitting is recommended.

## 15. Database Implementation

### Active MySQL Implementation

Pixel Quest uses MySQL 8.0 as its database system.

-   The backend package uses `mysql2`.
-   The main database connection pool connects to `pixel_quest`.
-   The application uses MySQL-compatible SQL statements.
-   The SQL parser is configured for MySQL.
-   Query Quest uses a separate MySQL sandbox database named
    `query_quest_sandbox`.
-   Controllers use MySQL `ON DUPLICATE KEY UPDATE` where required.
-   Student and department leaderboards use MySQL-compatible SQL.
-   The main application database contains seven tables: `departments`,
    `users`, `daily_games`, `game_sessions`, `query_quest_challenges`,
    `query_quest_attempts`, and `query_quest_execution_logs`.

The current project is documented and presented as a MySQL-based
application. Obsolete PostgreSQL setup references have been removed from
the active project documentation and setup instructions.

## 16. Known Gaps and Risks

1.  Fresh installations require the MySQL databases and required tables
    to be created and configured before the application can run.
2.  The active MySQL table names and columns are used by the controllers
    and should be maintained through versioned migration scripts.
3.  The main application database and Query Quest sandbox credentials
    must be supplied through environment variables.
4.  The fallback admin password and JWT secret should not be relied on
    in production.
5.  Student login is USN-only and may need stronger authentication for a
    real deployment.
6.  A challenge deleted permanently may need explicit preservation or
    cleanup behavior for linked attempts and logs.
7.  JSON error handling can be hardened across daily game and challenge
    payload parsing.
8.  Frontend bundle splitting can improve initial load performance.
9.  The project can be strengthened with end-to-end database integration
    tests against real MySQL instances.
10. Docker sandbox setup and permissions can be made more repeatable
    with automated startup scripts.

## 17. Academic Database Project Explanation

### Functional Dependencies

-   `department_code -> department_name`
-   `usn -> department_code, role, password_hash`
-   `game_session (usn, game_date, game_type) -> score, completed, details`
-   `challenge id -> challenge configuration`
-   `attempt (usn, challenge) -> submitted query and progress fields`

### Candidate Keys

-   Department: `department_code`
-   User: `usn`
-   Daily game: `(game_date, game_type)` or `id`
-   Game session: `(usn, game_date, game_type)`
-   Query challenge: `id`
-   Attempt: `(usn, challenge_id)`
-   Execution log: `id`

### Key Design Concepts Demonstrated

-   Primary and foreign keys
-   Referential relationships
-   One-to-many department/user and user/game-session relationships
-   Unique constraints
-   SQL joins
-   Aggregation and ranking
-   Stored JSON data
-   Indexing
-   Parameterized queries
-   Prepared statements
-   Temporary tables
-   Query validation
-   Progress and leaderboard computation

## 18. Recommended Next Improvements

1.  Add and maintain a complete MySQL migration script for all
    application tables.
2.  Add a Docker Compose setup for both the main MySQL database and the
    sandbox.
3.  Keep the frontend ERD synchronized with the actual MySQL schema.
4.  Add refresh-token support or shorter-lived authentication.
5.  Add password or institution-identity verification for student
    accounts.
6.  Add database integration tests and CI workflows.
7.  Review foreign-key constraints and indexes across all MySQL tables.
8.  Record schema versioning with a migration tool.
9.  Add audit logging for administrator changes.
10. Add code splitting and lazy-loaded game routes.
11. Separate challenge history into immutable snapshots if challenge
    definitions are editable.

## 19. Final Assessment

Pixel Quest is a functional full-stack DBMS project with:

-   React/Vite frontend
-   Express REST backend
-   MySQL main database integration
-   Separate Query Quest SQL execution sandbox
-   JWT and admin authorization
-   Daily game persistence
-   Game-session scoring
-   Query Quest SQL evaluation
-   Student, department, and Query Quest leaderboards
-   Swagger API documentation
-   Automated backend unit tests

The project demonstrates database design and implementation alongside
full-stack application development. Its key features include
authentication, SQL validation, sandboxed query execution, result
evaluation, scoring, persistent game progress, and leaderboard
generation. The next engineering priorities are to maintain reliable
MySQL initialization and migration scripts, keep the ERD synchronized
with the live schema, and strengthen integration testing and deployment
configuration.
