import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import cron from 'node-cron';
import { archiveActivity, archiveResolvedReports } from './services/archive.service.js';
import authRoutes from './routes/auth.routes.js';
import novelRoutes from './routes/novels.routes.js';
import readerRoutes from './routes/readers.routes.js';
import publicRoutes from './routes/public.routes.js';
import adminRoutes from './routes/admin.routes.js'

dotenv.config();

const app = express();

app.set('trust proxy', 1);

const allowedOrigins = [
  'http://localhost:5173',
  'https://andrew-joel-paillacho.github.io', 
  'https://kleebunko.netlify.app',
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, origin);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
  optionsSuccessStatus: 200 
}));

app.options('*', cors());

app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/novels', novelRoutes);
app.use('/api/readers', readerRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/admin', adminRoutes)

// solo una ruta de prueba para verificar que el servidor está corriendo
app.get('/', (req, res) => {
  res.send('API de KleeBunko funcionando correctamente');
});

// --- LÓGICA DEL CRON JOB ---
cron.schedule('0 3 1 * *', async () => {
  console.log('[cron] Archivando mes anterior...');
  try {
    const a = await archiveActivity();
    const r = await archiveResolvedReports();
    console.log('[cron] actividad:', a);
    console.log('[cron] reportes:', r);
  } catch (e) {
    console.error('[cron] error:', e);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});