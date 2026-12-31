import sqlite3
import json
import os
import shutil
from datetime import datetime
from functools import wraps
from flask import Flask, request, jsonify, send_from_directory, session

app = Flask(__name__, static_folder=".", static_url_path="")
app.secret_key = os.environ.get("MEDICARE_SECRET_KEY", "dev-change-this-secret")
ADMIN_PIN = os.environ.get("MEDICARE_ADMIN_PIN", "1234")
ALLOWED_ORDER_STATUSES = {"Order Placed", "Preparing", "Ready", "Dispatched", "Cancelled"}
ALLOWED_TOKEN_STATUSES = {"Waiting", "In Consult / Done", "Cancelled"}


def is_admin():
    return session.get("admin_authenticated") is True


def admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not is_admin():
            return jsonify({"error": "Admin authentication required"}), 401
        return fn(*args, **kwargs)
    return wrapper


@app.route("/api/admin/status", methods=["GET"])
def admin_status():
    return jsonify({"authenticated": is_admin()})


@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    data = request.get_json(silent=True) or {}
    pin = str(data.get("pin", "")).strip()
    if pin and pin == ADMIN_PIN:
        session["admin_authenticated"] = True
        return jsonify({"authenticated": True})
    return jsonify({"error": "Invalid PIN"}), 401


@app.route("/api/admin/logout", methods=["POST"])
def admin_logout():
    session.clear()
    return jsonify({"authenticated": False})


DB = "medicare.db"


def get_db():
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    c = conn.cursor()

    c.execute("""
        CREATE TABLE IF NOT EXISTS tokens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            token_code TEXT,
            token_number INTEGER,
            current_token INTEGER,
            patient_name TEXT,
            disease TEXT,
            hospital TEXT,
            doctor TEXT,
            slot TEXT,
            fee INTEGER,
            status TEXT DEFAULT 'Waiting',
            created_at TEXT
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_code TEXT,
            pharmacy TEXT,
            items_json TEXT,
            total INTEGER,
            status TEXT DEFAULT 'Order Placed',
            created_at TEXT
        )
    """)

    conn.commit()
    conn.close()


# --- Serve Frontend Pages ---
@app.route("/")
def serve_index():
    return send_from_directory(".", "index.html")


@app.route("/signin")
def serve_signin():
    return send_from_directory(".", "signin.html")


@app.route("/admin")
def serve_admin():
    return send_from_directory(".", "admin.html")


# --- Token APIs ---
@app.route("/api/tokens", methods=["GET"])
def list_tokens():
    conn = get_db()
    rows = conn.execute("SELECT * FROM tokens ORDER BY id DESC").fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@app.route("/api/tokens", methods=["POST"])
def create_token():
    data = request.get_json(silent=True) or {}
    patient_name = str(data.get("patientName", "")).strip() or "Guest Patient"
    disease = str(data.get("disease", "")).strip() or "General Checkup"
    hospital = str(data.get("hospital", "")).strip() or "General Hospital"
    doctor = str(data.get("doctor", "")).strip() or "Duty Doctor"
    slot = str(data.get("slot", "")).strip() or "Next Available"

    try:
        fee = int(data.get("fee", 300))
        base_current = int(data.get("currentToken", 1))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid fee or queue value"}), 400

    if fee < 0 or base_current < 0:
        return jsonify({"error": "Fee and queue numbers must be non-negative"}), 400

    conn = get_db()
    cur = conn.cursor()

    count = cur.execute(
        "SELECT COUNT(*) FROM tokens WHERE doctor = ?", (doctor,)
    ).fetchone()[0]
    next_number = base_current + 1 + count
    token_code = f"TKN-{1000 + next_number}"

    cur.execute(
        """
        INSERT INTO tokens
        (token_code, token_number, current_token, patient_name, disease, hospital, doctor, slot, fee, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Waiting', ?)
        """,
        (
            token_code,
            next_number,
            base_current,
            patient_name,
            disease,
            hospital,
            doctor,
            slot,
            fee,
            datetime.now().strftime("%I:%M %p"),
        ),
    )
    conn.commit()
    new_id = cur.lastrowid
    row = dict(conn.execute("SELECT * FROM tokens WHERE id = ?", (new_id,)).fetchone())
    conn.close()
    return jsonify(row), 201


