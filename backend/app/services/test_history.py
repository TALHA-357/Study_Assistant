import os
import json
from datetime import datetime

TESTS_FILE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "attempted_tests.json"))

def _load_attempts():
    if not os.path.exists(TESTS_FILE):
        return {}
    try:
        with open(TESTS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}

def _save_attempts(attempts):
    try:
        with open(TESTS_FILE, "w", encoding="utf-8") as f:
            json.dump(attempts, f, indent=2)
        return True
    except Exception:
        return False

def save_attempt(username: str, quiz: dict, answers: dict, score: int, total_questions: int) -> dict:
    username = username.strip().lower()
    attempts = _load_attempts()
    
    if username not in attempts:
        attempts[username] = []
        
    new_attempt = {
        "id": f"attempt-{datetime.now().strftime('%Y%m%d%H%M%S%f')}",
        "timestamp": datetime.now().strftime("%b %d, %H:%M"),
        "quiz": quiz,
        "answers": answers,
        "score": score,
        "total_questions": total_questions
    }
    
    attempts[username].append(new_attempt)
    _save_attempts(attempts)
    return new_attempt

def get_user_attempts(username: str) -> list:
    username = username.strip().lower()
    attempts = _load_attempts()
    # Return reverse order so newest is at the top
    return list(reversed(attempts.get(username, [])))

def delete_attempt(username: str, attempt_id: str) -> bool:
    username = username.strip().lower()
    attempts = _load_attempts()
    
    if username in attempts:
        original_len = len(attempts[username])
        attempts[username] = [att for att in attempts[username] if att["id"] != attempt_id]
        if len(attempts[username]) < original_len:
            _save_attempts(attempts)
            return True
    return False
