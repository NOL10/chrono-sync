from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
import os
from auth import router as auth_router
from api.sleep import router as sleep_router
from api.emotion import router as emotion_router
from api.circadian import router as circadian_router
from api.fusion import router as fusion_router
from routers.history import router as history_router
from typing import Optional
from datetime import datetime

app = FastAPI(title="ChronoSync API", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include all routers with /api prefix for Kubernetes ingress routing
app.include_router(auth_router, prefix="/api")
app.include_router(sleep_router, prefix="/api")
app.include_router(emotion_router, prefix="/api")
app.include_router(circadian_router, prefix="/api")
app.include_router(fusion_router, prefix="/api")
app.include_router(history_router, prefix="/api")

OUTPUT_DIR = "output"

@app.get("/output/{file_path:path}")
async def serve_output_files(file_path: str):
    """
    Serve ANY file from the output/ directory including:
    - CSV
    - PNG
    - JSON
    - ZIP
    - Nested folders
    Works with:
        http://localhost:8000/output/file.csv
        http://localhost:8000/output/sleep/file.png
        http://localhost:8000/output/emotion/user/file.json
    """
    full_path = os.path.join(OUTPUT_DIR, file_path)

    if not os.path.exists(full_path):
        raise HTTPException(status_code=404, detail="File not found")

    return FileResponse(full_path)

def parse_timestamp_from_filename(fname: str) -> datetime:
    """
    Extract timestamp from filenames such as:
    emotion_aryanarun_2025-11-27T19-42-31.825516_results.json
    sleep_aryanarun_2025-11-27T19-23-42.069995.csv
    circadian_fit_1764252973.676279.png (fallback to modification time)
    """
    try:
        parts = fname.split("_")
        for p in parts:
            if "T" in p and "-" in p:
                return datetime.fromisoformat(p.replace(".json", "").replace(".csv", "").replace(".png", ""))
    except:
        pass

    # fallback: file modification timestamp
    return None


@app.get("/history/{username}")
def get_user_history(
    username: str,
    latest: bool = Query(False),
    type: Optional[str] = Query(None),  # emotion / sleep / circadian
):
    """
    Returns stored results for a user.
    - If latest=true → return newest result only.
    - If type is provided → filter by emotion/sleep/circadian.
    """

    all_results = []

    # STEP 1 — SEARCH ROOT OUTPUT DIRECTORY (json/png/csv)
    for root, dirs, files in os.walk(OUTPUT_DIR):
        for file in files:
            lower = file.lower()

            if username.lower() not in lower:
                continue

            # TYPE FILTER
            if type:
                if type.lower() not in lower:
                    continue

            # Classification
            if "emotion" in lower:
                category = "emotion"
            elif "sleep" in lower:
                category = "sleep"
            elif "circadian" in lower:
                category = "circadian"
            else:
                continue

            # Full path
            full_path = os.path.join(root, file)

            # Timestamp
            ts = parse_timestamp_from_filename(file)
            if ts is None:
                ts = datetime.fromtimestamp(os.path.getmtime(full_path))

            # Prepare entry
            all_results.append({
                "filename": file,
                "category": category,
                "timestamp": ts.isoformat(),
                "path": "/" + full_path.replace("\\", "/")  # serve via static
            })

    if not all_results:
        raise HTTPException(status_code=404, detail="No results found for this user.")

    # STEP 2 — SORT BY newest first
    all_results.sort(key=lambda x: x["timestamp"], reverse=True)

    # STEP 3 — return only latest if asked
    if latest:
        return {
            "status": "success",
            "latest": all_results[0]
        }

    # OTHERWISE RETURN ALL
    return {
        "status": "success",
        "count": len(all_results),
        "results": all_results
    }

@app.get("/")
def root():
    return {
        "message": "Welcome to ChronoSync API",
        "docs": "/docs",
        "endpoints": [
            "/api/auth/register",
            "/api/auth/login",
            "/api/analyze/sleep",
            "/api/analyze/emotion",
            "/api/analyze/circadian",
            "/api/fusion"
        ]
    }

@app.get("/api")
def api_root():
    return {
        "message": "ChronoSync API v2.0",
        "status": "healthy"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8001,
        reload=True
    )
