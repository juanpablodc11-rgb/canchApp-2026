/**
 * Crea (si no existe) la base de datos indicada en DATABASE_URL y ejecuta
 * database/schema.sql y database/seed.sql. Ambos scripts son idempotentes.
 *
 * Uso (desde la carpeta backend):  npm run db:setup
 * Se incluye porque en Windows "psql" no siempre está en el PATH.
 */
import dotenv from 'dotenv';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

dotenv.config();

const databaseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../database');

async function ensureDatabaseExists(connectionString) {
  const target = new URL(connectionString);
  const dbName = decodeURIComponent(target.pathname.replace('/', ''));
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(dbName)) throw new Error(`Nombre de base de datos no válido: ${dbName}`);

  const admin = new URL(connectionString);
  admin.pathname = '/postgres';
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (exists.rowCount) {
      console.log(`✔ La base de datos "${dbName}" ya existe.`);
    } else {
      await client.query(`CREATE DATABASE "${dbName}" ENCODING 'UTF8'`);
      console.log(`✔ Base de datos "${dbName}" creada.`);
    }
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
  const client = new pg.Client({ connectionString });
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
