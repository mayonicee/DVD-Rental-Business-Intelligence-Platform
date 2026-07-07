from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import os

from backend.routes import profitability, engagement, store, customer

app = FastAPI(
    title="DVD Rental Analytics API",
    description="Backend API untuk DVD Rental Analytics Dashboard",
    version="1.0.0"
)

# ─── CORS (izinkan frontend HTML mengakses API) ────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Register semua route ──────────────────────────────────────────────────────
app.include_router(profitability.router, prefix="/api", tags=["Profitability"])
app.include_router(engagement.router,    prefix="/api", tags=["Engagement"])
app.include_router(store.router,         prefix="/api", tags=["Store Performance"])
app.include_router(customer.router,      prefix="/api", tags=["Customer Segmentation"])

# ─── Serve frontend static files ──────────────────────────────────────────────
_ROOT = os.path.dirname(os.path.abspath(__file__))
_FRONTEND = os.path.join(_ROOT, "..", "frontend")

if os.path.exists(_FRONTEND):
    app.mount("/static", StaticFiles(directory=_FRONTEND), name="static")

    @app.get("/", include_in_schema=False)
    def serve_index():
        return FileResponse(os.path.join(_FRONTEND, "index.html"))

# ─── Health check ─────────────────────────────────────────────────────────────
@app.get("/api/health")
def health_check():
    from backend.database import can_connect
    db_ok = can_connect()
    return {
        "status": "ok",
        "database": "connected" if db_ok else "disconnected",
        "message": "DVD Rental Analytics API is running"
    }

@app.get("/api/docs-url")
def docs_url():
    return {"docs": "/docs", "redoc": "/redoc"}
