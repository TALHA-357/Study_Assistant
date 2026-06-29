# StudyRAG (ExamPrep AI) - Agentic Exam Preparation Assistant

StudyRAG (ExamPrep AI) is an agentic, AI-powered study assistant designed to transform uploaded learning materials (PDFs, Word documents, PowerPoint presentations) into structured, high-quality concept guides and custom practice exams. 

<img width="1854" height="914" alt="image" src="https://github.com/user-attachments/assets/526f170c-afc8-4c70-b42b-8c38ea9f4b0e" />
<img width="1854" height="917" alt="image" src="https://github.com/user-attachments/assets/95aee54f-50bb-408a-9a77-623be4b11677" />
<img width="1852" height="918" alt="image" src="https://github.com/user-attachments/assets/c52357a3-42c5-40a3-bb55-5de3a17487ea" />


By leveraging **FastAPI**, **Next.js**, **LangGraph**, and **ChromaDB**, the system implements autonomous LLM agents that process document chunks in parallel, generate multiple question formats, and programmatically validate and self-correct their outputs to ensure high-fidelity educational content.

---

## 🚀 Key Features

*   **Multi-Format Document Parsing**: Programmatic text extraction from PDF (`pypdf`), DOCX (`python-docx`), and PPTX (`python-pptx`) documents. It extracts paragraphs, tables, and slide contents.
*   **Isolated Multi-User Environments**: Sandbox account management with username/password authentication. User documents, vector embeddings, and test attempt histories are stored and queried separately.
*   **Vector DB RAG Pipeline**: Ingested texts are split into overlapping chunks, vectorized via OpenAI's `text-embedding-3-small` model, and indexed in user-specific collections inside a local ChromaDB.
*   **LangGraph Summarizer Agent**: A multi-step state graph that fetches document chunks, runs concurrent LLM extraction on text batches using Pydantic structured schemas, and merges/deduplicates them into a cohesive learning progression.
*   **LangGraph Quiz Generator & Validator Agent**: A self-correcting agent loop that generates Multiple-Choice Questions (MCQ), Fill-in-the-blanks (FITB), and True/False (TF) questions in parallel. It runs a validation check on question structure, option consistency, and answer alignments, self-correcting via a feedback loop.
*   **Interactive Workspace**: A Next.js dashboard featuring document management (upload/delete), active study panels, practice exams, live grading, explanations, and history logs of completed exam attempts.

---

## 📐 System Architecture & Agent Workflows

The application follows a standard decoupled frontend-backend architecture with a local Vector DB.

```mermaid
graph TD
    User[User / Student] <--> Frontend[Next.js React Client]
    Frontend <--> API[FastAPI Backend Router]
    API <--> Services[File Parsers, Users & History Services]
    API <--> LangGraph[LangGraph Agent Orchestrations]
    LangGraph <--> LLM[OpenAI GPT-4o-mini API]
    Services <--> JSONStore[(Local JSON Files: users, documents, attempts)]
    Services <--> Chroma[(Chroma Vector DB Store)]
```

### 1. Concept Takeaway (Summarizer) Agent Graph

This agent converts raw textbook or lecture notes into a structured study guide. Instead of feeding massive texts to the LLM directly, it runs parallel batch summarization and combines the topics into a master study summary.

```mermaid
graph TD
    Start([Start]) --> Retrieve[retrieve_docs_node]
    Retrieve --> CheckDocs{Has Docs / No Errors?}
    CheckDocs -- No --> EndWithError([END with Error])
    CheckDocs -- Yes --> BatchExtract[extract_chunks_node]
    BatchExtract --> CheckChunks{Batch Summaries OK?}
    CheckChunks -- No --> EndWithError
    CheckChunks -- Yes --> Merge[merge_summaries_node]
    Merge --> End([END with Final Summary])
```

*   **retrieve_docs_node**: Queries the Chroma vector database for all chunks matching the user's selected files.
*   **extract_chunks_node**: Batches documents into groups of 5, triggers parallel LLM chains to extract key topics and points into structured `StudySummary` schemas.
*   **merge_summaries_node**: Aggregates batch summaries, deduplicates redundant concepts, groups bullet points, and structures the final learning guide.

### 2. Practice Quiz Generator & Validator Agent Graph

This agent guarantees that user quiz requests (e.g., 5 MCQs, 2 FITB, 3 TF) match structural patterns precisely. It uses a validation agent to grade the generated quiz and retries if failures are detected.

