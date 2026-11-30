# ⚔️ Pixel Quest

### A Retro Gaming Platform for University Students

Pixel Quest is a retro pixel-art themed web application designed for university students to play daily games, practise technical skills, earn points, and compete through individual and departmental leaderboards.

The platform combines an interactive gaming experience with a backend-powered database system for student authentication, game management, SQL challenges, score tracking, and performance analytics.

---

## 1. Project Overview

Pixel Quest aims to make learning and campus engagement more interactive through gamification.

Students can log in using their University Seat Number (USN), participate in daily games, solve SQL challenges, earn points, and compete with other students.

Administrators can manage challenges and monitor game content.

### Main Objectives

- Provide an engaging gaming platform for university students.
- Encourage technical learning through interactive challenges.
- Track student participation, scores, and progress.
- Provide individual and department-level leaderboards.
- Maintain persistent application data using MySQL.
- Provide a secure environment for executing student SQL queries.

---

## 2. Features

### Student Features

- USN-based student authentication.
- Student profile and department information.
- Daily games and interactive challenges.
- Query Quest SQL practice environment.
- Hints and explanations for SQL challenges.
- Score calculation and progress tracking.
- Individual student leaderboard.
- Department leaderboard.

### Gaming Features

The project includes:

- **Wordle:** A word-guessing game.
- **Aptitude Blitz:** Interactive aptitude challenges.
- **Tech Quizzes:** Technical knowledge quizzes.
- **Query Quest:** SQL-based challenges involving SELECT, filtering, joins, grouping, subqueries, and other SQL concepts.

### Admin Features

- Admin authentication.
- Daily game and challenge management.
- Query Quest challenge creation, editing, and deletion.
- Configuration of challenge difficulty, schema, sample data, hints, and expected results.

---

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML, CSS |
| Build Tool | Vite |
| Routing | React Router DOM |
| SQL Editor | CodeMirror |
| Animations | GSAP, CSS |
| Backend | Node.js, Express.js |
| Database | MySQL 8.0 |
| Database Driver | mysql2 |
| Authentication | JWT, bcryptjs |
| SQL Validation | node-sql-parser |
| API Documentation | Swagger UI |
| Containerization | Docker |
| Development Tools | VS Code, MySQL Workbench, Git, GitHub |

---

## 4. Project Architecture

Pixel Quest follows a frontend-backend-database architecture.

```text
                    PIXEL QUEST
                         |
              React + Vite Frontend
                         |
                  HTTP / REST API
                         |
                  Node.js Backend
                      Express
                         |
          +--------------+--------------+
          |              |              |
       Auth API       Games API     Query Quest API
          |              |              |
          +--------------+--------------+
                         |
                   MySQL 8.0
                         |
              +----------+----------+
              |                     |
          pixel_quest         query_quest_sandbox
          Port 3306              Port 3307
          Main Database        SQL Execution
```

### Main Database

`pixel_quest`

Stores application information, including student records, departments, game sessions, challenges, attempts, and execution logs.

### Query Quest Sandbox

`query_quest_sandbox`

A separate MySQL database used for executing student SQL queries against temporary challenge tables.

The sandbox separates student practice queries from the main application database.

---

## 5. Database Design

The main application database contains seven tables.

Database name: `pixel_quest`

| Table | Purpose |
|---|---|
| `users` | Stores student and admin account information. |
| `departments` | Stores department details. |
| `daily_games` | Stores daily game content and configurations. |
| `game_sessions` | Stores student game sessions, scores, and progress. |
| `query_quest_challenges` | Stores admin-created SQL challenges. |
| `query_quest_attempts` | Stores student SQL attempt information. |
| `query_quest_execution_logs` | Stores SQL execution records and related details. |

### Database Relationships

- A student belongs to a department.
- A student can have multiple game sessions.
- Daily games contain game content and configurations.
- Query Quest challenges define the SQL tasks students must solve.
- Query Quest attempts and execution logs are intended to maintain student submission and execution history.

### Leaderboards

Leaderboards are calculated using student and game-session data.

They do not currently require a separate leaderboard table.

---

## 6. Query Quest Architecture

Query Quest is an interactive SQL learning game.

Students receive a challenge, inspect its schema and sample data, write an SQL query, execute it, and receive feedback based on the returned results.

### Query Execution Flow

1. Student selects a challenge.
2. Backend retrieves the challenge details.
3. Student submits an SQL query.
4. Backend validates the submitted SQL.
5. The query executes in the isolated MySQL sandbox.
6. The returned output is compared with the expected result.
7. The scoring system calculates points.
8. Student progress is saved in the main database.

### SQL Sandbox

The sandbox uses MySQL 8.0 in Docker.

- Database: `query_quest_sandbox`
- Port: `3307`
- Database driver: `mysql2`

