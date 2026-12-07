import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './routes/authRoutes.js';
import clubRoutes from './routes/clubRoutes.js';
import courtRoutes from './routes/courtRoutes.js';
import reservationRoutes from './routes/reservationRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import tournamentRoutes from './routes/tournamentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { AppError } from './errors/AppError.js';
import { isAllowedOrigin } from './config/clientOrigins.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: isAllowedOrigin }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok', application: 'CanchApp API' }));
app.use('/api/auth', authRoutes);
app.use('/api/clubs', clubRoutes);
app.use('/api/courts', courtRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (_req, res) => res.status(404).json({ message: 'Ruta no encontrada.' }));

// Manejo centralizado de errores: los AppError se responden con su propio
// código y formato (polimorfismo); el resto se registra y se oculta al cliente.
app.use((err, _req, res, _next) => {
  if (err instanceof AppError) return res.status(err.status).json(err.toJSON());
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'El cuerpo de la petición no es un JSON válido.' });
  console.error(err);
  res.status(500).json({ message: 'Error interno del servidor.' });
});

export default app;
