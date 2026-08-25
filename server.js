import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();

import { initDatabase } from './database/db.js';
import portfolioRoutes from './routes/portfolioRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import availabilityRoutes from './routes/availabilityRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import authRoutes from './routes/authRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Security & Parsing Middlewares
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Basic Request Logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.path.startsWith('/api')) {
      console.log(`[${req.method}] ${req.path} -> ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

// API Routes
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'LensCraft Photography API',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development'
  });
});

app.get('/api/config', (req, res) => {
  res.json({
    studio_name: 'LensCraft',
    photographer_name: 'Alexander Vance',
    tagline: 'Stories captured with intention.',
    contact_email: process.env.CONTACT_EMAIL || 'alexander.vance@lenscraft.studio',
    contact_phone: process.env.CONTACT_PHONE || '+1 (555) 382-9401',
    whatsapp_number: process.env.CONTACT_WHATSAPP || '+15553829401',
    instagram_url: process.env.CONTACT_INSTAGRAM || 'https://instagram.com/lenscraft.visuals',
    base_currency: 'USD',
    has_ai_concierge: Boolean(process.env.GEMINI_API_KEY)
  });
});

// Mount modular sub-routers
app.use('/api/portfolio', portfolioRoutes);
app.use('/api', bookingRoutes);
app.use('/api', availabilityRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin/auth', authRoutes);

// Serve static public assets
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));

// Clean URL Route handlers for static HTML pages
const pages = [
  { route: '/', file: 'index.html' },
  { route: '/portfolio', file: 'portfolio.html' },
  { route: '/booking', file: 'booking.html' },
  { route: '/gallery', file: 'gallery.html' },
  { route: '/contact', file: 'contact.html' },
  { route: '/admin', file: 'admin.html' },
  { route: '/photo-studio', file: 'photo-studio.html' },
  { route: '/studio', file: 'photo-studio.html' }
];

pages.forEach(({ route, file }) => {
  app.get(route, (req, res) => {
    res.sendFile(path.join(publicDir, file));
  });
});

// Fallback route for SPA or direct file links
app.get('*', (req, res) => {
  // If request has an extension and file exists, let static handler or 404
  const requestedPath = path.join(publicDir, req.path);
  if (fs.existsSync(requestedPath) && fs.statSync(requestedPath).isFile()) {
    return res.sendFile(requestedPath);
  }
  
  // Default to index.html for general navigation
  res.sendFile(path.join(publicDir, 'index.html'));
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Application Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    code: err.code || 'SERVER_ERROR'
  });
});

// Initialize database & start server
async function start() {
  try {
    await initDatabase();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`✨ LensCraft Photography Server live on http://0.0.0.0:${PORT}`);
    });
  } catch (err) {
    console.error('Fatal initialization error:', err);
    process.exit(1);
  }
}

start();
