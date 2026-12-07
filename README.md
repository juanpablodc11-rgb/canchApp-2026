# CanchApp

Aplicación web móvil para reservar canchas deportivas en Bogotá, unirse a partidos abiertos e inscribirse en torneos. Implementa las 16 historias de usuario (épicas E1 a E6) del prototipo de la Actividad 4.

## Stack
- React 18 + Vite (frontend)
- Node.js + Express, JavaScript con ES Modules y programación orientada a objetos (backend)
- PostgreSQL (base de datos)
- Pruebas con `node:test`

## Requisitos
- Node.js 20 o superior (probado con 24.16)
- PostgreSQL 15 o superior (probado con 18.7)
- npm y Visual Studio Code

## Estructura
- `frontend/`: interfaz React (`pages/`, `components/`, `context/`, `services/`, `utils/`).
- `backend/`: API REST por capas (`routes/` → `controllers/` → `services/` → `models/`), errores en `errors/`, pruebas en `tests/`.
- `database/`: `schema.sql` (estructura) y `seed.sql` (datos demostrativos).
- `docs/`: documento final en PDF, su fuente en Markdown, el generador y las evidencias.

## Instalación y ejecución (PowerShell, desde la raíz del proyecto)

1. Instalar las dependencias:
   ```powershell
   cd backend; npm install; cd ..\frontend; npm install; cd ..
   ```
2. Crear el archivo de entorno y escribir en él la conexión a su PostgreSQL local (`DATABASE_URL`) y un `JWT_SECRET` propio:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
3. Crear la base `canchapp`, sus tablas y los datos de prueba (se puede repetir sin duplicar datos):
   ```powershell
   cd backend; npm run db:setup
   ```
4. Iniciar la API (terminal 1) y la interfaz (terminal 2):
   ```powershell
   cd backend; npm run dev
   ```
   ```powershell
   cd frontend; npm run dev
   ```

- Frontend: http://localhost:5173
- API: http://localhost:3000/api
- Health check: http://localhost:3000/api/health

### Ver la app desde el celular (mismo Wi-Fi)
Inicie la API como siempre y la interfaz con `npm run dev:red` (en `frontend`). Luego abra en el celular `http://<IP-del-PC>:5173`; la IP aparece con `ipconfig` ("Dirección IPv4"). Si Windows pregunta por el firewall, permita Node.js en redes privadas.

### Publicación en la web (Neon + Render)
- Base de datos en Neon: ejecute `npm run db:setup` con `DATABASE_URL` de Neon y `DB_SSL=true`.
- API en Render (Web Service): carpeta `backend`, build `npm install`, start `npm start`, variables `DATABASE_URL`, `DB_SSL=true`, `JWT_SECRET`, `CLIENT_URL` (dirección del frontend) y `ENABLE_SIMULATED_AUTH`.
- Interfaz en Render (Static Site): carpeta `frontend`, build `npm install && npm run build`, publicar `dist`, variable `VITE_API_URL=https://<api>.onrender.com/api`.

## Usuarios de prueba (solo desarrollo local)

| Correo | Contraseña | Rol |
|---|---|---|
| admin@canchapp.test | Admin2026 | Administrador de club |
| deportista@canchapp.test | Jugador2026 | Deportista |
| capitan@canchapp.test | Capitan2026 | Deportista |

## Pruebas

```powershell
cd backend; npm test
```

Se ejecutan 39 pruebas unitarias y de integración. Las de integración usan la base local, crean sus propios datos y los eliminan al terminar.

## Documentación

- `docs/Documento_Final_CanchApp.pdf`: documento final y manual técnico.
- Para regenerarlo después de editar `docs/Documento_Final_CanchApp.md`: `python docs\generar_pdf.py` (requiere `pip install reportlab pillow`).

## Notas
- El ingreso con Google y la biometría son **simulados**, como en el prototipo. `ENABLE_SIMULATED_AUTH=false` desactiva Google simulado. En producción deben usarse Google Identity Services y WebAuthn.
- Sin servidor de correo, el enlace de recuperación de contraseña se muestra en pantalla y en la consola del backend (solo fuera de producción).
- Las fotografías de las disciplinas se cargan desde `frontend/public/disciplinas/<nombre>.jpg` (por ejemplo `futbol.jpg`, `padel.jpg`). Si no existen, se muestra un fondo de color.

## Seguridad
No suba archivos `.env`, contraseñas reales, tokens ni credenciales al repositorio. `.gitignore` ya excluye `.env`.
