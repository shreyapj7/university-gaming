
/**
 * Pixel Quest — MySQL 8.0 Database Schema
 * Seven actual application tables.
 */

export const GROUP_META = {
    accounts: {
        id: 'accounts',
        label: 'Users & College',
        description: 'Student accounts and academic departments'
    },
    gameplay: {
        id: 'gameplay',
        label: 'Games & Scores',
        description: 'Daily games and player sessions'
    },
    queryquest: {
        id: 'queryquest',
        label: 'Query Quest',
        description: 'SQL challenges, attempts and execution logs'
    }
};

export const SCHEMA_GROUPS = [
    { id: 'all', label: 'All Tables', description: 'Complete seven-table MySQL database' },
    GROUP_META.accounts,
    GROUP_META.gameplay,
    GROUP_META.queryquest
];

export const ERD_LEGEND_ITEMS = [
    { kind: 'pk', badge: 'PK', label: 'Primary Key' },
    { kind: 'fk', badge: 'FK', label: 'Foreign Key' },
    { kind: 'card-1n', badge: '1:N', label: 'One-to-Many' }
];

export const SCHEMA_ENTITIES = [
    {
        id: 'departments',
        name: 'departments',
        displayName: 'DEPARTMENTS',
        category: 'accounts',
        group: 'accounts',
        isCentral: false,
        description: 'College academic departments.',
        position: { x: 80, y: 100 },
        columns: [
            { name: 'department_code', type: 'VARCHAR(10)', primaryKey: true },
            { name: 'department_name', type: 'VARCHAR(100)' }
        ]
    },
    {
        id: 'users',
        name: 'users',
        displayName: 'USERS',
        category: 'accounts',
        group: 'accounts',
        isCentral: true,
        description: 'Student and administrator accounts.',
        position: { x: 420, y: 100 },
        columns: [
            { name: 'usn', type: 'VARCHAR(20)', primaryKey: true },
            { name: 'department_code', type: 'VARCHAR(10)', foreignKey: true },
            { name: 'academic_year', type: 'INT' },
            { name: 'roll_no', type: 'INT' },
            { name: 'role', type: 'VARCHAR(20)' },
            { name: 'password_hash', type: 'VARCHAR(255)' },
            { name: 'created_at', type: 'TIMESTAMP' }
        ]
    },
    {
        id: 'daily_games',
        name: 'daily_games',
        displayName: 'DAILY_GAMES',
        category: 'gameplay',
        group: 'gameplay',
        isCentral: false,
        description: 'Daily game content and configurations.',
        position: { x: 800, y: 80 },
        columns: [
            { name: 'id', type: 'INT', primaryKey: true },
            { name: 'game_date', type: 'DATE' },
            { name: 'game_type', type: 'VARCHAR(20)' },
            { name: 'content', type: 'JSON' },
            { name: 'created_by', type: 'VARCHAR(20)', foreignKey: true },
            { name: 'created_at', type: 'TIMESTAMP' }
        ]
    },
    {
        id: 'game_sessions',
        name: 'game_sessions',
        displayName: 'GAME_SESSIONS',
        category: 'gameplay',
        group: 'gameplay',
        isCentral: true,
        description: 'Records player game scores and completion status.',
        position: { x: 800, y: 390 },
        columns: [
            { name: 'id', type: 'INT', primaryKey: true },
            { name: 'usn', type: 'VARCHAR(20)', foreignKey: true },
            { name: 'game_date', type: 'DATE' },
            { name: 'game_type', type: 'VARCHAR(20)' },
            { name: 'score', type: 'INT' },
            { name: 'completed', type: 'TINYINT(1)' },
            { name: 'details', type: 'JSON' },
            { name: 'completed_at', type: 'TIMESTAMP' }
        ]
    },
    {
        id: 'query_quest_challenges',
        name: 'query_quest_challenges',
        displayName: 'QUERY_QUEST_CHALLENGES',
        category: 'queryquest',
        group: 'queryquest',
        isCentral: true,
        description: 'Stores SQL missions, schemas, sample data and expected results.',
        position: { x: 1250, y: 80 },
        columns: [
            { name: 'id', type: 'INT', primaryKey: true },
            { name: 'title', type: 'VARCHAR(255)' },
            { name: 'difficulty', type: 'VARCHAR(50)' },
            { name: 'topic', type: 'VARCHAR(100)' },
            { name: 'scenario', type: 'TEXT' },
            { name: 'schema_definition', type: 'JSON' },
            { name: 'seed_data', type: 'JSON' },
            { name: 'expected_output', type: 'JSON' },
            { name: 'hints', type: 'JSON' },
            { name: 'explanation', type: 'TEXT' },
            { name: 'starter_query', type: 'TEXT' },
            { name: 'challenge_date', type: 'DATE' },
            { name: 'points', type: 'INT' },
            { name: 'is_active', type: 'TINYINT(1)' },
            { name: 'created_by', type: 'VARCHAR(20)' },
            { name: 'created_at', type: 'TIMESTAMP' }
        ]
    },
    {
        id: 'query_quest_attempts',
        name: 'query_quest_attempts',
        displayName: 'QUERY_QUEST_ATTEMPTS',
        category: 'queryquest',
        group: 'queryquest',
        isCentral: false,
        description: 'Tracks student submissions, correctness and earned points.',
        position: { x: 1250, y: 430 },
        columns: [
            { name: 'id', type: 'INT', primaryKey: true },
            { name: 'usn', type: 'VARCHAR(20)', foreignKey: true },
            { name: 'challenge_id', type: 'INT', foreignKey: true },
            { name: 'submitted_query', type: 'TEXT' },
            { name: 'is_correct', type: 'TINYINT(1)' },
            { name: 'is_optimal', type: 'TINYINT(1)' },
            { name: 'execution_time', type: 'INT' },
            { name: 'attempts_count', type: 'INT' },
            { name: 'hints_used', type: 'INT' },
            { name: 'points_earned', type: 'INT' },
            { name: 'completed_at', type: 'TIMESTAMP' },
            { name: 'created_at', type: 'TIMESTAMP' },
            { name: 'challenge_ref', type: 'VARCHAR(64)' }
        ]
    },
    {
        id: 'query_quest_execution_logs',
        name: 'query_quest_execution_logs',
        displayName: 'QUERY_QUEST_EXECUTION_LOGS',
        category: 'queryquest',
        group: 'queryquest',
        isCentral: false,
        description: 'Records SQL execution outcomes and errors.',
        position: { x: 1700, y: 430 },
        columns: [
            { name: 'id', type: 'INT', primaryKey: true },
            { name: 'usn', type: 'VARCHAR(20)', foreignKey: true },
            { name: 'challenge_id', type: 'INT', foreignKey: true },
            { name: 'submitted_query', type: 'TEXT' },
            { name: 'execution_status', type: 'VARCHAR(30)' },
            { name: 'execution_duration', type: 'INT' },
            { name: 'error_category', type: 'VARCHAR(100)' },
            { name: 'created_at', type: 'TIMESTAMP' },
            { name: 'challenge_ref', type: 'VARCHAR(64)' }
        ]
    }
];

