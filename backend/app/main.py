import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.endpoints import router as api_router
from app.core.config import settings

app = FastAPI(
    title="Exam Prep Agentic AI Backend",
    description="FastAPI Backend for Student Exam Preparation with LangGraph Agents and ChromaDB",
    version="1.0.0"
)

# CORS configurations - Allow local Next.js server to fetch resources
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For local development ease, allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include the endpoints under the "/api" route prefix
app.include_router(api_router, prefix="/api")

@app.get("/")
def read_root():
    return {
        "status": "healthy",
        "app_name": "Exam Prep Agentic AI Backend",
        "model": settings.llm_model_name
    }

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=True
    )
