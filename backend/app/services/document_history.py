import os
import json
from datetime import datetime
import math

HISTORY_FILE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "document_history.json"))

def _load_history():
    if not os.path.exists(HISTORY_FILE):
        return {}
    try:
        with open(HISTORY_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}

def _save_history(history):
    try:
        with open(HISTORY_FILE, "w", encoding="utf-8") as f:
            json.dump(history, f, indent=2)
        return True
    except Exception:
        return False

def format_size(bytes_count):
    if bytes_count == 0:
        return "0 Bytes"
    k = 1024
    sizes = ["Bytes", "KB", "MB", "GB"]
    i = int(math.floor(math.log(bytes_count) / math.log(k)))
    return f"{round(bytes_count / (k ** i), 2)} {sizes[i]}"

def add_document_to_history(username: str, filename: str, size_bytes: int) -> dict:
    username = username.strip().lower()
    history = _load_history()
    
    if username not in history:
        history[username] = []
        
    # Remove older entry if same file name uploaded again to keep list unique
    history[username] = [doc for doc in history[username] if doc["filename"] != filename]
    
    new_doc = {
        "filename": filename,
        "size": format_size(size_bytes),
        "upload_time": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }
    
    history[username].append(new_doc)
    _save_history(history)
    return new_doc

def get_user_document_history(username: str) -> list:
    username = username.strip().lower()
    history = _load_history()
    return history.get(username, [])

def delete_document_from_history(username: str, filename: str) -> bool:
    username = username.strip().lower()
    history = _load_history()
    
    if username in history:
        original_len = len(history[username])
        history[username] = [doc for doc in history[username] if doc["filename"] != filename]
        if len(history[username]) < original_len:
            _save_history(history)
            return True
    return False
