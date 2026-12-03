# Pixel Quest — Competitive Student Gaming Platform

Pixel Quest is a full-stack, browser-based gaming and learning platform designed for college students. It transforms everyday academic practice into friendly competition through daily mini-games, student and department leaderboards, and **Query Quest**, an interactive SQL challenge module.

The platform identifies students through their University Seat Number (USN), associates them with their respective departments, tracks their game activity and scores, and displays individual and department-level rankings. Its retro 8-bit visual style creates an engaging arcade-inspired experience.

| Component | Technology |
|---|---|
| Frontend | React + Vite |
| Backend | Node.js + Express |
| Main Database | MySQL 8.0 |
| Query Quest Sandbox | Separate MySQL database |
| Database Driver | mysql2 |
| Authentication | JWT |

---

## Contents

- Features
- Technology Stack
- System Architecture
- Database Design
- Query Quest
- Project Structure
- Prerequisites
- Run Locally
- Environment Configuration
- API Overview
- Testing and Verification
- Security Notes
- Team and Academic Context
- Contributors
- Future Improvements

---

## Features

### Student Experience

- **USN-based sign-in:** Students sign in using their USN, which is associated with their department and academic details.
- **Daily mini-games:** Six interactive games provide short learning activities:
  1. Wordle
  2. Aptitude Blitz
  3. Tech Quest Quiz
  4. Unscramble
  5. English Fluency
  6. Guess Output
- **Score tracking:** Game scores and completion details are stored in the database.
- **Student leaderboard:** Students can compare their accumulated scores.
- **Department leaderboard:** Scores are aggregated to display department-level standings.
- **Query Quest:** Students solve SQL missions in an isolated practice environment, receive feedback, and earn points.
- **Progress tracking:** Query Quest records correctness, optimality, attempts, hints used, execution duration, and points earned.

### Administration

- Admin authentication and protected administrative routes.
- Query Quest challenge management.
- Ability to create, view, update, deactivate, and delete challenge records.
- Daily game and challenge content management through the backend.

### User Interface

- Responsive React interface with a retro pixel-art and arcade visual identity.
- Dedicated sections for games, leaderboards, and Query Quest.
- Interactive database schema visualization.
- Frontend communicates with the Express API for application data and persistence.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, HTML, CSS |
| Backend | Node.js, Express.js |
| Main Database | MySQL 8.0 |
| Query Execution | Isolated MySQL sandbox |
| Database Access | mysql2 |
| Authentication | JSON Web Tokens (JWT) |
| Password Hashing | bcryptjs |
| API Documentation | Swagger UI / OpenAPI |
| Development Tools | npm, Git, Docker, MySQL Workbench |

---

## System Architecture

```text
                 ┌───────────────────────────┐
                 │       Student / Admin     │
                 └─────────────┬─────────────┘
                               │
                               ▼
                 ┌───────────────────────────┐
                 │       React + Vite        │
                 │ Games · Leaderboards      │
                 │ Query Quest · Admin       │
                 └─────────────┬─────────────┘
                               │ HTTP / JSON
                               ▼
                 ┌───────────────────────────┐
                 │      Express REST API     │
                 │ Authentication            │
                 │ Games · Scores            │
                 │ Leaderboards · Query Quest│
                 └─────────────┬─────────────┘
                               │
                 ┌─────────────┴─────────────┐
                 ▼                           ▼
       ┌────────────────────┐     ┌─────────────────────┐
       │     MySQL 8.0      │     │   MySQL Sandbox     │
       │   pixel_quest      │     │ query_quest_sandbox │
       │ Main application   │     │ Isolated SQL        │
       │ data and scores    │     │ execution           │
       └────────────────────┘     └─────────────────────┘
```

The React application communicates with the backend through API services. Express handles authentication, validation, game logic, score persistence, leaderboard queries, and Query Quest operations.

The main MySQL database stores persistent application data. Query Quest uses a separate MySQL sandbox so student-submitted practice queries are isolated from the main application database.

---

## Database Design

The main application database is named `pixel_quest` and contains seven tables.

