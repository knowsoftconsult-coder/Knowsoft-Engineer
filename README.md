# DCLM December 2026 Retreat Reporting Portal

## Deploy on Railway

1. Upload this project to a GitHub repository and deploy that repository as a Railway service.
2. In the Railway service, add a Volume and set its mount path to `/data`. Railway mounts the volume at runtime.
3. Add these service variables:
   - `DCLM_DB_PATH=/data/dclm_reports.db`
   - `FLASK_SECRET_KEY=` a long, random secret value
   - `DCLM_ADMIN_PASSWORD=` a strong administrator password
4. Set the start command to `gunicorn app:app` (or use the included Procfile).
5. Deploy. The app creates the database directory and SQLite tables automatically when it starts.

Build command (optional): `pip install -r requirements.txt`

Railway provides the `PORT` variable automatically; Gunicorn binds to the platform port.

**Important:** The `/data` path must be the actual mount path of the Railway Volume. The app uses `RAILWAY_VOLUME_MOUNT_PATH` automatically if `DCLM_DB_PATH` is not set. Without a Volume, local/container storage may be lost on redeployment.

## Local run

```bash
pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000`.

## Pages

- Reporter form: `/`
- Administrator login: `/admin/login`
- Health check: `/health`

The retreat has five reporting days (24–28 December 2026) and 15 reporting units.
