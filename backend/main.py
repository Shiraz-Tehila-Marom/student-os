from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
import models
from database import engine, get_db
import os
import shutil
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form
import rag_service
import ai_service
from google.genai.errors import APIError
from fastapi import Request
from fastapi.responses import JSONResponse

# Creates the tables in the DB file if they don't yet exist
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Personal Student OS API")

@app.exception_handler(APIError)
def gemini_api_error_handler(request: Request, exc: APIError):
    return JSONResponse(
        status_code=503,
        content={"detail": f"Gemini API זמנית לא זמין: {exc.message}"},
    )

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True) # Setting a folder for saving files

# Allows Next.js (port 3000) to send requests to the backend (port 8000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic schema — ensures that the input received from the user is valid (automatic validation)
class SourceCreate(BaseModel):
    title: str
    source_type: str
    course_name: str
    file_path_or_url: str

class AskRequest(BaseModel):
    question: str

class LinkCreate(BaseModel): # Support saving links and deleting individual tabs
    title: str
    course_name: str
    url: str

@app.get("/")
def health_check():
    return {"status": "ok", "message": "Student OS Backend is running!"}

@app.post("/api/sources")
def create_source(source: SourceCreate, db: Session = Depends(get_db)):
    new_source = models.Source(
        title=source.title,
        source_type=source.source_type,
        course_name=source.course_name,
        file_path_or_url=source.file_path_or_url,
    )
    db.add(new_source)
    db.commit()
    db.refresh(new_source)
    return new_source

@app.get("/api/sources")
#def get_sources(db: Session = Depends(get_db)):
#    return db.query(models.Source).all()
def get_sources(course_name: str | None = None, db: Session = Depends(get_db)): # Making it optional
    query = db.query(models.Source)
    if course_name: # if the user send course_name, than we add filter to the query before running all
        query = query.filter(models.Source.course_name == course_name)
    return query.all() # if the user didn't send course_name, than we running all the sources directly

@app.delete("/api/sources/{source_id}")
def delete_sources(source_id: int, db: Session = Depends(get_db)):
    # Looking for the source by its id
    source = db.query(models.Source).filter(models.Source.id == source_id).first()
    # If source not found — return a 404 error (without crashing the server)
    if not source:
        raise HTTPException(status_code=404, detail="Source not found")
    # Delete and save the change to the DB
    db.delete(source)
    db.commit()
    rag_service.delete_source_chunks(source_id) # Cleaning up the source chunks from ChromaDB as well
    return {"message": f"Source {source_id} deleted successfully"}

@app.post("/api/sources/upload")
def upload_pdf_source(
    course_name: str = Form(...),
    title: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    # Saving the physical file in the uploads/ directory
    file_path = os.path.join(UPLOAD_DIR, file.filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    # Saving the Record to SQLite
    new_source = models.Source(
        title=title,
        source_type="pdf",
        course_name=course_name,
        file_path_or_url=file_path,
    )
    db.add(new_source)
    db.commit()
    db.refresh(new_source)
    # Chunking and Indexing in ChromaDB
    num_chunks = rag_service.index_pdf(file_path, new_source.id, course_name)
    return {
        "source": new_source,
        "chunks_indexed": num_chunks,
    }

@app.get("/api/search")
def semantic_search(query: str, course_name: str | None = None, n_results: int = 4):
    raw_results = rag_service.search_chunks(query, n_results=n_results, course_name=course_name)
    matches = []
    if raw_results["documents"]:
        for doc, meta in zip(raw_results["documents"][0], raw_results["metadatas"][0]):
            matches.append({"text": doc, "metadata": meta})
    return {"query": query, "matches": matches}

@app.post("/api/sources/{source_id}/ask")
def ask_source(source_id: int, req: AskRequest, db: Session = Depends(get_db)):
    source = db.query(models.Source).filter(models.Source.id == source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Source not found")
    if source.source_type != "pdf":
        raise HTTPException(status_code=400, detail="פעולה זו זמינה כרגע עבור קבצי PDF בלבד.")
    answer = ai_service.ask_about_pdf(source.file_path_or_url, req.question)
    return {"source_id": source_id, "question": req.question, "answer": answer}


@app.post("/api/sources/{source_id}/summarize")
def summarize_source(source_id: int, db: Session = Depends(get_db)):
    source = db.query(models.Source).filter(models.Source.id == source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Source not found")
    if source.source_type != "pdf":
        raise HTTPException(status_code=400, detail="פעולה זו זמינה כרגע עבור קבצי PDF בלבד.")
    summary = ai_service.summarize_pdf(source.file_path_or_url)
    source.summary = summary
    db.commit()
    db.refresh(source)
    return {"source_id": source_id, "summary": summary}

@app.post("/api/sources/{source_id}/flashcards")
def create_flashcards(source_id: int, count: int = 5, db: Session = Depends(get_db)):
    source = db.query(models.Source).filter(models.Source.id == source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Source not found")
    if source.source_type != "pdf":
        raise HTTPException(status_code=400, detail="פעולה זו זמינה כרגע עבור קבצי PDF בלבד.")
    cards_data = ai_service.generate_flashcards_from_pdf(source.file_path_or_url, count=count)
    saved_cards = []
    for item in cards_data:
        card = models.Flashcard(
            source_id=source_id,
            question=item["question"],
            answer=item["answer"],
            topic=item["topic"],
        )
        db.add(card)
        saved_cards.append(card)
    db.commit()
    for card in saved_cards:
        db.refresh(card)
    return {"source_id": source_id, "flashcards": saved_cards}

@app.get("/api/sources/{source_id}/flashcards") # To print the flashcards
def get_flashcards(source_id: int, db: Session = Depends(get_db)):
    return db.query(models.Flashcard).filter(models.Flashcard.source_id == source_id).all()

@app.post("/api/sources/link")
def create_link_source(req: LinkCreate, db: Session = Depends(get_db)):
    if not (req.url.startswith("http://") or req.url.startswith("https://")):
        raise HTTPException(status_code=400, detail="הקישור חייב להתחיל ב-http:// או https://")
    source = models.Source(
        title=req.title,
        course_name=req.course_name,
        source_type="link",
        file_path_or_url=req.url,
    )
    db.add(source)
    db.commit()
    db.refresh(source)
    return source

@app.delete("/api/flashcards/{card_id}")
def delete_flashcard(card_id: int, db: Session = Depends(get_db)):
    card = db.query(models.Flashcard).filter(models.Flashcard.id == card_id).first()
    if not card:
        raise HTTPException(status_code=404, detail="Flashcard not found")
    db.delete(card)
    db.commit()
    return {"message": f"Flashcard {card_id} deleted"}