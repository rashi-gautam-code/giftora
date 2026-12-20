from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from .database import Base, engine
from . import models
from .routers import groups, members

Base.metadata.create_all(bind=engine)
app = FastAPI(title="Giftora")
app.include_router(groups.router)
app.include_router(members.router)

app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/")
def home():
    return FileResponse("static/index.html")


@app.get("/api/health")
def health():
    return {"status": "ok", "app": "Giftora"}