import json
import os
import time
from dotenv import load_dotenv
from google import genai
from google.genai import types
from google.genai.errors import APIError
from pydantic import BaseModel

load_dotenv()
client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

FALLBACK_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-3.5-flash-lite",
]
MAX_RETRIES_PER_MODEL = 2
RETRY_DELAY_SECONDS = 1.5
RETRYABLE_STATUS_CODES = {429, 500, 503, 504}


class FlashcardItem(BaseModel):
    question: str
    answer: str
    topic: str


class FlashcardList(BaseModel):
    flashcards: list[FlashcardItem]


def _load_pdf_part(file_path: str) -> types.Part:
    """Loads a PDF file from disk into a Gemini-readable Part object."""
    with open(file_path, "rb") as f:
        pdf_bytes = f.read()
    return types.Part.from_bytes(data=pdf_bytes, mime_type="application/pdf")


def _generate_with_fallback(
    contents: list,
    config: types.GenerateContentConfig | None = None,
):
    """Calls Gemini with automatic retry and fallback across models on overload."""
    last_error: APIError | None = None

    for model_name in FALLBACK_MODELS:
        for attempt in range(1, MAX_RETRIES_PER_MODEL + 1):
            try:
                return client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config,
                )
            except APIError as exc:
                last_error = exc
                if exc.code == 404:
                    print(f"[AI] Model {model_name} unavailable (404), trying next...")
                    break
                if exc.code in RETRYABLE_STATUS_CODES:
                    print(
                        f"[AI] {model_name} busy ({exc.code}), "
                        f"attempt {attempt}/{MAX_RETRIES_PER_MODEL}..."
                    )
                    if attempt < MAX_RETRIES_PER_MODEL:
                        time.sleep(RETRY_DELAY_SECONDS)
                    continue
                raise

    if last_error:
        raise last_error
    raise RuntimeError("No Gemini models configured in FALLBACK_MODELS.")


def ask_about_pdf(
    file_path: str,
    question: str,
    history: list[dict[str, str]] | None = None,
) -> str:
    """Answers a question based on the PDF and recent conversation history."""
    pdf_part = _load_pdf_part(file_path)

    history_block = ""
    if history:
        formatted_turns = [
            f"שאלה קודמת: {item['question']}\nתשובה קודמת: {item['answer']}"
            for item in history
        ]
        history_block = (
            "\n\nהיסטוריית השיחה האחרונה על המסמך (השתמש בה רק אם השאלה החדשה "
            "מתייחסת אליה כהמשך):\n"
            + "\n---\n".join(formatted_turns)
        )

    prompt = (
        "אתה עוזר לימוד אקדמי. ענה בעברית בצורה ברורה, מדויקת ופורמלית "
        "על השאלה החדשה בהתבסס על המסמך המצורף. "
        "כתוב נוסחאות מתמטיות בפורמט LaTeX (באמצעות $...$ לנוסחה בשורה או $$...$$ לבלוק)."
        f"{history_block}\n\nהשאלה החדשה:\n{question}"
    )
    response = _generate_with_fallback(contents=[pdf_part, prompt])
    return response.text


def summarize_pdf(file_path: str) -> str:
    """Generates a structured study summary in Hebrew from the PDF."""
    pdf_part = _load_pdf_part(file_path)
    prompt = (
        "המסמך המצורף הוא מבחן עבר. סכם אותו בעברית בצורה קצרה וממוקדת לסטודנט שמתכונן לבחינה:\n"
        "1. רשימת הנושאים המרכזיים שנבדקו במבחן.\n"
        "2. המשפטים, ההגדרות וטכניקות הפתרון העיקריות שנדרשו (למשל הוכחה בשלילה, משפט היינה וכו').\n"
        "3. מלכודות נפוצות או דגשים חשובים שחוזרים בשאלות.\n"
        "כתוב נוסחאות מתמטיות בפורמט LaTeX ($...$ או $$...$$)."
    )
    response = _generate_with_fallback(contents=[pdf_part, prompt])
    return response.text


def generate_flashcards_from_pdf(file_path: str, count: int = 5) -> list[dict]:
    """Generates study flashcards in structured JSON format from the PDF."""
    pdf_part = _load_pdf_part(file_path)
    prompt = (
        f"צור בדיוק {count} כרטיסיות לימוד אקדמיות בעברית מתוך תוכן השאלות והפתרונות במסמך. "
        "התמקד אך ורק בחומר הלימוד: הגדרות, משפטים, טכניקות הוכחה ודוגמאות נגדיות. "
        "איסור מוחלט: אל תיצור כרטיסיות על פרטים טכניים או מנהלתיים כמו תאריך הבחינה, "
        "מספר הקורס, שמות המרצים, ציון, או משך הבחינה."
    )
    response = _generate_with_fallback(
        contents=[pdf_part, prompt],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=FlashcardList,
        ),
    )
    data = json.loads(response.text)
    return data["flashcards"]