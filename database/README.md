# Pixel Quest — MySQL Database Documentation

This directory contains database-related documentation and SQL reference material for Pixel Quest.

Pixel Quest uses **MySQL 8.0** for its main application database and a separate MySQL database for isolated SQL execution in Query Quest.

## 1. Database Architecture

The application uses two independent MySQL databases.

| Database | Purpose |
|---|---|
| `pixel_quest` | Main application data, users, games, scores, and challenges |
| `query_quest_sandbox` | Isolated environment for executing student SQL challenges |

The Node.js backend uses the `mysql2/promise` driver and connection pooling.

## 2. Main Application Database

Database name: `pixel_quest`

The main database contains seven tables:

| Table | Description |
|---|---|
| `departments` | Stores academic department information |
| `users` | Stores student and administrator accounts |
| `daily_games` | Stores daily game content |
| `game_sessions` | Stores student game sessions and scores |
| `query_quest_challenges` | Stores SQL challenge definitions and expected results |
| `query_quest_attempts` | Stores student SQL submissions and scoring information |
| `query_quest_execution_logs` | Stores SQL execution outcomes and error information |

### Main Relationships

- `departments.department_code` references `users.department_code`.
- `users.usn` is referenced by `daily_games.created_by`.
- `users.usn` is referenced by `game_sessions.usn`.
- `users.usn` is referenced by `query_quest_attempts.usn`.
- `query_quest_challenges.id` is referenced by `query_quest_attempts.challenge_id`.
- `users.usn` is referenced by `query_quest_execution_logs.usn`.
- `query_quest_challenges.id` is referenced by `query_quest_execution_logs.challenge_id`.

## 3. Query Quest Sandbox

Database name: `query_quest_sandbox`

Query Quest allows students to practise SQL using predefined challenges.

The sandbox is kept separate from the main application database.

### Execution Workflow

1. A student selects a SQL challenge.
2. The frontend submits the SQL query to the backend.
3. The backend validates the submitted statement.
4. The query is executed against the isolated MySQL sandbox.
5. The result is compared with the expected output.
6. The backend evaluates the submission and awards points where applicable.
7. Attempt and execution information is recorded in the main application database.

### Security

- Only permitted read-only SQL operations are accepted.
- Unsafe and mutating SQL statements are rejected.
- Multiple SQL statements are not permitted.
- Student-submitted queries must not execute against the main application database.
- Sandbox credentials must remain private and must not be exposed in frontend code.

## 4. Backend Database Configuration

The backend uses environment variables for database connections.

The main database configuration uses:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=pixel_quest
```

Query Quest uses a separate connection configuration:

```env
QQ_DB_HOST=127.0.0.1
QQ_DB_PORT=3307
QQ_DB_USER=qq_executor
QQ_DB_PASSWORD=your_sandbox_password
```

These are example values. Use the actual settings in your local `backend/.env` file and `backend/.env.example`.

Never commit `.env` or publish database passwords.

## 5. Database Inspection

You can inspect the application database using MySQL Workbench.

Select the `pixel_quest` database and run:

```sql
SHOW TABLES;
```

To inspect a table:

```sql
DESCRIBE users;
```

To inspect foreign-key relationships:

```sql
SELECT
    TABLE_NAME,
    COLUMN_NAME,
    REFERENCED_TABLE_NAME,
    REFERENCED_COLUMN_NAME
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'pixel_quest'
  AND REFERENCED_TABLE_NAME IS NOT NULL;
```

## 6. SQL Reference Queries

The `queries` directory contains SQL reference material for practising and demonstrating database operations.

Queries should use the actual Pixel Quest MySQL schema and table names.

## 7. Important Notes

- MySQL 8.0 is the database technology used by the current application.
- The main application database and Query Quest sandbox are separate.
- Do not execute destructive reset scripts against an existing database.
- Keep database credentials private.
- The interactive ER diagram is available in the frontend at `/database-schema`.

---

**Pixel Quest — Learn, Play, Compete.**