The sandbox is configured with a restricted database account and read-only query permissions, with temporary-table support for challenge execution.

SQL validation includes restrictions on:

- INSERT, UPDATE and DELETE.
- DROP, ALTER and TRUNCATE.
- Multiple SQL statements.
- Cross-database access.
- File output operations.
- Row locking.
- Restricted functions and session-variable access.

Only permitted read-only SELECT queries are accepted.

### Scoring System

The Query Quest scoring system supports:

- 10 points for an optimal solution.
- 5 points for a standard correct solution.
- 0 points for an incorrect solution.

Hints can reduce the points awarded.

The default daily mission configuration contains six missions, with a maximum possible score of 60 points.

---

## 7. PostgreSQL to MySQL Migration

An important development phase of this project involved migrating the backend database from PostgreSQL to MySQL 8.0.

The migration is being developed on the `mysql-migration` Git branch.

### Changes Completed So Far

**Database and Dependencies**

- Replaced the PostgreSQL database driver with `mysql2`.
- Removed PostgreSQL-specific packages that were no longer needed.
- Configured a MySQL connection pool.
- Added a MySQL database query wrapper.
- Configured the main MySQL database.
- Configured the separate Query Quest MySQL sandbox.

**Backend Migration**

- Updated database configuration.
- Migrated authentication-related database operations.
- Migrated game controllers.
- Migrated leaderboard controllers.
- Migrated admin functionality.
- Migrated Query Quest controllers.
- Updated SQL queries to use MySQL-compatible syntax.
- Updated challenge metadata handling.
- Updated SQL execution and validation services.

**Query Quest Improvements**

- Implemented MySQL-based sandbox execution.
- Added SQL query validation using `node-sql-parser`.
- Added restrictions for dangerous SQL statements and functions.
- Updated result evaluation to support numeric formatting and column casing.
- Updated scoring and default mission configuration.
- Updated challenge creation and management APIs.

**Documentation and Configuration**

- Updated Swagger API documentation.
- Updated backend metadata to identify MySQL 8.0.
- Preserved original PostgreSQL migration scripts as legacy references.

### Migration Verification

The following checks have been performed:

| Verification | Result |
|---|---|
| Main MySQL connection | Successful |
| Query Quest sandbox connection | Successful |
| MySQL server version | 8.0.46 |
| Admin challenge creation | Tested |
| Student challenge retrieval | Tested |
| SQL sandbox execution | Tested |
| SQL result evaluation | Tested |
| Backend automated tests | 6/6 passed |

The migration is still undergoing final persistence, security, and full application verification.

---

## 8. Repository Structure

```text
university-gaming/
│
├── backend/
│   ├── config/
│   │   └── db.js
│   │
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── adminQueryQuestController.js
│   │   ├── authController.js
│   │   ├── gamesController.js
│   │   ├── leaderboardController.js
│   │   └── queryQuestController.js
│   │
│   ├── database/
│   │   ├── migration_postgresql_legacy.sql
│   │   └── query_quest_postgresql_legacy.sql
│   │
│   ├── routes/
│   │
│   ├── services/
│   │   ├── queryEvaluationService.js
│   │   ├── queryScoringService.js
│   │   ├── sqlExecutionService.js
│   │   └── sqlValidationService.js
│   │
│   ├── tests/
│   │   └── queryQuest.test.js
│   │
│   ├── utils/
│   │   ├── queryQuestDefaults.js
│   │   └── queryQuestMeta.js
│   │
│   ├── server.js
│   ├── swagger.json
│   ├── package.json
│   └── .env.example
│
├── database/
│
├── public/
├── src/
├── index.html
├── package.json
├── vite.config.js
└── README.md
```

---

## 9. Installation and Setup

### Prerequisites

Install the following:

- Node.js and npm.
- MySQL Server 8.0.
- MySQL Workbench 8.0.
- Docker Desktop.
- Git.
- VS Code.

### Clone the Repository

```bash
git clone https://github.com/shreyapj7/university-gaming.git

cd university-gaming
```

### Frontend Setup

From the repository root:

```bash
npm install
npm run dev
```

Frontend development URL:

```text
http://localhost:5173
```

### Backend Setup

Open another terminal:

```bash
cd backend

npm install
```

Create a `.env` file inside the backend folder.

Use the following template and replace the placeholders with your own local configuration:

```env
PORT=5000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=pixel_quest

JWT_SECRET=replace_with_a_long_random_secret
ADMIN_PASSWORD=replace_with_a_secure_admin_password

QQ_DB_HOST=127.0.0.1
QQ_DB_PORT=3307
QQ_DB_USER=your_sandbox_user
QQ_DB_PASSWORD=your_sandbox_password
```

Never commit the real `.env` file to GitHub.

