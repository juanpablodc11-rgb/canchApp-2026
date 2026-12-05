import dotenv from 'dotenv';
dotenv.config();
import app from './app.js';
import { pool } from './config/database.js';

const port = process.env.PORT || 3000;
try {
  await pool.query('SELECT 1');
  app.listen(port, () => console.log(`CanchApp API disponible en http://localhost:${port}`));
} catch (error) {
  console.error('No fue posible conectar con PostgreSQL:', error.message);
  process.exit(1);
}
