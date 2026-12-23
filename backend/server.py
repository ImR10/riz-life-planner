import os
from pathlib import Path

from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.main import create_app

WEB = Path(__file__).resolve().parent / "planner-web"
SUMMARY_PATHS = {"/api/summary", "/api/cs/summary"}

app = create_app(docs=False)
app.mount("/assets", StaticFiles(directory=WEB / "assets", check_dir=False), name="frontend-assets")


@app.get("/", include_in_schema=False)
def frontend():
    return FileResponse(WEB / "index.html", headers={"Cache-Control": "no-store"})


@app.middleware("http")
async def private_api(request, call_next):
    path = request.url.path.rstrip("/")
    if path in SUMMARY_PATHS and os.getenv("RIZ_PLANNER_ENABLE_GEMINI") != "1":
        response = JSONResponse({"detail": "AI summaries are disabled for this deployment."}, 503)
    else:
        response = await call_next(request)
    if path == "/api" or path.startswith("/api/"):
        response.headers["Cache-Control"] = "private, no-store"
    return response
