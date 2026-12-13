import cron from 'node-cron';
import { archiveActivity, archiveResolvedReports } from './services/archive.service.js';

const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());          // Permite peticiones desde el frontend
app.use(express.json());  // Permite leer JSON en el body de las peticiones

// Ruta de prueba
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'API funcionando 🚀' });
});

// Ruta de ejemplo
app.get('/api/saludo', (req, res) => {
  res.json({ mensaje: 'Hola desde el backend 👋' });
});

// Arrancar el servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

// Todos los días 1 a las 03:00 AM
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
