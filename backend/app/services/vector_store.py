import os
from typing import List
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_openai import OpenAIEmbeddings
from langchain_community.vectorstores import Chroma
from langchain_core.documents import Document
from app.core.config import settings

def chunk_text(text: str, source_name: str) -> List[Document]:
    """Splits text into chunks of 1000 characters with a 200-character overlap."""
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
        length_function=len,
    )
    chunks = text_splitter.split_text(text)
    return [Document(page_content=chunk, metadata={"source": source_name}) for chunk in chunks]

def get_vector_store(username: str) -> Chroma:
    """Initializes and returns a Chroma vector store for the user profile.
    
    Raises a ValueError if the OpenAI API Key is missing.
    """
    if not settings.openai_api_key:
        raise ValueError(
            "OPENAI_API_KEY is not configured in the backend .env file. "
            "Please provide a valid OpenAI API Key to perform embeddings."
        )
    
    persist_directory = os.path.abspath(settings.chroma_db_dir)
    os.makedirs(persist_directory, exist_ok=True)
    
    embeddings = OpenAIEmbeddings(
        openai_api_key=settings.openai_api_key,
        model="text-embedding-3-small"
    )
    
    # Collection names in Chroma must be 3-63 chars, start/end alphanumeric, contain alphanumeric, _ or -
    # We sanitize the username here to be safe
    sanitized_username = "".join([c for c in username.lower() if c.isalnum() or c in ("_", "-")])
    collection_name = f"user-{sanitized_username}"
    
    vector_store = Chroma(
        collection_name=collection_name,
        embedding_function=embeddings,
        persist_directory=persist_directory
    )
    return vector_store

def add_text_to_store(username: str, text: str, source_name: str) -> int:
    """Chunks text and inserts the document fragments into the user's vector database."""
    documents = chunk_text(text, source_name)
    if not documents:
        return 0
    vector_store = get_vector_store(username)
    vector_store.add_documents(documents)
    return len(documents)

def get_all_documents(username: str) -> List[Document]:
    """Retrieves all chunked documents stored for a user in Chroma."""
    vector_store = get_vector_store(username)
    results = vector_store.get()
    documents = []
    if results and "documents" in results and results["documents"]:
        for doc, meta in zip(results["documents"], results["metadatas"]):
            documents.append(Document(page_content=doc, metadata=meta or {}))
    return documents

def delete_document_from_store(username: str, source_name: str) -> bool:
    """Deletes all chunks/embeddings for a specific source document from the user's vector database."""
    vector_store = get_vector_store(username)
    vector_store.delete(where={"source": source_name})
    return True

