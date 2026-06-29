import os
import shutil
import tempfile
from typing import List, Optional
from fastapi import APIRouter, File, UploadFile, Form, HTTPException
from pydantic import BaseModel

from app.services.file_parser import extract_text_from_file
from app.services.vector_store import add_text_to_store
from app.agents.summarizer import summarize_study_material
from app.agents.quiz_generator import generate_study_quiz
from app.services.user_service import register_user, authenticate_user
from app.services.document_history import add_document_to_history, get_user_document_history

router = APIRouter()

class RegisterRequest(BaseModel):
    username: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str

class SummarizeRequest(BaseModel):
    username: str
    files: Optional[List[str]] = None

class QuizRequest(BaseModel):
    username: str
    num_mcq: int = 5
    num_fitb: int = 5
    num_tf: int = 5
    files: Optional[List[str]] = None

class DocumentsRequest(BaseModel):
    username: str

class SaveAttemptRequest(BaseModel):
    username: str
    quiz: dict
    answers: dict
    score: int
    total_questions: int

class DeleteDocumentRequest(BaseModel):
    username: str
    filename: str

class DeleteAttemptRequest(BaseModel):
    username: str
    attempt_id: str

@router.post("/auth/register")
async def register(request: RegisterRequest):
    """Registers a new user profile with a hashed password."""
    result = register_user(request.username, request.password)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["error"])
    return result

@router.post("/auth/login")
async def login(request: LoginRequest):
    """Authenticates user credentials."""
    is_valid = authenticate_user(request.username, request.password)
    if not is_valid:
        raise HTTPException(status_code=401, detail="Invalid username or password.")
    return {"success": True, "username": request.username.strip().lower()}

@router.post("/user-documents")
async def get_user_documents(request: DocumentsRequest):
    """Retrieves list of uploaded files for the logged in user."""
    try:
        docs = get_user_document_history(request.username)
        return {"username": request.username, "documents": docs}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/upload")
async def upload_files(
    files: List[UploadFile] = File(...),
    username: str = Form(...)
):
    """Handles uploading multiple PDF, DOCX, or PPTX documents for a user profile.
    
    Parses each file, splits the text, and stores chunk embeddings inside ChromaDB.
    Logs the upload to the user's document history log.
    """
    uploaded_files_info = []
    
    for file in files:
        # Create a temporary file to save the uploaded content
        suffix = os.path.splitext(file.filename)[1]
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
            try:
                # Read content to get file size
                content = await file.read()
                size_bytes = len(content)
                temp_file.write(content)
                temp_file_path = temp_file.name
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"Failed to save file {file.filename}: {str(e)}")
        
        # Parse the file and add to vector store
        try:
            text = extract_text_from_file(temp_file_path)
            if not text.strip():
                raise HTTPException(
                    status_code=400,
                    detail=f"File '{file.filename}' is empty or contains no readable text."
                )
            
            chunks_count = add_text_to_store(username, text, file.filename)
            # Log file in document history
            add_document_to_history(username, file.filename, size_bytes)
            
            uploaded_files_info.append({
                "filename": file.filename,
                "chunks_processed": chunks_count,
                "status": "success"
            })
        except ValueError as ve:
            raise HTTPException(status_code=400, detail=str(ve))
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error processing file '{file.filename}': {str(e)}")
        finally:
            # Clean up temp file
            if os.path.exists(temp_file_path):
                os.remove(temp_file_path)
                
    return {
        "username": username,
        "files": uploaded_files_info,
        "message": f"Successfully uploaded and processed {len(files)} file(s)."
    }

@router.post("/summarize")
async def summarize(request: SummarizeRequest):
    """Executes the summarization agent to extract major concepts and points from the user's documents."""
    try:
        result = summarize_study_material(request.username, request.files)
        if not result["success"]:
            raise HTTPException(status_code=400, detail=result["error"])
        return result
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/generate-quiz")
async def generate_quiz(request: QuizRequest):
    """Executes the quiz generation agent to build practice questions according to user count settings."""
    try:
        result = generate_study_quiz(
            username=request.username,
            num_mcq=request.num_mcq,
            num_fitb=request.num_fitb,
            num_tf=request.num_tf,
            files=request.files
        )
        if not result["success"]:
            raise HTTPException(status_code=400, detail=result["error"])
        return result
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/save-attempted-test")
async def save_attempted_test(request: SaveAttemptRequest):
    """Saves a user's completed test attempt details."""
    try:
        from app.services.test_history import save_attempt
        result = save_attempt(
            username=request.username,
            quiz=request.quiz,
            answers=request.answers,
            score=request.score,
            total_questions=request.total_questions
        )
        return {"success": True, "attempt": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/user-attempts")
async def get_user_attempts_endpoint(request: DocumentsRequest):
    """Retrieves list of all saved test attempts for the user."""
    try:
        from app.services.test_history import get_user_attempts
        attempts = get_user_attempts(request.username)
        return {"username": request.username, "attempts": attempts}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/delete-document")
async def delete_document(request: DeleteDocumentRequest):
    """Deletes a document from the user's vector store and history."""
    try:
        from app.services.vector_store import delete_document_from_store
        delete_document_from_store(request.username, request.filename)
        
        from app.services.document_history import delete_document_from_history
        deleted = delete_document_from_history(request.username, request.filename)
        
        if not deleted:
            raise HTTPException(status_code=404, detail=f"Document '{request.filename}' not found in user history.")
            
        return {"success": True, "message": f"Successfully deleted document '{request.filename}'."}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/delete-attempt")
async def delete_attempt_route(request: DeleteAttemptRequest):
    """Deletes a test attempt from the user's history."""
    try:
        from app.services.test_history import delete_attempt
        deleted = delete_attempt(request.username, request.attempt_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Test attempt not found or could not be deleted.")
        return {"success": True, "message": "Successfully deleted test attempt."}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
