from enum import Enum
from typing import List, Dict, Any, Optional, Union
from pydantic import BaseModel, Field
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from langgraph.graph import StateGraph, END
from app.core.config import settings
from app.services.vector_store import get_all_documents

# Pydantic Schema for Quiz JSON representation
class QuestionType(str, Enum):
    MCQ = "MCQ"
    FITB = "Fill-in-the-blank"
    TF = "True/False"

class QuizQuestion(BaseModel):
    id: str = Field(description="Unique question identifier, e.g. 'q1', 'q2'")
    type: QuestionType = Field(description="Question type: MCQ, Fill-in-the-blank, or True/False")
    question_text: str = Field(description="The question prompt. For Fill-in-the-blanks, use '_______' to represent the blank space.")
    options: Optional[List[str]] = Field(default=None, description="For MCQ, list 4 multiple-choice options. For True/False, list ['True', 'False']. Leave empty or None for Fill-in-the-blanks.")
    correct_answer: str = Field(description="The correct answer string. For MCQ and True/False, it MUST match one of the options. For Fill-in-the-blank, it is the exact word/phrase that fills the blank.")
    explanation: str = Field(description="A brief explanation describing why this answer is correct based on the text.")

class StudyQuiz(BaseModel):
    questions: List[QuizQuestion] = Field(description="List of practice exam questions")

# LangGraph State
class QuizState(BaseModel):
    username: str
    num_mcq: int
    num_fitb: int
    num_tf: int
    files: List[str] = []
    context: str = ""
    generated_quiz: Union[StudyQuiz, None] = None
    validation_feedback: str = ""
    attempts: int = 0
    error: str = ""

def retrieve_context_node(state: QuizState) -> Dict[str, Any]:
    """Retrieves and consolidates all texts from Chroma DB for the user profile."""
    try:
        docs = get_all_documents(state.username)
        if not docs:
            return {"error": "No documents found. Please upload study files first."}
        
        if state.files:
            docs = [doc for doc in docs if doc.metadata.get("source") in state.files]
            if not docs:
                return {"error": f"No content found for the selected files: {', '.join(state.files)}"}
                
        # Merge contents to feed the generator. Limit length to avoid context window explosion.
        merged_text = ""
        total_chars = 0
        for doc in docs:
            merged_text += f"\n[Source: {doc.metadata.get('source', 'Unknown')}]\n{doc.page_content}\n"
            total_chars += len(doc.page_content)
            if total_chars > 100000: # Approx 25k tokens limit
                merged_text += "\n...[Context Truncated for Length]...\n"
                break
                
        return {"context": merged_text}
    except Exception as e:
        return {"error": f"Failed to retrieve context documents: {str(e)}"}