| Table | Purpose |
|---|---|
| `departments` | Stores department codes and department names. |
| `users` | Stores student and administrator accounts, department association, and authentication details. |
| `daily_games` | Stores daily game content and creator information. |
| `game_sessions` | Stores student game scores, completion status, and game details. |
| `query_quest_challenges` | Stores SQL mission definitions, schemas, seed data, expected results, hints, and explanations. |
| `query_quest_attempts` | Stores submitted SQL queries, correctness, optimality, attempts, hints, and points earned. |
| `query_quest_execution_logs` | Stores SQL execution outcomes, durations, and error categories. |

### Main Relationships

- One department can have multiple users.
- One user can have multiple game sessions.
- An administrator can create multiple daily game records.
- One user can submit multiple Query Quest attempts.
- One challenge can receive multiple attempts.
- Users and challenges can be associated with multiple execution logs.

The interactive database schema page presents the seven-table MySQL design and its relationships.

---

## Query Quest

Query Quest is the SQL-learning module within Pixel Quest. It presents students with practical database scenarios and asks them to write SQL queries to retrieve the required results.

### Mission Workflow

1. The frontend requests the day's SQL missions from the backend.
2. The student reads the scenario, table definitions, and available hints.
3. The student writes a SQL query in the editor and submits it.
4. The backend validates the submitted SQL and executes it in the isolated Query Quest environment.
5. The returned result is evaluated against the mission's expected output.
6. The student receives feedback and earns points when the solution meets the mission requirements.
7. Attempt and execution information is recorded for progress tracking and leaderboard calculations.

### Query Safety

Query Quest is intended for read-only SQL practice.

The backend validates submitted statements and rejects unsafe or mutating statements, multiple statements, and disallowed operations.

Student queries must execute in the isolated sandbox and must not access the main Pixel Quest application database.

---

## Project Structure

```text
university-gaming/
│
├── backend/
│   ├── config/                 # Database and application configuration
│   ├── controllers/            # API request handlers
│   ├── database/               # Database-related files
│   ├── middleware/             # Authentication and request middleware
│   ├── routes/                 # Express API routes
│   ├── services/               # SQL execution and application services
│   ├── tests/                  # Backend tests
│   ├── utils/                  # Shared utilities
│   ├── .env.example             # Environment variable template
│   ├── package.json
│   └── server.js               # Express application entry point
│
├── src/
│   ├── components/             # Reusable React components
│   ├── pages/                  # Application pages
│   ├── services/
│   │   └── api.js              # Frontend API client
│   └── ...                     # Styles, assets, hooks, and app code
│
├── database/
│   ├── queries/                # SQL reference queries
│   └── README.md               # Database documentation
│
├── README.md
└── package.json                # Frontend package configuration
```

---

## Prerequisites

Install or prepare the following:

- Node.js (LTS recommended) and npm.
- MySQL Server 8.0 for the main application database.
- Docker Desktop for the isolated Query Quest sandbox.
- Git.
- Visual Studio Code or another code editor.
- MySQL Workbench (recommended for database management).

Check Node.js and npm:

```powershell
node --version
npm --version
```

---

## Run Locally

### 1. Clone the Repository

```powershell
git clone https://github.com/shreyapj7/university-gaming.git
cd university-gaming
```

### 2. Prepare the Main MySQL Database

1. Start MySQL Server 8.0.
2. Create the database named `pixel_quest` if it does not already exist.
3. Ensure the seven application tables are present.
4. Configure the required database credentials in the backend environment file.

**Important:** Do not run destructive schema or reset commands against a database containing existing application data.

### 3. Configure the Backend

Open a terminal in the backend directory:

```powershell
cd backend
```

Install dependencies:

```powershell
npm install
```

Create a local `.env` file using `.env.example` as a reference. Configure the MySQL connection, authentication settings, and Query Quest sandbox connection.

Do not commit `.env` or share its secrets.

Start the backend:

```powershell
npm run dev
```

Backend:

`http://localhost:5000`

Swagger API documentation:

`http://localhost:5000/docs`

### 4. Start the Frontend

Open a second terminal at the repository root:

