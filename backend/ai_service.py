import os
import json
from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel

load_dotenv()
client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
MODEL_NAME = "gemini-3.5-flash-lite"

# Pydantic schemas that force Gemini to return JSON with a structure precise for cards
class FlashcardItem(BaseModel):
    question: str
    answer: str
    topic: str

class FlashcardList(BaseModel):
    flashcards: list[FlashcardItem]

def _load_pdf_part(file_path: str) -> types.Part:
    """Loads a PDF file from the computer into an object that Gemini can read visually"""
    with open(file_path, "rb") as f:
        pdf_bytes = f.read()
    return types.Part.from_bytes(data=pdf_bytes, mime_type="application/pdf")

def ask_about_pdf(file_path: str, question: str) -> str:
    """Answers a specific question from the PDF file"""
    pdf_part = _load_pdf_part(file_path)
    prompt = (
        "אתה עוזר לימוד אקדמי. ענה בעברית בצורה ברורה, מדויקת ופורמלית "
        f"על השאלה הבאה בהתבסס אך ורק על המסמך המצורף:\n\n{question}"
    )
    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=[pdf_part, prompt],
    )
    return response.text

def summarize_pdf(file_path: str) -> str:
    """Generates a structured summary in Hebrew from the PDF"""
    pdf_part = _load_pdf_part(file_path)
    prompt = (
    "המסמך המצורף הוא מבחן עבר. סכם אותו בעברית בצורה קצרה וממוקדת לסטודנט שמתכונן לבחינה:\n"
    "1. רשימת הנושאים המרכזיים שנבדקו במבחן.\n"
    "2. המשפטים, ההגדרות וטכניקות הפתרון העיקריות שנדרשו (למשל הוכחה בשלילה, משפט היינה וכו').\n"
    "3. מלכודות נפוצות או דגשים חשובים שחוזרים בשאלות."
)
    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=[pdf_part, prompt],
    )
    return response.text


def generate_flashcards_from_pdf(file_path: str, count: int = 5) -> list[dict]:
    """Generates study flashcards in a structured JSON format from the PDF"""
    pdf_part = _load_pdf_part(file_path)
    prompt = (
        f"צור בדיוק {count} כרטיסיות לימוד אקדמיות בעברית מתוך תוכן השאלות והפתרונות במסמך. "
        "התמקד אך ורק בחומר הלימוד: הגדרות, משפטים, טכניקות הוכחה ודוגמאות נגדיות. "
        "איסור מוחלט: אל תיצור כרטיסיות על פרטים טכניים או מנהלתיים כמו תאריך הבחינה, "
        "מספר הקורס, שמות המרצים, ציון, או משך הבחינה."
    )
    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=[pdf_part, prompt],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=FlashcardList,
        ),
    )
    data = json.loads(response.text)
    return data["flashcards"]