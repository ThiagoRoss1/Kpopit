import logging
import os
from flask import Flask, request, g, jsonify
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge
from werkzeug.middleware.proxy_fix import ProxyFix
from routes.admin import admin_bp
from routes.tasks import tasks_bp
from utils.env import load_local_env, require_isolated_startup
from services.get_db import init_app
from routes.games.blurry import blurry_bp
from routes.games.classic import classic_bp
from routes.games.inkit import inkit_bp
from routes.games.pixelated import pixelated_bp
from routes.games.restore import restore_bp
from services.restore_service import GAME_STATE_MAX_BYTES
from utils.convert_to_webp import AVATAR_MAX_BYTES
from routes.users import user_bp
from routes.idols import idol_bp
from routes.game_logic import game_logic_bp
from routes.general import general_bp
from routes.ranking import ranking_bp
from routes.session_info import session_info
from routes.idols_page.idols_page import idols_page_bp
from routes.auth import auth_bp
from routes.email import email_bp
from routes.collections.collections import collections_bp
from routes.profile import profile_bp
from routes.calendar import calendar_bp
from routes.albums_page.albums_page import albums_page_bp
from routes.idol_xp import idol_xp_bp
from utils.rate_limiter import limiter
from utils.log_redaction import install_token_redaction
from flask_limiter import RateLimitExceeded
from services.collections_service import COLLECTION_ENABLED
from services.profile_service import PUBLIC_PROFILE_ENABLED
from services.calendar_service import CALENDAR_ENABLED
from services.xp_service import IDOL_XP_ENABLED
from services.inkit_mode import INKIT_ENABLED
load_local_env()
require_isolated_startup()

# Without this, logger.info/warning calls across the app are dropped (Python's default
# last-resort handler only prints WARNING+ without names or timestamps).
logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
# Request logs must never show a user token (the legacy /<user_token> routes put one in the path).
install_token_redaction()

# Global variables
DB_URL = os.getenv("DB_URL")
ADMIN_ENABLED = os.getenv("ADMIN_ENABLED", "false").lower() == "true"
FLASK_ENV = os.getenv("FLASK_ENV", "production").lower()
FRONTEND_URL = os.getenv("FRONTEND_URL")
MAINTENANCE_MODE = os.getenv("MAINTENANCE_MODE", "false").lower() == "true"
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
if not JWT_SECRET_KEY or len(JWT_SECRET_KEY) < 32:
    raise RuntimeError("JWT_SECRET_KEY not set in environment variables (min 32 chars).")

app = Flask(__name__)
app.json.sort_keys = False
app.config["MAX_CONTENT_LENGTH"] = 20 * 1024 * 1024 # 20 MB limit for incoming requests to prevent attacks and accidental overload. Adjust as needed.

# Trust one proxy hop (Railway) for scheme, host and address. Behind Cloudflare that address may be a
# proxy's, so the rate limits read the player's IP through client_ip (utils/rate_limiter.py).
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

init_app(app)
limiter.init_app(app)

@app.errorhandler(RateLimitExceeded)
def handle_rate_limit_exceeded(e):
    response = jsonify({"error": "Too many requests. Please try again later."})
    response.status_code = 429
    # Preserve Retry-After from Flask-Limiter so clients can back off correctly.
    for name, value in e.get_headers():
        if name.lower() == "retry-after":
            response.headers[name] = value
    return response

if FLASK_ENV == "development":
    CORS(app, resources={r"/*": {"origins": "*"}}, supports_credentials=True, expose_headers=["Retry-After"])

else:
    urls_string = FRONTEND_URL if FRONTEND_URL else ""
    frontend_urls = urls_string.split(",")
    CORS(app, resources={r"/*": {"origins": frontend_urls}}, supports_credentials=True, expose_headers=["Retry-After"])

@app.before_request
def check_maintenance_mode():
    """Check if the application is in maintenance mode before processing any request"""
    if MAINTENANCE_MODE and request.path.startswith("/api"):
        if request.method == "OPTIONS":
            return
        return jsonify({"error": "The service is currently under maintenance. Please try again later."}), 503 

