require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger.json');

const authRoutes = require('./routes/auth');
const gamesRoutes = require('./routes/games');
const leaderboardRoutes = require('./routes/leaderboard');
const adminRoutes = require('./routes/admin');
const queryQuestRoutes = require('./routes/queryQuest');
const adminQueryQuestRoutes = require('./routes/adminQueryQuest');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(
    cors({
        origin: true,
        credentials: true,
    })
);
app.use(express.json({ limit: '256kb' }));

// Swagger UI Documentation at /docs and /api-docs
const swaggerCustomOptions = {
    customSiteTitle: 'Pixel Quest API Docs',
    customCss: '.swagger-ui .topbar { background-color: #1a1a2e; }',
};

app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, swaggerCustomOptions));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, swaggerCustomOptions));
app.get('/swagger.json', (req, res) => res.json(swaggerDocument));

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts, please try again later.' },
});

// Root welcome & status endpoint
app.get('/', (req, res) => {
    res.json({
        status: 'online',
        name: '⚔️ Pixel Quest PostgreSQL Backend API',
        database: 'Local PostgreSQL (Docker)',
        documentation: 'http://localhost:5000/docs',
        frontend: 'http://localhost:5173',
        health: '/api/health',
        availableEndpoints: [
            'GET /docs (Interactive Swagger UI)',
            'GET /api/leaderboard/students',
            'GET /api/leaderboard/departments',
            'GET /api/query-quest/today',
            'GET /api/games/today',
            'POST /api/auth/login',
        ],
    });
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/games', gamesRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/query-quest', queryQuestRoutes);
app.use('/api/admin/query-quest', adminQueryQuestRoutes);

app.use((err, req, res, _next) => {
    console.error('Server error:', err);
    res.status(err.status || 500).json({
        error: err.message || 'Internal server error',
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pixel Quest backend listening on http://0.0.0.0:${PORT}`);
    console.log(`Swagger UI Documentation available at http://localhost:${PORT}/docs`);
});
