from __future__ import annotations
import os
import sys

# Ensure backend directory is in sys.path for direct executions
current_dir = os.path.dirname(os.path.abspath(__file__))
backend_dir = os.path.dirname(current_dir)
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from app.api import machines, conversion, simulation, verification, examples

app = FastAPI(
    title="StateShift API",
    description="Mathematical conversion, simulation, and verification engine for Mealy and Moore machines.",
    version="1.0.0"
)

# Enable CORS for local development and web clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers under /api prefix and root for flexible serverless path routing
app.include_router(machines.router, prefix="/api")
app.include_router(conversion.router, prefix="/api")
app.include_router(simulation.router, prefix="/api")
app.include_router(verification.router, prefix="/api")
app.include_router(examples.router, prefix="/api")

app.include_router(machines.router)
app.include_router(conversion.router)
app.include_router(simulation.router)
app.include_router(verification.router)
app.include_router(examples.router)


@app.get("/api/health", tags=["Health"])
@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": "StateShift Engine",
        "version": "1.0.0"
    }


@app.get("/api/info", tags=["Root"])
@app.get("/info", tags=["Root"])
def root_info():
    return {
        "name": "StateShift Backend",
        "docs_url": "/docs",
        "health_check": "/api/health"
    }


# Path to built frontend
frontend_dist = os.path.abspath(os.path.join(backend_dir, "..", "frontend", "dist"))

if os.path.exists(frontend_dist):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dist, "assets")), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        file_path = os.path.join(frontend_dist, full_path)
        if os.path.exists(file_path) and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(frontend_dist, "index.html"))
else:
    @app.get("/", tags=["Root"])
    def root_fallback():
        return root_info()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
