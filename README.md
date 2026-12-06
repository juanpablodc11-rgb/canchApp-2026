# CanchApp

Aplicación web para explorar escenarios deportivos, gestionar reservas, partidos abiertos y torneos.

## Stack
- React + Vite
- Node.js + Express
- PostgreSQL
- JavaScript (ES Modules)

## Requisitos
- Node.js 20+
- PostgreSQL 15+
- npm
- Visual Studio Code

## Estructura
- `frontend/`: interfaz React.
- `backend/`: API REST Express y lógica de negocio orientada a objetos.
- `database/`: creación y datos iniciales de PostgreSQL.

## Configuración
1. Crear una base de datos PostgreSQL llamada `canchapp`.
2. Ejecutar `database/schema.sql` y luego `database/seed.sql`.
3. Copiar `backend/.env.example` como `backend/.env` y configurar las credenciales locales.
4. En una terminal: `cd backend && npm install && npm run dev`.
5. En otra terminal: `cd frontend && npm install && npm run dev`.

Frontend: http://localhost:5173  
API: http://localhost:3000/api  
Health check: http://localhost:3000/api/health

## Seguridad
No subir archivos `.env`, contraseñas, tokens ni credenciales al repositorio.

La autenticación, OAuth de Google, biometría y recuperación real de contraseña requieren configuración adicional antes de producción.