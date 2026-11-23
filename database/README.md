# Pixel Quest - Local PostgreSQL Database Setup (Docker)

A beginner-friendly, standard PostgreSQL database setup for **Pixel Quest**.

Designed specifically to be simple, clean, and strictly compliant with **Boyce-Codd Normal Form (BCNF / Boyce's Law)**.

---

## 📁 File Structure

```text
database/
├── docker-compose.yml          # Docker setup file
├── README.md                   # This instruction guide
├── init/
│   ├── 01_schema.sql           # Creates the 5 BCNF tables, foreign keys & constraints
│   └── 02_seed.sql             # Inserts sample departments, users, questions, and scores
└── queries/
    └── beginner_queries.sql    # Beginner SQL queries (JOINs, GROUP BY, Leaderboards, BCNF proofs)
```

---

## 🚀 Quick Start (Using Docker)

You do **not** need to download or install PostgreSQL on Windows. Docker will download and run PostgreSQL 16 inside an isolated, lightweight container.

### Step 1: Open Docker Desktop
Ensure **Docker Desktop** is open and running on your computer.

### Step 2: Start the Database Container
Open PowerShell or Command Prompt, navigate to this folder, and run:

```bash
cd "D:\vecc copy\pixel-quest\database"
docker compose up -d
```

*(Or use the single-line command if not using docker-compose):*
```bash
docker run --name pixelquest-postgres -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgrespassword -e POSTGRES_DB=pixel_quest -p 5432:5432 -v "${PWD}/init:/docker-entrypoint-initdb.d" -d postgres:16-alpine
```

### What happens automatically?
PostgreSQL starts up on port `5432`, discovers the scripts in `init/`, runs `01_schema.sql` (creating all 5 tables and foreign keys), and then runs `02_seed.sql` (inserting sample college departments, students, and game scores). **Everything is ready in ~10 seconds!**

---

## 🔑 Database Credentials

When connecting from pgAdmin, DBeaver, VS Code, or your backend:

| Property | Value |
| :--- | :--- |
| **Host** | `localhost` |
| **Port** | `5432` |
| **Database** | `pixel_quest` |
| **Username** | `postgres` |
| **Password** | `postgrespassword` |
| **Connection URL** | `postgresql://postgres:postgrespassword@localhost:5432/pixel_quest` |

---

## 💻 How to Run SQL Queries

### Option 1: Directly inside the Docker container (CLI)
You can open an interactive PostgreSQL terminal with a single command:

```bash
docker exec -it pixelquest-postgres psql -U postgres -d pixel_quest
```

Once inside `psql`, you can run any query, for example:
```sql
SELECT * FROM departments;
SELECT * FROM users;
\q   -- (type \q to exit)
```

### Option 2: Run the sample queries file
To execute all sample queries in `queries/beginner_queries.sql`:
```bash
docker exec -i pixelquest-postgres psql -U postgres -d pixel_quest < queries/beginner_queries.sql
```

### Option 3: Using a GUI tool (pgAdmin, DBeaver, or VS Code)
1. Add a new PostgreSQL connection.
2. Enter `Host: localhost`, `Port: 5432`, `Database: pixel_quest`, `User: postgres`, `Password: postgrespassword`.
3. Open `queries/beginner_queries.sql` and run queries with one click.

---

## 🎓 Understanding Boyce's Law (BCNF) in this Project

For academic presentations, project reports, or viva questions:

### What is Boyce-Codd Normal Form (BCNF)?
> A relational database schema is in **Boyce-Codd Normal Form (BCNF)** if for every non-trivial functional dependency $X \to Y$, the determinant $X$ is a **Superkey** (or Candidate Key).

BCNF is stricter than 3NF because it completely eliminates redundancy that can arise from functional dependencies.

### How Pixel Quest achieves BCNF:

1. **`departments` table**:
   - $department\_code \to department\_name$
   - Candidate Key: `department_code`.
   - **Satisfies BCNF** because the determinant is a candidate key.

2. **`users` table**:
   - $usn \to (department\_code, role, password\_hash, created\_at)$
   - Candidate Key: `usn`.
   - **Satisfies BCNF**: Notice we do **not** store `department_name` in the `users` table. If `department_name` were in `users`, it would create a transitive dependency ($usn \to department\_code \to department\_name$). By separating departments into their own table and using a foreign key, the schema is in true BCNF.

3. **`daily_questions` table**:
   - Candidate Keys: `id` and `(game_name, game_date)`.
   - Every determinant is a candidate key. **Satisfies BCNF**.

4. **`query_quest_challenges` table**:
   - Primary Key: `id`.
   - All mission details depend directly and solely on `id`. **Satisfies BCNF**.

5. **`game_scores` table**:
   - Candidate Keys: `id` and `(usn, game_name, game_date)`.
   - Non-key attributes (`score`, `completed_at`, `details`, foreign keys) are determined by the candidate key. **Satisfies BCNF**.

---

## 🛑 How to Stop or Restart the Database

To stop the container:
```bash
docker compose down
```

To start it again:
```bash
docker compose up -d
```
*(Your data will remain safe and persisted in the Docker volume).*