```mermaid
graph TD
    Start([Start]) --> Context[retrieve_context_node]
    Context --> CheckContext{Has Text?}
    CheckContext -- No --> EndWithError([END with Error])
    CheckContext -- Yes --> Generate[generate_quiz_node]
    Generate --> Validate[validate_quiz_node]
    Validate --> Route{Validation Passed?}
    Route -- Yes --> End([END with Quiz Data])
    Route -- No --> RetryCheck{Attempts < 2?}
    RetryCheck -- Yes --> Generate
    RetryCheck -- No --> EndWarning([END with Warnings / Fallback])
```

*   **retrieve_context_node**: Retrieves and consolidates document contents up to ~100k characters (~25k tokens).
*   **generate_quiz_node**: Initiates parallel generation tasks for MCQ, FITB, and TF using threads. Each task requests structured outputs tailored to that question type.
*   **validate_quiz_node**: Programmatically validates:
    *   Exact question count matches user inputs.
    *   MCQs have exactly 4 choices and the correct answer matches a choice.
    *   True/False questions have `["True", "False"]` choices and the correct answer is binary.
    *   Fill-in-the-blanks contain a blank placeholder `_______` and no options.
*   **route_validation / Retry Loop**: If validation fails, errors are packaged into a feedback message and fed back into `generate_quiz_node` for self-correction. Bypasses the loop after 2 attempts to ensure high responsiveness.

---

## 📁 Repository Directory Structure

```text
Study_Assistant/
├── backend/                       # Python FastAPI Backend
│   ├── app/
│   │   ├── agents/
│   │   │   ├── quiz_generator.py  # LangGraph Quiz Generator Agent
│   │   │   └── summarizer.py      # LangGraph Summarizer Agent
│   │   ├── api/
│   │   │   └── endpoints.py       # FastAPI Routers & Request Models
│   │   ├── core/
│   │   │   └── config.py          # Pydantic Settings Config Manager
│   │   ├── services/
│   │   │   ├── document_history.py# JSON Document Upload Metadata Tracker
│   │   │   ├── file_parser.py     # Parser functions for PDF, DOCX, PPTX
│   │   │   ├── test_history.py    # JSON Quiz Attempts History Manager
│   │   │   ├── user_service.py    # JSON User Auth Storage Service
│   │   │   └── vector_store.py    # Recursive Chunking & ChromaDB Client
│   │   └── main.py                # FastAPI App Initialization Entry
│   ├── .env.example               # Backend Environment configuration template
│   ├── attempted_tests.json       # Generated Test Attempts Database (Local)
│   ├── document_history.json      # User Document Library Metadata Database (Local)
│   ├── users.json                 # Credentials Database (Local)
│   └── requirements.txt           # Python Project Dependencies
│
├── frontend/                      # Next.js React Frontend
│   ├── public/                    # SVG Icons and Favicons
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.js          # Root Font loader and Metadata configuration
│   │   │   ├── page.js            # Main Workspace Layout and Tab Router
│   │   │   └── globals.css        # Premium Global CSS System and Theme Variables
│   │   └── components/
│   │       ├── FileUploader.js    # Drag-and-Drop Library File Ingest Component
│   │       ├── LoginPage.js       # Register / Login UI with validations
│   │       ├── QuizGenerator.js   # Quiz configuration and generation loader
│   │       ├── QuizViewer.js      # Interactive Quiz scoring and explanations panel
│   │       └── SummaryPanel.js    # Dynamic accordion-based Study Guide viewer
│   ├── package.json               # Frontend Node Dependencies
│   └── next.config.mjs            # Next.js Configurations
│
├── test_material.docx             # Sample upload documents for testing
├── another_test.docx              # Sample upload documents for testing
└── .gitignore                     # Git Exclusion Rules
```

---

## 🛠️ Tech Stack & Dependencies

### Backend
*   **FastAPI**: High-performance API server.
*   **LangGraph**: Core orchestration library for agent state machines.
*   **LangChain / LangChain OpenAI**: Wrappers for ChatOpenAI models and OpenAIEmbeddings.
*   **ChromaDB**: Native vectorized database for RAG document chunk retrievals.
*   **PyPDF / python-docx / python-pptx**: Document extractors.
*   **Pydantic / Pydantic Settings**: Data validation models and environment management.

### Frontend
*   **Next.js (v16.2)**: React SSR/Client hybrid framework.
*   **React (v19)**: User interface components.
*   **TailwindCSS (v4) & Custom CSS**: High-fidelity theme components, glassmorphic styles, and interactive card states.

