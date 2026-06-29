import os
import json
import hashlib

USERS_FILE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "users.json"))

def _load_users():
    if not os.path.exists(USERS_FILE):
        return {}
    try:
        with open(USERS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}

def _save_users(users):
    try:
        with open(USERS_FILE, "w", encoding="utf-8") as f:
            json.dump(users, f, indent=2)
        return True
    except Exception:
        return False

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()

def register_user(username: str, password: str) -> dict:
    username = username.strip().lower()
    if not username or not password:
        return {"success": False, "error": "Username and password cannot be empty."}
    
    # Restrict usernames to alphanumeric, underscores, and dashes for ChromaDB collection safety
    if not all(c.isalnum() or c in ('_', '-') for c in username):
        return {"success": False, "error": "Username must only contain letters, numbers, underscores, or dashes."}
        
    users = _load_users()
    if username in users:
        return {"success": False, "error": "Username already exists."}
    
    users[username] = {
        "password": hash_password(password)
    }
    
    if _save_users(users):
        return {"success": True, "message": "User registered successfully."}
    else:
        return {"success": False, "error": "Failed to save user database."}

def authenticate_user(username: str, password: str) -> bool:
    username = username.strip().lower()
    users = _load_users()
    if username not in users:
        return False
    return users[username]["password"] == hash_password(password)
