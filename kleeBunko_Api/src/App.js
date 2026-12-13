import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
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
  'http://localhost:3000/api',
  'https://andrew-joel-paillacho.github.io', 
  'https://kleebunko.onrender.com',
  'https://kleebunko.netlify.app',
];

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.log('Origen bloqueado por CORS:', origin);
      callback(new Error('No permitido por CORS'));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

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

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});