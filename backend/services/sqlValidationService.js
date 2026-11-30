
const { Parser } = require('node-sql-parser');

const parser = new Parser();

const MAX_QUERY_LENGTH = 10000;

const FORBIDDEN_FUNCTIONS = new Set([
    'sleep',
    'benchmark',
    'load_file',
    'into_outfile',
    'into_dumpfile',
    'get_lock',
    'release_lock',
    'is_free_lock',
    'is_used_lock',
    'master_pos_wait',
    'wait_for_executed_gtid_set',
    'version',
    'current_setting'
]);

class ValidationError extends Error {
    constructor(message, category = 'validation_error') {
        super(message);
        this.name = 'ValidationError';
        this.category = category;
    }
}

function inspectAst(node, features, depth = 0) {
    if (!node || typeof node !== 'object') return;

    if (Array.isArray(node)) {
        for (const item of node) {
            inspectAst(item, features, depth);
        }
        return;
    }

    const type = String(node.type || '').toLowerCase();

    const forbiddenTypes = new Set([
        'insert', 'update', 'delete', 'replace',
        'create', 'drop', 'alter', 'truncate',
        'grant', 'revoke', 'set', 'transaction',
        'commit', 'rollback', 'prepare', 'execute'
    ]);

    if (forbiddenTypes.has(type)) {
        throw new ValidationError(
            `Statement type '${type.toUpperCase()}' is not allowed. Only read-only SELECT queries are permitted.`,
            'permission_error'
        );
    }

    if (type === 'select') {
        if (depth > 0) features.hasSubquery = true;
        if (node.distinct) features.hasDistinct = true;
        if (node.limit) features.hasLimit = true;
        if (node.from?.some(item => item.join)) features.hasJoin = true;

        if (node.columns?.some(column =>
            column.expr?.type === 'star' ||
            column.expr?.value === '*'
        )) {
            features.hasSelectStar = true;
        }

        if (node.into && (node.into.keyword || node.into.position)) {
    throw new ValidationError(
        'SELECT INTO is not permitted.',
        'permission_error'
    );
}

        if (node.lock || node.for) {
            throw new ValidationError(
                'Row locking clauses are not permitted.',
                'permission_error'
            );
        }
    }

    if (node.with) features.hasCte = true;
    if (node.over) features.hasWindow = true;

    // Block access to another database/schema.
    if (
        node.db &&
        typeof node.db === 'string'
    ) {
        throw new ValidationError(
            'Cross-database access is not permitted.',
            'permission_error'
        );
    }

    if (
        node.schema &&
        typeof node.schema === 'string'
    ) {
        throw new ValidationError(
            'Cross-database access is not permitted.',
            'permission_error'
        );
    }

    // Inspect SQL function calls.
    if (type === 'function') {
    const rawName = node.name?.name;

    const functionName = (
        Array.isArray(rawName)
            ? rawName.map(part => part.value || '').join('')
            : rawName || node.name?.value || node.name || ''
    ).toLowerCase();

    if (
        FORBIDDEN_FUNCTIONS.has(functionName) ||
        functionName.startsWith('pg_')
    ) {
        throw new ValidationError(
            `Function '${functionName}()' is restricted in Query Quest.`,
            'permission_error'
        );
    }
}

    if (
        type === 'binary_expr' &&
        String(node.operator || '').toUpperCase() === 'NOT IN'
    ) {
        features.usesNotIn = true;
    }

    for (const [key, value] of Object.entries(node)) {
        if (key === 'parentheses') continue;

        if (value && typeof value === 'object') {
            const nextDepth =
                type === 'select' &&
                ['where', 'from', 'columns', 'having'].includes(key)
                    ? depth + 1
                    : depth;

            inspectAst(value, features, nextDepth);
        }
    }
}

function validateStudentQuery(rawSql) {
    if (typeof rawSql !== 'string' || !rawSql.trim()) {
        throw new ValidationError(
            'SQL query cannot be empty.',
            'validation_error'
        );
    }

    if (rawSql.length > MAX_QUERY_LENGTH) {
        throw new ValidationError(
            `Query exceeds maximum allowed length of ${MAX_QUERY_LENGTH} characters.`,
            'validation_error'
        );
    }

    const cleanSql = rawSql.trim().replace(/;+\s*$/, '');

    // Block multiple statements and dangerous MySQL output/locking syntax.
    if (
        /;\s*\S/.test(cleanSql) ||
        /\bINTO\s+(OUTFILE|DUMPFILE)\b/i.test(cleanSql) ||
        /\bFOR\s+(UPDATE|SHARE)\b/i.test(cleanSql) ||
        /@\w+/.test(cleanSql)
    ) {
        throw new ValidationError(
            'Multiple statements, file output, locking clauses and session variables are not permitted.',
            'permission_error'
        );
    }

    let ast;

    try {
        ast = parser.astify(cleanSql, { database: 'MySQL' });
    } catch (err) {
        throw new ValidationError(
            err.message || 'MySQL SQL syntax error.',
            'syntax_error'
        );
    }

    const statements = Array.isArray(ast) ? ast : [ast];

    if (statements.length !== 1) {
        throw new ValidationError(
            'Submit exactly one SQL statement.',
            'permission_error'
        );
    }

    const root = statements[0];

    if (String(root.type || '').toLowerCase() !== 'select') {
        throw new ValidationError(
            'Only SELECT queries are permitted.',
            'permission_error'
        );
    }

    const features = {
        hasSelectStar: false,
        hasJoin: false,
        hasLimit: false,
        hasSubquery: false,
        hasDistinct: false,
        hasCte: false,
        hasWindow: false,
        usesNotIn: false
    };

    inspectAst(root, features);

    return { cleanSql, features };
}

module.exports = {
    validateStudentQuery,
    ValidationError,
    MAX_QUERY_LENGTH
};