@app.route("/api/tokens/<int:token_id>/advance", methods=["POST"])
@admin_required
def advance_token(token_id):
    conn = get_db()
    row = conn.execute("SELECT * FROM tokens WHERE id = ?", (token_id,)).fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "Token not found"}), 404

    new_current = min(row["token_number"], row["current_token"] + 1)
    new_status = "In Consult / Done" if new_current >= row["token_number"] else "Waiting"
    conn.execute(
        "UPDATE tokens SET current_token = ?, status = ? WHERE id = ?",
        (new_current, new_status, token_id),
    )
    conn.commit()
    updated = dict(conn.execute("SELECT * FROM tokens WHERE id = ?", (token_id,)).fetchone())
    conn.close()
    return jsonify(updated)


@app.route("/api/tokens/<int:token_id>/status", methods=["POST"])
@admin_required
def update_token_status(token_id):
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip()
    if status not in ALLOWED_TOKEN_STATUSES:
        return jsonify({"error": "Invalid token status"}), 400

    conn = get_db()
    cur = conn.execute("UPDATE tokens SET status = ? WHERE id = ?", (status, token_id))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Token not found"}), 404
    return jsonify({"ok": True, "status": status})


# --- Pharmacy Order APIs ---
@app.route("/api/orders", methods=["GET"])
def list_orders():
    pharmacy = request.args.get("pharmacy", "").strip()
    conn = get_db()
    if pharmacy and pharmacy != "ALL":
        rows = conn.execute(
            "SELECT * FROM orders WHERE pharmacy = ? ORDER BY id DESC", (pharmacy,)
        ).fetchall()
    else:
        rows = conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall()
    conn.close()

    result = []
    for r in rows:
        item = dict(r)
        try:
            item["items"] = json.loads(item["items_json"])
        except Exception:
            item["items"] = [item["items_json"]]
        result.append(item)
    return jsonify(result)


@app.route("/api/orders", methods=["POST"])
def create_order():
    data = request.get_json(silent=True) or {}
    pharmacy = str(data.get("pharmacy", "")).strip()
    raw_items = data.get("items") or []
    items = [str(x).strip() for x in raw_items if str(x).strip()]

    try:
        total = int(data.get("total", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid order total"}), 400

    if not pharmacy:
        return jsonify({"error": "Pharmacy is required"}), 400
    if not items:
        return jsonify({"error": "Add at least one medicine item"}), 400
    if total <= 0:
        return jsonify({"error": "Order total must be greater than ₹0"}), 400

    conn = get_db()
    cur = conn.cursor()
    count = cur.execute("SELECT COUNT(*) FROM orders").fetchone()[0]
    order_code = f"ORD-{1001 + count}"

    cur.execute(
        """
        INSERT INTO orders (order_code, pharmacy, items_json, total, status, created_at)
        VALUES (?, ?, ?, ?, 'Order Placed', ?)
        """,
        (
            order_code,
            pharmacy,
            json.dumps(items),
            total,
            datetime.now().strftime("%I:%M %p"),
        ),
    )
    conn.commit()
    new_id = cur.lastrowid
    conn.close()
    return jsonify({"id": new_id, "order_code": order_code, "status": "Order Placed"}), 201


@app.route("/api/orders/<int:order_id>/status", methods=["POST"])
@admin_required
def update_order_status(order_id):
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip()
    if status not in ALLOWED_ORDER_STATUSES:
        return jsonify({"error": "Invalid order status"}), 400

    conn = get_db()
    cur = conn.execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Order not found"}), 404
    return jsonify({"ok": True, "status": status})


def backup_db():
    if os.path.exists(DB):
        os.makedirs("backups", exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        shutil.copy2(DB, os.path.join("backups", f"medicare_{stamp}.db"))
@app.route("/api/admin/clear-test-data", methods=["POST"])
@admin_required
def clear_test_data():
    conn = get_db()
    conn.execute("DELETE FROM tokens")
    conn.execute("DELETE FROM orders")
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


if __name__ == "__main__":
    init_db()
    if os.environ.get("MEDICARE_BACKUP_ON_START") == "1":
        backup_db()
    debug_mode = os.environ.get("MEDICARE_DEBUG", "0") == "1"
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="127.0.0.1", debug=debug_mode, port=port)