```powershell
npm install
npm run dev
```

Frontend:

`http://localhost:5173`

The frontend API client supports the `VITE_API_URL` environment variable. Its local default is:

```text
http://localhost:5000/api
```

---

## Environment Configuration

The backend reads configuration from environment variables. Use `backend/.env.example` as the source of truth for the exact variable names.

Typical configuration includes:

- Main MySQL host, port, database name, username, and password.
- JWT signing secret.
- Admin authentication configuration.
- Query Quest sandbox host, port, username, and password.
- Frontend origin and CORS configuration.
- Backend port.

The frontend can use:

```env
VITE_API_URL=http://localhost:5000/api
```

Never commit real credentials, passwords, or production secrets.

---

## API Overview

The backend exposes REST endpoints under `/api`.

| Area | Example Endpoints | Purpose |
|---|---|---|
| Health | `GET /api/health` | Checks backend availability. |
| Authentication | `POST /api/auth/login`, `POST /api/auth/admin-login`, `GET /api/auth/me` | Student/admin authentication and current-user details. |
| Student Leaderboard | `GET /api/leaderboard/students` | Ranked student scores. |
| Department Leaderboard | `GET /api/leaderboard/departments` | Department standings. |
| Games | `GET /api/games/today` | Daily game status and content. |
| Wordle | `GET /api/games/wordle`, `POST /api/games/wordle/guess` | Retrieve the Wordle game and submit a guess. |
| Unscramble | `GET /api/games/unscramble`, `POST /api/games/unscramble/submit` | Retrieve and submit the Unscramble game. |
| Quizzes | `GET /api/games/quiz/:type`, `POST /api/games/quiz/:type/submit` | Retrieve quiz questions and submit answers. |
| Query Quest | `GET /api/query-quest/today`, `POST /api/query-quest/execute`, `POST /api/query-quest/hint`, `GET /api/query-quest/progress`, `GET /api/query-quest/leaderboard` | Retrieve missions, execute SQL, request hints, and view progress and standings. |

The complete interactive API specification is available through Swagger UI at `/docs` while the backend is running.

---

## Testing and Verification

The backend test suite includes checks for:

- Valid read-only SQL statements, including supported `SELECT`, joins, CTEs, and window-query patterns.
- Rejection of unsafe SQL, mutating statements, and multiple statements.
- Query result evaluation.
- Query Quest scoring and optimality.
- Default mission definitions.
- Authentication middleware.

Run backend tests from the backend directory:

```powershell
npm test
```

Run a frontend production build from the repository root:

```powershell
npm run build
```

Previous recorded verification included six passing backend test groups and a successful frontend production build. Run the commands above again to verify the current cleaned-up version.

---

## Security Notes

- Keep `.env` files and credentials out of Git.
- Use a strong JWT secret in every non-local environment.
- Never expose database credentials in frontend code.
- Configure CORS to allow only required frontend origins.
- Keep the Query Quest execution database separate from the main application database.
- Restrict student SQL to validated, read-only operations.
- Do not execute student-submitted SQL using a privileged application database account.
- Review default admin configuration before deployment.
- Use approved student data only with appropriate authorization.

---

## Team and Academic Context

Pixel Quest was developed as a collaborative academic project for the Department of Artificial Intelligence & Data Science at NMAM Institute of Technology (NMAMIT).

The project combines frontend interface development, REST API design, relational database management, authentication, SQL execution and validation, and score-based gamification.

It demonstrates how a database-backed web application can support student engagement, learning, and friendly competition.

---

## Contributors

- Liesel Doreen Dsouza
- Shreya P J
- Shreya S Salian
- Sunidhi S

---

## Future Improvements

Potential next steps include:

- Complete and document a repeatable production deployment.
- Add a versioned database migration workflow.
- Expand automated API and end-to-end integration tests.
- Review production authentication and administrator account management.
- Improve operational logging, monitoring, and backup procedures.
- Keep API documentation and database diagrams synchronized with the active MySQL schema.
- Add a student-facing attempt-history view if included in the intended product scope.

---

**Pixel Quest — Learn, Play, Compete.**