def generate_quiz_node(state: QuizState) -> Dict[str, Any]:
    """Generates the quiz based on count specifications and retrieved context by invoking parallel calls for each question type."""
    if state.error:
        return {}
        
    llm = ChatOpenAI(
        model=settings.llm_model_name,
        openai_api_key=settings.openai_api_key,
        temperature=0.4
    )
    structured_llm = llm.with_structured_output(StudyQuiz)
    
    from concurrent.futures import ThreadPoolExecutor
    
    def generate_questions_for_type(q_type: str, count: int) -> List[QuizQuestion]:
        if count <= 0:
            return []
            
        type_prompt_details = ""
        if q_type == "MCQ":
            type_prompt_details = (
                f"Generate exactly {count} Multiple-Choice Questions (MCQ).\n"
                "Rules:\n"
                "- Provide exactly 4 options.\n"
                "- The correct_answer must exactly match one of the options.\n"
            )
        elif q_type == "FITB":
            type_prompt_details = (
                f"Generate exactly {count} Fill-in-the-blank Questions (Fill-in-the-blank).\n"
                "Rules:\n"
                "- Do not provide options.\n"
                "- The question_text must include '_______' (underscores) where the blank is, and the correct_answer is the exact missing word/phrase.\n"
            )
        elif q_type == "TF":
            type_prompt_details = (
                f"Generate exactly {count} True/False Questions (True/False).\n"
                "Rules:\n"
                "- Provide options as ['True', 'False'].\n"
                "- The correct_answer must be either 'True' or 'False'.\n"
            )

        system_prompt = (
            "You are an academic exam developer. Your task is to generate high-quality, testing-level "
            "practice questions based ONLY on the provided study materials.\n\n"
            f"{type_prompt_details}\n"
            "Rule:\n"
            "- Explanations must be highly educational, explaining why the correct answer is right based on context."
        )
        
        user_prompt = "Study material context:\n\n{context}"
        if state.validation_feedback:
            user_prompt += f"\n\nPrevious attempt failed validation with feedback:\n{state.validation_feedback}\nAdjust and correct your response."
            
        prompt_tmpl = ChatPromptTemplate.from_messages([
            ("system", system_prompt),
            ("user", user_prompt)
        ])
        
        chain = prompt_tmpl | structured_llm
        result = chain.invoke({"context": state.context})
        
        questions = []
        for q in (result.questions if result else []):
            if q_type == "MCQ":
                q.type = QuestionType.MCQ
            elif q_type == "FITB":
                q.type = QuestionType.FITB
            elif q_type == "TF":
                q.type = QuestionType.TF
            questions.append(q)
        return questions

    tasks = [
        ("MCQ", state.num_mcq),
        ("FITB", state.num_fitb),
        ("TF", state.num_tf)
    ]
    
    def run_task(task):
        q_type, count = task
        try:
            return generate_questions_for_type(q_type, count)
        except Exception as e:
            raise RuntimeError(f"Failed to generate {q_type} questions: {str(e)}")

    try:
        with ThreadPoolExecutor(max_workers=3) as executor:
            questions_lists = list(executor.map(run_task, tasks))
            
        all_questions = []
        for q_list in questions_lists:
            all_questions.extend(q_list)
            
        # Re-assign IDs for sequential order: q1, q2, ...
        for idx, q in enumerate(all_questions):
            q.id = f"q{idx+1}"
            
        quiz = StudyQuiz(questions=all_questions)
        return {"generated_quiz": quiz, "attempts": state.attempts + 1}
    except Exception as e:
        return {"error": f"LLM Quiz generation failed: {str(e)}"}

def validate_quiz_node(state: QuizState) -> Dict[str, Any]:
    """Validates that the generated quiz conforms to all count and structural constraints."""
    if state.error:
        return {}
        
    quiz = state.generated_quiz
    if not quiz:
        return {"validation_feedback": "No quiz was generated."}
        
    feedback_msgs = []
    
    mcq_count = sum(1 for q in quiz.questions if q.type == QuestionType.MCQ)
    fitb_count = sum(1 for q in quiz.questions if q.type == QuestionType.FITB)
    tf_count = sum(1 for q in quiz.questions if q.type == QuestionType.TF)
    
    if mcq_count != state.num_mcq:
        feedback_msgs.append(f"Expected {state.num_mcq} MCQs, but got {mcq_count}.")
    if fitb_count != state.num_fitb:
        feedback_msgs.append(f"Expected {state.num_fitb} Fill-in-the-blanks, but got {fitb_count}.")
    if tf_count != state.num_tf:
        feedback_msgs.append(f"Expected {state.num_tf} True/False, but got {tf_count}.")
        
    for idx, q in enumerate(quiz.questions):
        q_label = f"Question {idx+1} (ID: {q.id})"
        
        # Basic field validation
        if not q.question_text:
            feedback_msgs.append(f"{q_label} is missing question text.")
        if not q.correct_answer:
            feedback_msgs.append(f"{q_label} is missing correct answer.")
            
        if q.type == QuestionType.MCQ:
            if not q.options or len(q.options) != 4:
                feedback_msgs.append(f"{q_label} (MCQ) must have exactly 4 options.")
            elif q.correct_answer not in q.options:
                feedback_msgs.append(f"{q_label} (MCQ) correct answer '{q.correct_answer}' is not in the options {q.options}.")
                
        elif q.type == QuestionType.TF:
            if not q.options or q.options != ["True", "False"]:
                feedback_msgs.append(f"{q_label} (True/False) options must be ['True', 'False']. Got: {q.options}")
            if q.correct_answer not in ["True", "False"]:
                feedback_msgs.append(f"{q_label} (True/False) correct answer must be 'True' or 'False'. Got: {q.correct_answer}")
                
        elif q.type == QuestionType.FITB:
            if "_______" not in q.question_text:
                feedback_msgs.append(f"{q_label} (Fill-in-the-blank) question text must contain '_______' (underscores).")
            if q.options:
                feedback_msgs.append(f"{q_label} (Fill-in-the-blank) should not have any options.")

    if feedback_msgs:
        feedback_summary = "\n".join(feedback_msgs)
        return {"validation_feedback": feedback_summary}
        
    return {"validation_feedback": "PASS"}