export const SCHEMA_RELATIONSHIPS = [
    {
        id: 'rel_departments_users',
        source: 'departments',
        target: 'users',
        sourceHandle: 'src-right',
        targetHandle: 'tgt-left',
        label: 'has students',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'has students',
        foreignKeyLabel: 'users.department_code → departments.department_code',
        description: 'One department has many users.'
    },
    {
        id: 'rel_users_daily_games',
        source: 'users',
        target: 'daily_games',
        sourceHandle: 'src-right',
        targetHandle: 'tgt-left',
        label: 'creates',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'creates',
        foreignKeyLabel: 'daily_games.created_by → users.usn',
        description: 'An administrator can create multiple daily games.'
    },
    {
        id: 'rel_users_game_sessions',
        source: 'users',
        target: 'game_sessions',
        sourceHandle: 'src-bottom',
        targetHandle: 'tgt-left',
        label: 'plays',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'plays',
        foreignKeyLabel: 'game_sessions.usn → users.usn',
        description: 'A user can have multiple game sessions.'
    },
    {
        id: 'rel_users_attempts',
        source: 'users',
        target: 'query_quest_attempts',
        sourceHandle: 'src-right',
        targetHandle: 'tgt-left',
        label: 'submits',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'submits',
        foreignKeyLabel: 'query_quest_attempts.usn → users.usn',
        description: 'A user can submit multiple SQL attempts.'
    },
    {
        id: 'rel_challenges_attempts',
        source: 'query_quest_challenges',
        target: 'query_quest_attempts',
        sourceHandle: 'src-bottom',
        targetHandle: 'tgt-top',
        label: 'receives attempts',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'receives attempts',
        foreignKeyLabel: 'query_quest_attempts.challenge_id → query_quest_challenges.id',
        description: 'A challenge can receive multiple student attempts.'
    },
    {
        id: 'rel_users_execution_logs',
        source: 'users',
        target: 'query_quest_execution_logs',
        sourceHandle: 'src-right',
        targetHandle: 'tgt-left',
        label: 'executes',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'executes',
        foreignKeyLabel: 'query_quest_execution_logs.usn → users.usn',
        description: 'A user can generate multiple execution logs.'
    },
    {
        id: 'rel_challenges_execution_logs',
        source: 'query_quest_challenges',
        target: 'query_quest_execution_logs',
        sourceHandle: 'src-bottom',
        targetHandle: 'tgt-top',
        label: 'logs executions',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'logs executions',
        foreignKeyLabel: 'query_quest_execution_logs.challenge_id → query_quest_challenges.id',
        description: 'A challenge can have multiple execution logs.'
    }
];
