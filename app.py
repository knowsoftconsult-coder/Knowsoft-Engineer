import os
import csv
import io
import sqlite3
from datetime import datetime
from functools import wraps
from flask import Flask, render_template, request, redirect, url_for, flash, session, Response, abort

APP_DIR = os.path.dirname(os.path.abspath(__file__))
# Railway automatically provides RAILWAY_VOLUME_MOUNT_PATH when a Volume is attached.
# DCLM_DB_PATH can override this; otherwise use the mounted volume, falling back
# to the application directory for local development.
VOLUME_PATH = os.environ.get("RAILWAY_VOLUME_MOUNT_PATH", APP_DIR)
DB_PATH = os.environ.get("DCLM_DB_PATH", os.path.join(VOLUME_PATH, "dclm_reports.db"))
SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "change-this-secret-before-deployment")
ADMIN_PASSWORD = os.environ.get("DCLM_ADMIN_PASSWORD", "ChangeMe123!")

app = Flask(__name__)
app.secret_key = SECRET_KEY

# Unit headcounts transcribed from the supplied Sections.pdf register.
UNITS = {
    "Usher Section": 17,
    "Transport Section": 1,
    "Life Press": 1,
    "Children": 14,
    "Welfare Section": 4,
    "Accommodation": 2,
    "Prayer Warrior Section": 11,
    "Security": 11,
    "Electrical Section": 4,
    "Supermarket Attendance": 4,
    "Kitchen Workers": 12,
    "Counselling Units": 2,
    "Social Media & Online": 2,
    "Information Section": 5,
    "Water / Works": 2,
}
RETREAT_DAYS = {
    "Day 1": "24 December 2026",
    "Day 2": "25 December 2026",
    "Day 3": "26 December 2026",
    "Day 4": "27 December 2026",
    "Day 5": "28 December 2026",
}

def connect_db():
    # SQLite can create the database file, but it cannot create missing parent folders.
    db_directory = os.path.dirname(os.path.abspath(DB_PATH))
    os.makedirs(db_directory, exist_ok=True)
    con = sqlite3.connect(DB_PATH, timeout=30)
    con.row_factory = sqlite3.Row
    return con

def init_db():
    with connect_db() as con:
        con.execute("""
            CREATE TABLE IF NOT EXISTS reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                submitted_at TEXT NOT NULL,
                retreat_day TEXT NOT NULL,
                retreat_date TEXT NOT NULL,
                unit TEXT NOT NULL,
                expected_count INTEGER NOT NULL,
                present_count INTEGER NOT NULL,
                leader_name TEXT NOT NULL,
                leader_phone TEXT NOT NULL,
                progress TEXT NOT NULL,
                challenges TEXT,
                recommendations TEXT,
                signature_name TEXT NOT NULL
            )
        """)
        con.commit()

def admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get("admin_logged_in"):
            return redirect(url_for("admin_login", next=request.path))
        return fn(*args, **kwargs)
    return wrapper

@app.context_processor
def inject_globals():
    return {"retreat_days": RETREAT_DAYS, "units": UNITS}

@app.route("/", methods=["GET", "POST"])
def report_form():
    if request.method == "POST":
        day = request.form.get("retreat_day", "")
        unit = request.form.get("unit", "")
        leader = request.form.get("leader_name", "").strip()
        phone = request.form.get("leader_phone", "").strip()
        progress = request.form.get("progress", "").strip()
        challenges = request.form.get("challenges", "").strip()
        recommendations = request.form.get("recommendations", "").strip()
        signature = request.form.get("signature_name", "").strip()

        if day not in RETREAT_DAYS or unit not in UNITS:
            flash("Please select a valid retreat day and unit.", "error")
            return redirect(url_for("report_form"))
        try:
            present = int(request.form.get("present_count", ""))
        except (TypeError, ValueError):
            present = -1
        expected = UNITS[unit]
        if not leader or not phone or not progress or not signature:
            flash("Please complete all required fields.", "error")
            return redirect(url_for("report_form"))
        if present < 0 or present > expected:
            flash(f"Attendance must be between 0 and {expected} for {unit}.", "error")
            return redirect(url_for("report_form"))

        with connect_db() as con:
            con.execute("""
                INSERT INTO reports (
                    submitted_at, retreat_day, retreat_date, unit, expected_count,
                    present_count, leader_name, leader_phone, progress, challenges,
                    recommendations, signature_name
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                datetime.now().astimezone().isoformat(timespec="seconds"),
                day, RETREAT_DAYS[day], unit, expected, present, leader, phone,
                progress, challenges, recommendations, signature
            ))
            con.commit()
        return render_template("success.html", day=day, unit=unit)
    return render_template("form.html")

@app.route("/admin/login", methods=["GET", "POST"])
def admin_login():
    if request.method == "POST":
        password = request.form.get("password", "")
        if password == ADMIN_PASSWORD:
            session["admin_logged_in"] = True
            return redirect(request.args.get("next") or url_for("admin_reports"))
        flash("Incorrect administrator password.", "error")
    return render_template("login.html")

@app.route("/admin/logout")
def admin_logout():
    session.clear()
    return redirect(url_for("admin_login"))

@app.route("/admin")
@admin_required
def admin_reports():
    day_filter = request.args.get("day", "")
    unit_filter = request.args.get("unit", "")
    query = "SELECT * FROM reports WHERE 1=1"
    params = []
    if day_filter in RETREAT_DAYS:
        query += " AND retreat_day=?"; params.append(day_filter)
    if unit_filter in UNITS:
        query += " AND unit=?"; params.append(unit_filter)
    query += " ORDER BY id DESC"
    with connect_db() as con:
        reports = con.execute(query, params).fetchall()
        total = con.execute("SELECT COUNT(*) FROM reports").fetchone()[0]
    return render_template("admin.html", reports=reports, total=total,
                           selected_day=day_filter, selected_unit=unit_filter)

@app.route("/admin/export.csv")
@admin_required
def export_csv():
    with connect_db() as con:
        rows = con.execute("SELECT * FROM reports ORDER BY id ASC").fetchall()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Submission ID","Submitted At","Retreat Day","Retreat Date","Unit",
                     "Expected","Present","Leader Name","Leader Phone","Progress",
                     "Challenges","Recommendations","Signature"])
    for r in rows:
        writer.writerow([r["id"],r["submitted_at"],r["retreat_day"],r["retreat_date"],
                         r["unit"],r["expected_count"],r["present_count"],r["leader_name"],
                         r["leader_phone"],r["progress"],r["challenges"],
                         r["recommendations"],r["signature_name"]])
    return Response("\ufeff" + output.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition":"attachment; filename=dclm_retreat_reports.csv"})

@app.route("/admin/report/<int:report_id>")
@admin_required
def report_detail(report_id):
    with connect_db() as con:
        report = con.execute("SELECT * FROM reports WHERE id=?", (report_id,)).fetchone()
    if report is None:
        abort(404)
    return render_template("detail.html", report=report)

@app.route("/health")
def health():
    return {"status": "ok", "application": "DCLM December 2026 Retreat Reporting Portal"}

init_db()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