# Routes whose real bodies are far below the global cap get their own, set before any hook reads
# the body, so werkzeug answers 413 without buffering the rest.
ROUTE_BODY_CAPS = {
    "users.get_game_state": GAME_STATE_MAX_BYTES,
    "users.update_avatar_webp": AVATAR_MAX_BYTES,
}

@app.before_request
def cap_route_body():
    cap = ROUTE_BODY_CAPS.get(request.endpoint or "")
    if cap is not None:
        request.max_content_length = cap

@app.errorhandler(RequestEntityTooLarge)
def handle_request_too_large(_error):
    return jsonify({"error": "Request body is too large"}), 413

@app.before_request
def reject_non_object_json():
    """Every JSON route reads `.get` on the body: a list, string, null or broken JSON gets a JSON
    400 here instead of an HTML 500 inside the handler. An empty body is left to the route."""
    if request.path.startswith("/api") and request.is_json and request.get_data():
        if not isinstance(request.get_json(silent=True), dict):
            return jsonify({"error": "Request body must be a JSON object"}), 400

@app.before_request
def load_gamemode():
    """Load gamemode from request args before each request"""
    g.gamemode_id = request.args.get("gamemode_id", default=1, type=int)
    
# Admin blueprint - Register routes
if ADMIN_ENABLED:
    app.register_blueprint(admin_bp)

# Session Info blueprint - Analytics data route
app.register_blueprint(session_info, url_prefix="/api")

# Tasks blueprint - Backup route
app.register_blueprint(tasks_bp, url_prefix="/api")

# Idols List blueprint - Entire idols list
app.register_blueprint(idol_bp, url_prefix="/api")

# Blurry game blueprint - Register routes
app.register_blueprint(blurry_bp, url_prefix="/api")

# Classic game blueprint - Register routes
app.register_blueprint(classic_bp, url_prefix="/api")

# Pixelated game blueprint - Register routes
app.register_blueprint(pixelated_bp, url_prefix="/api")

# InkIt game blueprint - the 4th daily mode, off until INKIT_ENABLED
if INKIT_ENABLED:
    app.register_blueprint(inkit_bp, url_prefix="/api")

# Restore session blueprint - Per-mode game state for authenticated users
app.register_blueprint(restore_bp, url_prefix="/api")

# Users blueprint - User token generation and stats routes
app.register_blueprint(user_bp, url_prefix="/api")

# Game logic blueprint - Register yesterday's idol pick route
app.register_blueprint(game_logic_bp, url_prefix="/api")

# General routes blueprint - Reset timer route
app.register_blueprint(general_bp, url_prefix="/api")

# Ranking routes blueprint - Daily users count and rank routes
app.register_blueprint(ranking_bp, url_prefix="/api")

# Idols page blueprint - Register idols page route
app.register_blueprint(idols_page_bp, url_prefix="/api")

# Albums page blueprint - Albums list and album pages
app.register_blueprint(albums_page_bp, url_prefix="/api")

# Auth blueprint - Register, login, logout, refresh, me, claim routes
app.register_blueprint(auth_bp, url_prefix="/api")

# Email blueprint - Register email verification and password reset routes
app.register_blueprint(email_bp, url_prefix="/api")

# Collection blueprint - Register collection routes
if COLLECTION_ENABLED:
    app.register_blueprint(collections_bp, url_prefix="/api")

# Public profile blueprint - /profile/<username>, off until PUBLIC_PROFILE_ENABLED
if PUBLIC_PROFILE_ENABLED:
    app.register_blueprint(profile_bp, url_prefix="/api")

# Calendar blueprint - past challenge days, off until CALENDAR_ENABLED
if CALENDAR_ENABLED:
    app.register_blueprint(calendar_bp, url_prefix="/api")

# Idol XP blueprint - idol selection, XP and potion, off until IDOL_XP_ENABLED
if IDOL_XP_ENABLED:
    app.register_blueprint(idol_xp_bp, url_prefix="/api")


if __name__ == "__main__":
    app.run(debug=True, load_dotenv=False)  # .env comes only from load_local_env()
