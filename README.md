# DCLM December 2026 Retreat – Online Reporting Portal

A mobile-friendly web form for unit reporters, with a password-protected administrator area and CSV export.

## Included features
- Public reporter form opened from one shared website URL.
- 15 units/sections from the supplied Sections.pdf.
- Registered expected strength automatically fills after selecting a unit.
- Five fixed reporting days: 24–28 December 2026.
- Attendance input is checked against each unit's registered strength.
- Daily progress, challenges, recommendations and leader confirmation.
- Submission timestamp and SQLite database storage.
- Admin page to filter, view and print submissions.
- Download all submitted records as CSV for Excel copy/paste or analysis.

## Run locally on Windows
1. Install Python 3.10 or newer.
2. Extract this ZIP.
3. Open Command Prompt in the extracted folder.
4. Run:
   ```bash
   py -m venv .venv
   .venv\\Scripts\\activate
   pip install -r requirements.txt
   set FLASK_SECRET_KEY=put-a-long-random-secret-here
   set DCLM_ADMIN_PASSWORD=choose-a-strong-admin-password
   py app.py
   ```
5. Open `http://127.0.0.1:5000` to test the reporter form.
6. Open `http://127.0.0.1:5000/admin/login` to view submissions.

The local address works only on the computer running the app. To let reporters submit from anywhere, deploy the project to a hosting provider.

## Deploy to Render
1. Create a GitHub repository and upload the extracted project files.
2. In Render, choose **New + → Blueprint** and connect that repository (the included `render.yaml` is the deployment blueprint).
3. Set the `DCLM_ADMIN_PASSWORD` environment variable to a strong password in the Render service settings.
4. Confirm the persistent disk is attached at `/var/data` so reports remain saved after redeploys.
5. Deploy. Render will provide a public URL such as `https://your-service.onrender.com`.
6. Share that public URL with unit reporters. They do not need an account.
7. The administrator opens `https://your-service.onrender.com/admin/login`, signs in, reviews submissions and downloads the CSV.

## Important deployment notes
- Do not share the `/admin` link or password publicly.
- Change the default admin password before deployment.
- Use a persistent disk or managed database for production data retention. The included Render blueprint mounts a persistent disk.
- Keep a separate downloaded CSV backup after each reporting day.
- This starter portal does not send email or WhatsApp notifications.
- Anyone with the public reporter link can submit a report. The portal does not authenticate individual reporters.
- The expected counts reflect the names listed under each unit in the supplied register. Check the register if personnel are added or reassigned.

## Administrator data handling
The admin page lists submitted records. Select **Download all data (CSV)** to open the data in Excel, or copy/paste into the consolidated workbook. CSV includes all narrative and attendance fields.
