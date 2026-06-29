import os
import pypdf
from docx import Document
from pptx import Presentation

def extract_text_from_pdf(file_path: str) -> str:
    """Extracts text from a PDF file."""
    text = ""
    try:
        reader = pypdf.PdfReader(file_path)
        for page in reader.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
    except Exception as e:
        raise ValueError(f"Error parsing PDF file: {str(e)}")
    return text

def extract_text_from_docx(file_path: str) -> str:
    """Extracts text from a Word document (.docx)."""
    text = ""
    try:
        doc = Document(file_path)
        for para in doc.paragraphs:
            if para.text:
                text += para.text + "\n"
        # Also extract from tables
        for table in doc.tables:
            for row in table.rows:
                row_text = [cell.text for cell in row.cells if cell.text]
                if row_text:
                    text += " | ".join(row_text) + "\n"
    except Exception as e:
        raise ValueError(f"Error parsing DOCX file: {str(e)}")
    return text

def extract_text_from_pptx(file_path: str) -> str:
    """Extracts text from a PowerPoint presentation (.pptx)."""
    text = ""
    try:
        prs = Presentation(file_path)
        for i, slide in enumerate(prs.slides):
            text += f"\n--- Slide {i+1} ---\n"
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text:
                    text += shape.text + "\n"
    except Exception as e:
        raise ValueError(f"Error parsing PPTX file: {str(e)}")
    return text

def extract_text_from_file(file_path: str) -> str:
    """Extracts text from PDF, DOCX, or PPTX based on file extension."""
    _, ext = os.path.splitext(file_path.lower())
    if ext == ".pdf":
        return extract_text_from_pdf(file_path)
    elif ext in [".docx", ".doc"]:
        return extract_text_from_docx(file_path)
    elif ext in [".pptx", ".ppt"]:
        return extract_text_from_pptx(file_path)
    else:
        raise ValueError(f"Unsupported file format: {ext}. Only PDF, DOCX, and PPTX are supported.")
