const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const routes = require('./routes');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const app = express();

// =====================
// CORS FIX
// =====================

const allowedOrigins = [
  'http://localhost:5173',
  process.env.CLIENT_URL
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    return callback(null, true); // allow all temporarily
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.options('*', cors());

// =====================
// Body parser
// =====================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging in development
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// =====================
// Routes
// =====================
app.use('/api', routes);

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Dry Cleaner API Server',
    version: '1.0.0'
  });
});

// =====================
// Error handling
// =====================
app.use(notFound);
app.use(errorHandler);

module.exports = app;
