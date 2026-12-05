import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import courtRoutes from './routes/courtRoutes.js';
import reservationRoutes from './routes/reservationRoutes.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
app.get('/api/health', (_req, res) => res.json({ status: 'ok', application: 'CanchApp API' }));
app.use('/api/courts', courtRoutes);
app.use('/api/reservations', reservationRoutes);
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Error interno del servidor.' });
});
export default app;