def route_validation(state: QuizState) -> str:
    """Routing node checking validation results and retry thresholds."""
    if state.error:
        return "END"
    if state.validation_feedback == "PASS":
        return "END"
    if state.attempts >= 2:
        # Fallback - stop looping and accept what we have even if not 100% matching requested count
        return "END"
    return "generate_quiz"

def get_quiz_generator_graph():
    """Builds and compiles the Quiz Generation LangGraph."""
    workflow = StateGraph(QuizState)
    
    workflow.add_node("retrieve_context", retrieve_context_node)
    workflow.add_node("generate_quiz", generate_quiz_node)
    workflow.add_node("validate_quiz", validate_quiz_node)
    
    workflow.set_entry_point("retrieve_context")
    
    workflow.add_conditional_edges(
        "retrieve_context",
        lambda state: "END" if state.error else "generate_quiz",
        {"END": END, "generate_quiz": "generate_quiz"}
    )
    
    workflow.add_edge("generate_quiz", "validate_quiz")
    
    workflow.add_conditional_edges(
        "validate_quiz",
        route_validation,
        {
            "END": END,
            "generate_quiz": "generate_quiz"
        }
    )
    
    return workflow.compile()

def generate_study_quiz(
    username: str,
    num_mcq: int,
    num_fitb: int,
    num_tf: int,
    files: Union[List[str], None] = None
) -> Dict[str, Any]:
    """Facade function to execute the quiz generation Graph."""
    graph = get_quiz_generator_graph()
    initial_state = {
        "username": username,
        "num_mcq": num_mcq,
        "num_fitb": num_fitb,
        "num_tf": num_tf,
        "files": files or [],
        "context": "",
        "generated_quiz": None,
        "validation_feedback": "",
        "attempts": 0,
        "error": ""
    }
    
    try:
        result = graph.invoke(initial_state)
    except Exception as e:
        return {"success": False, "error": f"Failed executing quiz agent graph: {str(e)}"}
        
    if result.get("error"):
        return {"success": False, "error": result["error"]}
        
    quiz = result.get("generated_quiz")
    if not quiz:
        return {"success": False, "error": "No quiz was generated by the AI agent."}
        
    # Check if there was some persistent validation issue that we bypassed
    warning = None
    if result.get("validation_feedback") != "PASS":
        warning = f"Quiz generated with minor formatting mismatch after multiple retries: {result.get('validation_feedback')}"
        
    # Ensure sequential IDs are unique and structured for frontend convenience
    quiz_data = quiz.model_dump()
    for idx, q in enumerate(quiz_data["questions"]):
        q["id"] = f"q-{idx+1}"
        
    return {
        "success": True,
        "quiz": quiz_data,
        "warning": warning
    }