Start the backend:

```bash
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

### API Documentation

Swagger UI:

```text
http://localhost:5000/docs
```

Health endpoint:

```text
http://localhost:5000/api/health
```

---

## 10. Docker — Query Quest Sandbox

The Query Quest sandbox uses a separate MySQL Docker container.

The configured container is:

```text
Container: query-quest-mysql
Image: mysql:8.0
Host Port: 3307
Container Port: 3306
Database: query_quest_sandbox
```

Check running containers:

```bash
docker ps
```

Check container logs:

```bash
docker logs query-quest-mysql
```

The sandbox must be running before testing Query Quest SQL execution.

Do not expose the sandbox database publicly.

---

## 11. Testing

Run the backend test suite:

```bash
cd backend

npm test
```

The current automated tests cover:

- Valid SQL query acceptance.
- Dangerous SQL query rejection.
- Multi-statement and cross-schema restrictions.
- Query result evaluation.
- Numeric formatting and column casing.
- Optimality scoring.
- Default mission configuration.
- Authentication middleware.

Latest recorded test result:

```text
Tests: 6
Passed: 6
Failed: 0
```

Additional manual verification has been performed using MySQL Workbench and Swagger.

---

## 12. Working with MySQL Workbench

Connect to the local MySQL Server instance.

Check databases:

```sql
SHOW DATABASES;
```

Select the main application database:

```sql
USE pixel_quest;
```

View tables:

```sql
SHOW TABLES;
```

Inspect student records:

```sql
SELECT * FROM users;
```

Inspect game sessions:

```sql
SELECT * FROM game_sessions;
```

Inspect Query Quest challenges:

```sql
SELECT * FROM query_quest_challenges;
```

Inspect attempts:

```sql
SELECT * FROM query_quest_attempts;
```

Inspect execution logs:

```sql
SELECT * FROM query_quest_execution_logs;
```

MySQL Workbench can also be used to demonstrate SQL operations such as SELECT, INSERT, UPDATE, DELETE, JOIN, GROUP BY, and ORDER BY.

Always use test records when demonstrating data modification.

---

## 13. API Modules

The backend is organized into the following API modules:

| Module | Base Route | Responsibility |
|---|---|---|
| Authentication | `/api/auth` | Student and admin authentication |
| Games | `/api/games` | Daily games and game activity |
| Leaderboards | `/api/leaderboard` | Student and department rankings |
| Admin | `/api/admin` | Administrative functionality |
| Query Quest | `/api/query-quest` | SQL challenges, execution, hints and progress |
| Admin Query Quest | `/api/admin/query-quest` | Challenge management |

Detailed request and response specifications are available in Swagger.

---

## 14. Git Workflow and Collaboration

The project repository is:

https://github.com/shreyapj7/university-gaming

The MySQL migration work is maintained in:

```text
mysql-migration
```

### Recommended Contribution Workflow

Create a separate branch for each contribution:

```bash
git switch -c feature/your-feature-name
```

Check changes:

```bash
git status
```

Stage and commit:

```bash
git add .
git commit -m "Describe your changes"
```

Push your branch:

```bash
git push -u origin feature/your-feature-name
```

Create a Pull Request on GitHub after testing.

Avoid committing directly to the shared `main` branch.

Never commit `.env`, database passwords, JWT secrets, or other credentials.

---

## 15. Current Development Status

### Completed and Verified

- Main MySQL database connection.
- Query Quest sandbox connection.
- Core PostgreSQL-to-MySQL backend migration.
- Admin challenge creation and retrieval.
- Student challenge loading.
- SQL execution in the sandbox.
- SQL validation and result evaluation.
- Scoring logic and default mission configuration.
- Six automated backend tests passing.

### Remaining Development Tasks

- Complete persistence implementation for Query Quest attempts and execution logs.
- Verify score and completion consistency in `game_sessions`.
- Verify hints, attempts, and progress persistence.
- Verify all existing game modules against MySQL.
- Verify student and department leaderboards.
- Complete frontend-backend integration testing for all features.
- Update remaining PostgreSQL branding in the frontend.
- Perform final database security and validation checks.
- Complete end-to-end testing.
- Review the final migration and prepare it for merging into the main branch.

---

## 16. Future Scope

Potential improvements include:

- Detailed student performance analytics.
- Advanced SQL challenge categories.
- More interactive daily games.
- Admin analytics dashboard.
- Improved leaderboard statistics.
- Additional security and monitoring features.
- Production deployment.

---

## 17. Contributors

Developed collaboratively as a university DBMS project.

**Repository:** https://github.com/shreyapj7/university-gaming

---

### Pixel Quest

**Play. Learn. Compete. Level Up.**

A university gaming platform built to make learning more interactive through technology and gamification.
