import chromadb
import fitz

# Creating a local vector database stored in the chroma_db folder
chroma_client = chromadb.PersistentClient(path="./chroma_db")
collection = chroma_client.get_or_create_collection(name="student_sources")

# Why is `overlap=100` used in `chunk_text`? 
# Because if a definition or formula begins at the end of one chunk and concludes at the beginning of the next, 
# the overlap prevents the loss of context during semantic search.

def chunk_text(text: str, chunk_size: int = 500, overlap: int = 100) -> list[str]:
    """Splits text into segments with overlap to preserve the context between paragraphs"""
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        start += chunk_size - overlap
    return chunks

def index_pdf(file_path: str, source_id: int, course_name: str) -> int:
    """Reads a PDF with PyMuPDF, splits it into chunks, and stores them in ChromaDB."""
    documents, metadatas, ids = [], [], []
    with fitz.open(file_path) as doc:
        for page_num, page in enumerate(doc, start=1):
            page_text = page.get_text() or ""
            chunks = chunk_text(page_text)
            for i, chunk in enumerate(chunks):
                documents.append(chunk)
                metadatas.append({
                    "source_id": source_id,
                    "course_name": course_name,
                    "page": page_num,
                })
                ids.append(f"src_{source_id}_p{page_num}_c{i}")
    if documents:
        collection.add(documents=documents, metadatas=metadatas, ids=ids)
    return len(documents)

def search_chunks(query: str, n_results: int = 4, course_name: str | None = None):
    """Semantic search: Returns the segments closest in meaning to the question"""
    where_filter = {"course_name": course_name} if course_name else None
    results = collection.query(
        query_texts=[query],
        n_results=n_results,
        where=where_filter,
    )
    return results

def delete_source_chunks(source_id: int):
    collection.delete(where={"source_id": source_id})