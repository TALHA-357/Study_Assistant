from typing import List, Dict, Any, Union
from pydantic import BaseModel, Field
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from langgraph.graph import StateGraph, END
from app.core.config import settings
from app.services.vector_store import get_all_documents

# Pydantic models for structured outputs
class KeyTopic(BaseModel):
    topic: str = Field(description="The name of the topic or main concept (e.g. 'Photosynthesis Cycle', 'Newton's Third Law', 'WWI Alliances')")
    points: List[str] = Field(description="Detailed, informative bullet points summarizing this concept. Should contain core facts, equations, historical data, or processes.")

class StudySummary(BaseModel):
    summary_topics: List[KeyTopic] = Field(description="List of major concepts and learning topics extracted from the document")

# LangGraph State
class SummaryState(BaseModel):
    username: str
    files: List[str] = []
    documents: List[Any] = []
    chunk_summaries: List[StudySummary] = []
    final_summary: Union[StudySummary, None] = None
    error: str = ""

def retrieve_docs_node(state: SummaryState) -> Dict[str, Any]:
    """Retrieves all document chunks from Chroma database for the given user profile."""
    try:
        docs = get_all_documents(state.username)
        if not docs:
            return {"error": "No documents found for this user. Please upload files first."}
        
        if state.files:
            # Filter documents by matching source name
            docs = [doc for doc in docs if doc.metadata.get("source") in state.files]
            if not docs:
                return {"error": f"No content found for the selected files: {', '.join(state.files)}"}
                
        return {"documents": docs}
    except Exception as e:
        return {"error": f"Error retrieving documents: {str(e)}"}

def extract_chunks_node(state: SummaryState) -> Dict[str, Any]:
    """Processes document chunks in batches to extract raw topics and points."""
    if state.error:
        return {}
    
    if not settings.openai_api_key:
        return {"error": "OpenAI API Key is missing. Please configure it in your environment."}
        
    llm = ChatOpenAI(
        model=settings.llm_model_name,
        openai_api_key=settings.openai_api_key,
        temperature=0.2
    )
    
    # Apply structured output matching our Pydantic model
    structured_llm = llm.with_structured_output(StudySummary)
    
    # Group documents in batches of 5 to avoid token limits and stay context-relevant
    batch_size = 5
    docs = state.documents
    batches = [docs[i:i + batch_size] for i in range(0, len(docs), batch_size)]
    
    from concurrent.futures import ThreadPoolExecutor

    prompt = ChatPromptTemplate.from_messages([
        ("system", "You are an expert student tutor and academic summarizer. Your goal is to read the provided text chunks from study materials and extract the core educational concepts, facts, equations, and topics. Be thorough. Do not omit important details. Structure your response precisely."),
        ("user", "Extract major topics and key points from the following study materials:\n\n{text_content}")
    ])

    def process_batch(batch):
        text_content = "\n\n".join([doc.page_content for doc in batch])
        try:
            chain = prompt | structured_llm
            result = chain.invoke({"text_content": text_content})
            if result and result.summary_topics:
                return result
        except Exception:
            pass
        return None

    # Run batch extraction concurrently
    with ThreadPoolExecutor(max_workers=min(len(batches) or 1, 8)) as executor:
        results = list(executor.map(process_batch, batches))
            
    chunk_summaries = [r for r in results if r is not None]
    return {"chunk_summaries": chunk_summaries}

def merge_summaries_node(state: SummaryState) -> Dict[str, Any]:
    """Combines and cleans up multiple batch summaries into a single study guide."""
    if state.error:
        return {}
    if not state.chunk_summaries:
        return {"error": "Could not extract any concepts from documents. The text might be unreadable or empty."}
        
    llm = ChatOpenAI(
        model=settings.llm_model_name,
        openai_api_key=settings.openai_api_key,
        temperature=0.3
    )
    structured_llm = llm.with_structured_output(StudySummary)
    
    # Format all intermediate summaries for the aggregator prompt
    formatted_summaries = ""
    for idx, summary in enumerate(state.chunk_summaries):
        formatted_summaries += f"--- Batch {idx+1} Summary ---\n"
        for t in summary.summary_topics:
            formatted_summaries += f"Topic: {t.topic}\n"
            for p in t.points:
                formatted_summaries += f"- {p}\n"
            formatted_summaries += "\n"
            
    prompt = ChatPromptTemplate.from_messages([
        ("system", (
            "You are a master study planner. You will be given a list of study summaries extracted "
            "from different parts of a textbook or document. Merge them into a single, cohesive, "
            "organized study guide.\n\n"
            "Rules:\n"
            "1. Deduplicate overlapping topics and merge bullet points that describe the same concept.\n"
            "2. Group them under clear, academic subject headers (topics).\n"
            "3. Make sure all key technical definitions, formulas, and historical facts are preserved.\n"
            "4. Organize topics in a logical learning progression."
        )),
        ("user", "Here are the extracted study summaries:\n\n{summaries}\n\nCombine and refine them into a final master study summary.")
    ])
    
    try:
        chain = prompt | structured_llm
        final_result = chain.invoke({"summaries": formatted_summaries})
        return {"final_summary": final_result}
    except Exception as e:
        return {"error": f"Error merging and finalizing summaries: {str(e)}"}

def get_summarizer_graph():
    """Builds and compiles the LangGraph State Machine for summarization."""
    workflow = StateGraph(SummaryState)
    
    workflow.add_node("retrieve_docs", retrieve_docs_node)
    workflow.add_node("extract_chunks", extract_chunks_node)
    workflow.add_node("merge_summaries", merge_summaries_node)
    
    workflow.set_entry_point("retrieve_docs")
    
    # Router logic after retrieval
    workflow.add_conditional_edges(
        "retrieve_docs",
        lambda state: "END" if state.error else "extract_chunks",
        {"END": END, "extract_chunks": "extract_chunks"}
    )
    
    # Router logic after batch extraction
    workflow.add_conditional_edges(
        "extract_chunks",
        lambda state: "END" if state.error else "merge_summaries",
        {"END": END, "merge_summaries": "merge_summaries"}
    )
    
    workflow.add_edge("merge_summaries", END)
    
    return workflow.compile()

def summarize_study_material(username: str, files: Union[List[str], None] = None) -> Dict[str, Any]:
    """Facade function to execute the summarization Graph for a given user profile."""
    graph = get_summarizer_graph()
    initial_state = {
        "username": username,
        "files": files or [],
        "documents": [],
        "chunk_summaries": [],
        "final_summary": None,
        "error": ""
    }
    
    try:
        result = graph.invoke(initial_state)
    except Exception as e:
        return {"success": False, "error": f"Failed executing summarization agent graph: {str(e)}"}
    
    if result.get("error"):
        return {"success": False, "error": result["error"]}
        
    final_summary = result.get("final_summary")
    if not final_summary:
        return {"success": False, "error": "No summary was generated by the AI agent."}
        
    return {
        "success": True,
        "summary": final_summary.model_dump()
    }