---

## ⚙️ Installation & Setup

Follow these steps to configure and boot the application locally.

### 1. Prerequisites
Ensure you have the following installed on your machine:
*   [Python 3.10+](https://www.python.org/downloads/)
*   [Node.js 18+](https://nodejs.org/)
*   An active **OpenAI API Key** with credits.

### 2. Configure Environment Variables
In the `backend` directory, duplicate `.env.example` and name it `.env`:

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and supply your configurations:

```env
OPENAI_API_KEY=sk-proj-...    # Your OpenAI API key
LLM_MODEL_NAME=gpt-4o-mini     # LLM Model Name for agents
CHROMA_DB_DIR=./chroma_db      # Database persist folder
HOST=127.0.0.1
PORT=8000
```

### 3. Backend Setup
1. Open your terminal and navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Create a virtual environment:
   ```bash
   python -m venv venv
   ```
3. Activate the virtual environment:
   *   **Windows (Command Prompt)**: `venv\Scripts\activate.bat`
   *   **Windows (PowerShell)**: `venv\Scripts\Activate.ps1`
   *   **macOS / Linux**: `source venv/bin/activate`
4. Install python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
5. Start the FastAPI development server:
   ```bash
   python app/main.py
   ```
   The backend server should now be running at `http://127.0.0.1:8000`.

### 4. Frontend Setup
1. Open a new terminal and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Boot the Next.js development server:
   ```bash
   npm run dev
   ```
   Open your browser and navigate to `http://localhost:3000` to interact with the web app.

---

## 🔌 API Reference Endpoints

All backend endpoints are prefixed with `/api`.

### Authentication Endpoints
*   `POST /api/auth/register`: Create a new user profile.
    *   *Payload*: `{ "username": "...", "password": "..." }`
*   `POST /api/auth/login`: Authenticate user credentials.
    *   *Payload*: `{ "username": "...", "password": "..." }`

### Document Management Endpoints
*   `POST /api/upload`: Multi-part form upload for study files.
    *   *Form Fields*: `files` (List of files), `username` (String)
*   `POST /api/user-documents`: List metadata of files uploaded by a user.
    *   *Payload*: `{ "username": "..." }`
*   `POST /api/delete-document`: Delete an uploaded document from Vector store and user log.
    *   *Payload*: `{ "username": "...", "filename": "..." }`

### Agentic Operation Endpoints
*   `POST /api/summarize`: Executes the LangGraph Summarization Agent.
    *   *Payload*: `{ "username": "...", "files": ["optional_file_list.pdf"] }`
*   `POST /api/generate-quiz`: Executes the self-correcting Quiz Generator Agent.
    *   *Payload*: `{ "username": "...", "num_mcq": 5, "num_fitb": 2, "num_tf": 3, "files": [] }`

### Attempt History Endpoints
*   `POST /api/save-attempted-test`: Save scores and questions of an attempted test.
    *   *Payload*: `{ "username": "...", "quiz": {...}, "answers": {...}, "score": 5, "total_questions": 10 }`
*   `POST /api/user-attempts`: Fetch all saved test logs for a user.
    *   *Payload*: `{ "username": "..." }`
*   `POST /api/delete-attempt`: Remove a test attempt from the history database.
    *   *Payload*: `{ "username": "...", "attempt_id": "..." }`

---

## 💡 How to Use StudyRAG

1.  **Register / Log In**: Create a unique user profile in the auth window to establish an isolated folder workspace.
2.  **Upload Documents**: Go to the **Document Library** page, drag and drop PDF, DOCX, or PPTX learning resources, and monitor their ingestion.
3.  **Perform Concept Analysis**: Select which documents to study using the checklist and click **Start Study Concept Analysis**. The summarizer agent will segment, parse, and build your unified Study Guide.
4.  **Review the Takeaways**: Review key concepts, definitions, and formulas inside the **Study Concept Guide** page.
5.  **Build a Custom Exam**: Navigate to **Practice Mock Exams**, select how many MCQs, Fill-in-the-blanks, and True/False questions you want, and hit **Generate**.
6.  **Take the Quiz & Track Progress**: Complete the exam, click **Submit Answers**, and view instant scoring metrics with deep educational explanation breakdowns. Revisit your historical scores and attempts anytime from the left sidebar tracker!

---

## 📄 License
This project is for educational and training purposes. Feel free to clone, edit, or customize it to extend your agentic AI configurations.
