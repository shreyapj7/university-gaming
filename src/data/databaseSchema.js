/**
 * Pixel Quest Database Schema
 * Student-facing Entity-Relationship Diagram data.
 * Exactly matches the 4-table BCNF PostgreSQL database.
 */

export const GROUP_META = {
    accounts: { id: 'accounts', label: 'Users & College', description: 'Student USN accounts and engineering departments' },
    gameplay: { id: 'gameplay', label: 'Games & Scores', description: 'Daily challenge prompts and unified player score ledger' },
};

export const SCHEMA_GROUPS = [
    { id: 'all', label: 'All Tables', description: 'Complete 4-table BCNF database architecture' },
    GROUP_META.accounts,
    GROUP_META.gameplay,
];

export const ERD_LEGEND_ITEMS = [
    { kind: 'pk', badge: 'PK', label: 'Primary Key' },
    { kind: 'fk', badge: 'FK', label: 'Foreign Key' },
    { kind: 'card-1n', badge: '1:N', label: 'One-to-Many' },
];

export const SCHEMA_ENTITIES = [
    {
        id: 'departments',
        name: 'departments',
        displayName: 'DEPARTMENTS',
        category: 'accounts',
        group: 'accounts',
        isCentral: false,
        description: 'Academic departments available in Pixel Quest.',
        position: { x: 80, y: 100 },
        columns: [
            { name: 'department_code', type: 'VARCHAR(5)', primaryKey: true, foreignKey: false },
            { name: 'department_name', type: 'VARCHAR(100)', primaryKey: false, foreignKey: false },
        ],
    },
    {
        id: 'users',
        name: 'users',
        displayName: 'USERS',
        category: 'accounts',
        group: 'accounts',
        isCentral: true,
        description: 'Registered students and administrator accounts.',
        position: { x: 420, y: 100 },
        columns: [
            { name: 'usn', type: 'VARCHAR(20)', primaryKey: true, foreignKey: false },
            { name: 'department_code', type: 'VARCHAR(5)', primaryKey: false, foreignKey: true },
            { name: 'role', type: 'VARCHAR(20)', primaryKey: false, foreignKey: false },
            { name: 'password_hash', type: 'VARCHAR(255)', primaryKey: false, foreignKey: false },
            { name: 'created_at', type: 'TIMESTAMPTZ', primaryKey: false, foreignKey: false },
        ],
    },
    {
        id: 'daily_questions',
        name: 'daily_questions',
        displayName: 'DAILY_QUESTIONS',
        category: 'gameplay',
        group: 'gameplay',
        isCentral: false,
        description: 'Unified daily prompts for Wordle, Quizzes, and Query Quest.',
        position: { x: 760, y: 100 },
        columns: [
            { name: 'id', type: 'UUID', primaryKey: true, foreignKey: false },
            { name: 'game_name', type: 'VARCHAR(30)', primaryKey: false, foreignKey: false },
            { name: 'game_date', type: 'DATE', primaryKey: false, foreignKey: false },
            { name: 'questions', type: 'JSONB', primaryKey: false, foreignKey: false },
            { name: 'created_at', type: 'TIMESTAMPTZ', primaryKey: false, foreignKey: false },
        ],
    },
    {
        id: 'game_scores',
        name: 'game_scores',
        displayName: 'GAME_SCORES',
        category: 'gameplay',
        group: 'gameplay',
        isCentral: true,
        description: 'Central ledger tracking player points earned across all games.',
        position: { x: 590, y: 400 },
        columns: [
            { name: 'id', type: 'UUID', primaryKey: true, foreignKey: false },
            { name: 'usn', type: 'VARCHAR(20)', primaryKey: false, foreignKey: true },
            { name: 'daily_question_id', type: 'UUID', primaryKey: false, foreignKey: true },
            { name: 'game_name', type: 'VARCHAR(30)', primaryKey: false, foreignKey: false },
            { name: 'game_date', type: 'DATE', primaryKey: false, foreignKey: false },
            { name: 'score', type: 'INTEGER', primaryKey: false, foreignKey: false },
            { name: 'details', type: 'JSONB', primaryKey: false, foreignKey: false },
            { name: 'completed_at', type: 'TIMESTAMPTZ', primaryKey: false, foreignKey: false },
        ],
    },
];

export const SCHEMA_RELATIONSHIPS = [
    {
        id: 'rel_departments_users',
        source: 'departments',
        target: 'users',
        sourceHandle: 'src-right',
        targetHandle: 'tgt-left',
        label: 'belongs to',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'belongs to',
        foreignKeyLabel: 'users.department_code → departments.department_code',
        description: 'One department has many students.',
    },
    {
        id: 'rel_users_game_scores',
        source: 'users',
        target: 'game_scores',
        sourceHandle: 'src-bottom',
        targetHandle: 'tgt-left',
        label: 'earns',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'earns',
        foreignKeyLabel: 'game_scores.usn → users.usn',
        description: 'One user earns many game scores.',
    },
    {
        id: 'rel_daily_questions_game_scores',
        source: 'daily_questions',
        target: 'game_scores',
        sourceHandle: 'src-bottom',
        targetHandle: 'tgt-top',
        label: 'scored on',
        cardinality: '1:N',
        cardinalityLabel: 'One-to-many',
        enforced: true,
        pillLabel: 'scored on',
        foreignKeyLabel: 'game_scores.daily_question_id → daily_questions.id',
        description: 'One daily challenge generates scores for participating players.',
    },
];
