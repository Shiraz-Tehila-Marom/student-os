"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const API_URL = "http://localhost:8000";

interface Source {
  id: number;
  title: string;
  course_name: string;
  source_type: string;
  summary: string | null;
}

export default function Home() {
  const [sources, setSources] = useState<Source[]>([]);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);

  // סטייטים להעלאת קובץ
  const [title, setTitle] = useState("");
  const [courseName, setCourseName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // סטייטים ל-AI (שאלה, סיכום, כרטיסיות)
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loadingAI, setLoadingAI] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  // שליפת כל המקורות בטעינת הדף
  const fetchSources = async () => {
    const res = await fetch(`${API_URL}/api/sources`);
    const data = await res.json();
    setSources(data);
  };

  useEffect(() => {
    fetchSources();
  }, []);

  // העלאת PDF חדש
  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title || !courseName) return;

    setUploading(true);
    setStatusMsg("");
    const formData = new FormData();
    formData.append("title", title);
    formData.append("course_name", courseName);
    formData.append("file", file);

    try {
      const res = await fetch(`${API_URL}/api/sources/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("שגיאה בהעלאת הקובץ");
      setTitle("");
      setCourseName("");
      setFile(null);
      await fetchSources();
      setStatusMsg("הקובץ הועלה ואונדקס בהצלחה!");
    } catch {
      setStatusMsg("אופס, הייתה שגיאה בהעלאה.");
    } finally {
      setUploading(false);
    }
  };

  // מחיקת מקור
  const handleDelete = async (id: number) => {
    await fetch(`${API_URL}/api/sources/${id}`, { method: "DELETE" });
    if (selectedSource?.id === id) setSelectedSource(null);
    await fetchSources();
  };

  // שאילת שאלה על המקור הנבחר
  const handleAsk = async () => {
    if (!selectedSource || !question.trim()) return;
    setLoadingAI(true);
    setAnswer("");
    try {
      const res = await fetch(`${API_URL}/api/sources/${selectedSource.id}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      setAnswer(res.ok ? data.answer : data.detail || "שגיאה בקבלת תשובה");
    } finally {
      setLoadingAI(false);
    }
  };

  // יצירת סיכום למקור
  const handleSummarize = async () => {
    if (!selectedSource) return;
    setLoadingAI(true);
    setStatusMsg("מייצר סיכום...");
    try {
      const res = await fetch(`${API_URL}/api/sources/${selectedSource.id}/summarize`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        const updated = { ...selectedSource, summary: data.summary };
        setSelectedSource(updated);
        setSources((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        setStatusMsg("הסיכום נשמר!");
      } else {
        setStatusMsg(data.detail || "שגיאה ביצירת סיכום");
      }
    } finally {
      setLoadingAI(false);
    }
  };

  // יצירת 5 כרטיסיות לימוד
  const handleGenerateFlashcards = async () => {
    if (!selectedSource) return;
    setLoadingAI(true);
    setStatusMsg("מייצר כרטיסיות לימוד...");
    try {
      const res = await fetch(`${API_URL}/api/sources/${selectedSource.id}/flashcards?count=5`, {
        method: "POST",
      });
      const data = await res.json();
      setStatusMsg(res.ok ? "נוצרו 5 כרטיסיות! לחצי על 'צפייה והדפסת כרטיסיות'." : data.detail);
    } finally {
      setLoadingAI(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* כותרת */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between border-b pb-4">
          <div>
            <h1 className="text-3xl font-bold text-indigo-700">Student OS</h1>
            <p className="text-slate-500">מרכז הידע האישי שלך — סיכומים, שאלות וכרטיסיות להדפסה</p>
          </div>
          {statusMsg && (
            <div className="mt-3 md:mt-0 bg-indigo-50 text-indigo-700 px-4 py-2 rounded-lg text-sm font-medium">
              {statusMsg}
            </div>
          )}
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* עמודה ימנית: העלאת קובץ + רשימת מקורות */}
          <section className="space-y-6">
            <form onSubmit={handleUpload} className="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
              <h2 className="font-semibold text-lg">העלאת מקור חדש (PDF)</h2>
              <input
                type="text"
                placeholder="שם הקורס (למשל: אינפי 1)"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm"
                required
              />
              <input
                type="text"
                placeholder="כותרת (למשל: מבחן עבר 2022)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm"
                required
              />
              <input
                type="file"
                accept=".pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-slate-600"
                required
              />
              <button
                type="submit"
                disabled={uploading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 rounded-lg text-sm disabled:opacity-50"
              >
                {uploading ? "מעלה ומאנדקס..." : "העלאת PDF"}
              </button>
            </form>

            <div className="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
              <h2 className="font-semibold text-lg">המקורות שלי ({sources.length})</h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {sources.map((src) => (
                  <div
                    key={src.id}
                    onClick={() => {
                      setSelectedSource(src);
                      setAnswer("");
                      setStatusMsg("");
                    }}
                    className={`p-3 rounded-xl border cursor-pointer transition flex justify-between items-center ${
                      selectedSource?.id === src.id
                        ? "border-indigo-500 bg-indigo-50"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <p className="font-medium text-sm">{src.title}</p>
                      <span className="text-xs text-slate-500">{src.course_name}</span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(src.id);
                      }}
                      className="text-xs text-red-500 hover:underline"
                    >
                      מחק
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* עמודה שמאלית (רחבה): אזור עבודה על המקור הנבחר */}
          <section className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border space-y-6">
            {!selectedSource ? (
              <div className="h-full flex items-center justify-center text-slate-400 py-20">
                בחרי מקור מהרשימה כדי לסכם, לשאול שאלות או ליצור כרטיסיות
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                  <div>
                    <span className="text-xs bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full">
                      {selectedSource.course_name}
                    </span>
                    <h2 className="text-2xl font-bold mt-1">{selectedSource.title}</h2>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleSummarize}
                      disabled={loadingAI}
                      className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50"
                    >
                      סכם מסמך
                    </button>
                    <button
                      onClick={handleGenerateFlashcards}
                      disabled={loadingAI}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50"
                    >
                      צור 5 כרטיסיות
                    </button>
                    <Link
                      href={`/flashcards/${selectedSource.id}`}
                      className="bg-indigo-100 hover:bg-indigo-200 text-indigo-800 px-4 py-2 rounded-lg text-sm font-medium"
                    >
                      צפייה והדפסת כרטיסיות
                    </Link>
                  </div>
                </div>

                {/* תיבת שאלה ל-AI */}
                <div className="space-y-3">
                  <h3 className="font-semibold">שאלי את ה-AI על המסמך</h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="למשל: תכתוב לי תשובה פורמלית לשאלה 1..."
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      className="flex-1 border rounded-lg px-4 py-2 text-sm"
                    />
                    <button
                      onClick={handleAsk}
                      disabled={loadingAI}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg text-sm disabled:opacity-50"
                    >
                      {loadingAI ? "חושב..." : "שאל"}
                    </button>
                  </div>
                  {answer && (
                    <div className="bg-slate-50 border rounded-xl p-4 whitespace-pre-wrap text-sm leading-relaxed">
                      {answer}
                    </div>
                  )}
                </div>

                {/* תצוגת סיכום */}
                {selectedSource.summary && (
                  <div className="space-y-2 border-t pt-4">
                    <h3 className="font-semibold">סיכום המסמך</h3>
                    <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-4 whitespace-pre-wrap text-sm leading-relaxed">
                      {selectedSource.summary}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}