/**
 * Crea (si no existe) la base de datos indicada en DATABASE_URL y ejecuta
 * database/schema.sql y database/seed.sql. Ambos scripts son idempotentes.
 *
 * Uso (desde la carpeta backend):  npm run db:setup
 * Se incluye porque en Windows "psql" no siempre está en el PATH.
 *
 * Funciona también con PostgreSQL en la nube (por ejemplo Neon): usa SSL si
 * DB_SSL=true o si la URL trae sslmode=require, y si la base ya existe no
 * intenta crearla (los servicios en la nube suelen entregarla creada).
 */
import dotenv from 'dotenv';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

dotenv.config();

const databaseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../database');

function sslOption() {
  return process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined;
}

function newClient(connectionString) {
  return new pg.Client({ connectionString, ssl: sslOption() });
}

/** Devuelve true si se puede conectar a la base; false si no existe (código 3D000). */
async function databaseExists(connectionString) {
  const client = newClient(connectionString);
  try {
    await client.connect();
    return true;
  } catch (error) {
    if (error.code === '3D000') return false;
    throw error;
  } finally {
    await client.end().catch(() => {});
  }
}

async function ensureDatabaseExists(connectionString) {
  const target = new URL(connectionString);
  const dbName = decodeURIComponent(target.pathname.replace('/', ''));
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(dbName)) throw new Error(`Nombre de base de datos no válido: ${dbName}`);

  if (await databaseExists(connectionString)) {
    console.log(`✔ La base de datos "${dbName}" ya existe.`);
    return;
  }

  // No existe: se crea conectándose a la base de mantenimiento "postgres".
  const admin = new URL(connectionString);
  admin.pathname = '/postgres';
  const client = newClient(admin.toString());
  await client.connect();
  try {
    await client.query(`CREATE DATABASE "${dbName}" ENCODING 'UTF8'`);
    console.log(`✔ Base de datos "${dbName}" creada.`);
  } finally {
    await client.end();
  }
}

async function runScript(client, fileName) {
  const sql = await readFile(path.join(databaseDir, fileName), 'utf8');
  await client.query(sql);
  console.log(`✔ ${fileName} ejecutado.`);
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Falta la variable DATABASE_URL en backend/.env');

  await ensureDatabaseExists(connectionString);
  const client = newClient(connectionString);
  await client.connect();
  try {
    await runScript(client, 'schema.sql');
    if (!process.argv.includes('--sin-datos')) await runScript(client, 'seed.sql');
  } finally {
    await client.end();
  }
}

main().catch(error => {
  console.error('✖ Error configurando la base de datos:', error.message);
  process.exit(1);
});
