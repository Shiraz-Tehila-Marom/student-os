"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  Link2,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import MarkdownMath from "@/components/MarkdownMath";

const API_URL = "http://localhost:8000";

interface Source {
  id: number;
  title: string;
  course_name: string;
  source_type: string;
  file_path_or_url: string;
  summary: string | null;
}

interface ChatMessage {
  id: number;
  source_id: number;
  question: string;
  answer: string;
  created_at: string;
}

interface StatusMessage {
  text: string;
  type: "success" | "error" | "info";
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function formatApiError(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((err) =>
        typeof err === "object" && err !== null && "msg" in err
          ? String(err.msg)
          : String(err)
      )
      .join(" | ");
  }
  if (typeof detail === "object" && detail !== null && "msg" in detail) {
    return String((detail as { msg: unknown }).msg);
  }
  return fallback;
}

function formatTimestamp(isoString: string): string {
  try {
    const normalized = isoString.endsWith("Z") ? isoString : `${isoString}Z`;
    return new Intl.DateTimeFormat("he-IL", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(normalized));
  } catch {
    return "";
  }
}

export default function Home() {
  const [sources, setSources] = useState<Source[]>([]);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCourse, setSelectedCourse] = useState<string>("הכל");

  // הוספת מקור (PDF או קישור)
  const [showAddForm, setShowAddForm] = useState(false);
  const [addMode, setAddMode] = useState<"pdf" | "link">("pdf");
  const [title, setTitle] = useState("");
  const [courseName, setCourseName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);
  const [saving, setSaving] = useState(false);

  // אזור עבודה + היסטוריית צ'אט
  const [activeTab, setActiveTab] = useState<"ask" | "summary">("ask");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusMessage | null>(null);

  const fetchSources = async (): Promise<Source[]> => {
    try {
      const res = await fetch(`${API_URL}/api/sources`);
      if (res.ok) {
        const data: Source[] = await res.json();
        setSources(data);
        return data;
      }
    } catch {
      setStatus({ text: "לא ניתן להתחבר לשרת. ודאי שה-Backend רץ.", type: "error" });
    }
    return [];
  };

  useEffect(() => {
    fetchSources();
  }, []);

  // טעינת היסטוריית הצ'אט בכל פעם שמחליפים מסמך PDF
  useEffect(() => {
    if (!selectedSource?.id || selectedSource.source_type !== "pdf") {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingMessages(true);

    fetch(`${API_URL}/api/sources/${selectedSource.id}/messages`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled) {
          setMessages(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (!cancelled) setMessages([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedSource?.id, selectedSource?.source_type]);

  const courses = useMemo(() => {
    const unique = Array.from(new Set(sources.map((s) => s.course_name)));
    return ["הכל", ...unique];
  }, [sources]);

  const filteredSources = useMemo(() => {
    return sources.filter((src) => {
      const matchesCourse = selectedCourse === "הכל" || src.course_name === selectedCourse;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        src.title.toLowerCase().includes(q) ||
        src.course_name.toLowerCase().includes(q);
      return matchesCourse && matchesQuery;
    });
  }, [sources, selectedCourse, searchQuery]);

  const resetForm = () => {
    setTitle("");
    setCourseName("");
    setFile(null);
    setUrl("");
    setFileInputKey((k) => k + 1);
  };

  const handleUploadPDF = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title.trim() || !courseName.trim()) return;

    const uploadedTitle = title.trim();
    const uploadedCourse = courseName.trim();

    setSaving(true);
    setStatus(null);
    const formData = new FormData();
    formData.append("title", uploadedTitle);
    formData.append("course_name", uploadedCourse);
    formData.append("file", file);

    try {
      const res = await fetch(`${API_URL}/api/sources/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(formatApiError(data?.detail, "שגיאה בהעלאת הקובץ"));
      }

      const targetId = data?.id ?? data?.source_id ?? data?.source?.id;
      resetForm();
      setShowAddForm(false);

      const updatedList = await fetchSources();
      let matched: Source | null = null;

      if (targetId != null) {
        matched = updatedList.find((s) => Number(s.id) === Number(targetId)) ?? null;
      } else {
        const sameNameItems = updatedList.filter(
          (s) => s.title === uploadedTitle && s.course_name === uploadedCourse
        );
        if (sameNameItems.length > 0) {
          matched = sameNameItems.reduce((latest, cur) =>
            cur.id > latest.id ? cur : latest
          );
        }
      }

      setSelectedSource(matched);
      setActiveTab("ask");
      setStatus({
        text: matched
          ? "ה-PDF הועלה ואונדקס בהצלחה!"
          : "ה-PDF הועלה! בחרי אותו מהרשימה כדי לשאול שאלות.",
        type: "success",
      });
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : "הייתה שגיאה בהעלאת הקובץ.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !title.trim() || !courseName.trim()) return;

    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch(`${API_URL}/api/sources/link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          course_name: courseName.trim(),
          url: url.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(formatApiError(data?.detail, "שגיאה בשמירת הקישור"));
      }
      resetForm();
      setShowAddForm(false);
      await fetchSources();
      setSelectedSource(data?.id != null ? data : null);
      setStatus({ text: "הקישור נשמר בספרייה שלך!", type: "success" });
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : "שגיאה בשמירת הקישור",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await fetch(`${API_URL}/api/sources/${id}`, { method: "DELETE" });
    if (selectedSource?.id === id) {
      setSelectedSource(null);
      setMessages([]);
    }
    await fetchSources();
    setStatus({ text: "המקור נמחק.", type: "info" });
  };

  const handleAsk = async () => {
    if (!selectedSource?.id || !question.trim()) return;
    const currentQuestion = question.trim();
    setLoadingAction("ask");
    setActiveTab("ask");
    setStatus(null);
    try {
      const res = await fetch(`${API_URL}/api/sources/${selectedSource.id}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: currentQuestion }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMessages((prev) => [data as ChatMessage, ...prev]);
        setQuestion("");
      } else {
        setStatus({
          text: formatApiError(data?.detail, "שגיאה בקבלת תשובה"),
          type: "error",
        });
      }
    } catch {
      setStatus({ text: "שגיאת תקשורת מול השרת.", type: "error" });
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDeleteMessage = async (messageId: number) => {
    await fetch(`${API_URL}/api/messages/${messageId}`, { method: "DELETE" });
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  };

  const handleClearMessages = async () => {
    if (!selectedSource?.id) return;
    await fetch(`${API_URL}/api/sources/${selectedSource.id}/messages`, {
      method: "DELETE",
    });
    setMessages([]);
    setStatus({ text: "היסטוריית השיחה למסמך זה נוקתה.", type: "info" });
  };

  const handleSummarize = async () => {
    if (!selectedSource?.id) return;
    setLoadingAction("summarize");
    setStatus({ text: "מייצר סיכום מהמסמך...", type: "info" });
    try {
      const res = await fetch(`${API_URL}/api/sources/${selectedSource.id}/summarize`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const updated = { ...selectedSource, summary: data.summary };
        setSelectedSource(updated);
        setSources((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        setActiveTab("summary");
        setStatus({ text: "הסיכום נשמר בהצלחה!", type: "success" });
      } else {
        setStatus({
          text: formatApiError(data?.detail, "שגיאה ביצירת סיכום"),
          type: "error",
        });
      }
    } catch {
      setStatus({ text: "שגיאת תקשורת מול השרת.", type: "error" });
    } finally {
      setLoadingAction(null);
    }
  };

  const handleGenerateFlashcards = async () => {
    if (!selectedSource?.id) return;
    setLoadingAction("flashcards");
    setStatus({ text: "מייצר 5 כרטיסיות לימוד...", type: "info" });
    try {
      const res = await fetch(
        `${API_URL}/api/sources/${selectedSource.id}/flashcards?count=5`,
        { method: "POST" }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatus({
          text: "נוצרו 5 כרטיסיות חדשות! לחצי על 'תרגול והדפסה' כדי לצפות בהן.",
          type: "success",
        });
      } else {
        setStatus({
          text: formatApiError(data?.detail, "שגיאה ביצירת כרטיסיות"),
          type: "error",
        });
      }
    } catch {
      setStatus({ text: "שגיאת תקשורת מול השרת.", type: "error" });
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* סרגל צד ימני */}
      <aside className="w-full lg:w-80 xl:w-96 bg-white border-b lg:border-b-0 lg:border-l border-slate-200 flex flex-col lg:h-screen lg:sticky lg:top-0">
        {/* לוגו וכותרת */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">Student OS</h1>
              <p className="text-xs text-slate-500">
                {sources.length} מקורות · {Math.max(0, courses.length - 1)} קורסים
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-xl text-xs font-medium transition shadow-sm cursor-pointer"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddForm ? "סגור" : "הוספה"}
          </button>
        </div>

        {/* טופס הוספת PDF / קישור מתקפל */}
        {showAddForm && (
          <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
            <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-1 rounded-xl text-xs font-medium">
              <button
                type="button"
                onClick={() => setAddMode("pdf")}
                className={`py-1.5 rounded-lg transition cursor-pointer ${
                  addMode === "pdf" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                }`}
              >
                קובץ PDF
              </button>
              <button
                type="button"
                onClick={() => setAddMode("link")}
                className={`py-1.5 rounded-lg transition cursor-pointer ${
                  addMode === "link" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                }`}
              >
                קישור / סימנייה
              </button>
            </div>

            <form
              onSubmit={addMode === "pdf" ? handleUploadPDF : handleAddLink}
              className="space-y-2.5"
            >
              <input
                type="text"
                placeholder="שם הקורס (למשל: אינפי 1)"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-indigo-600 placeholder:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
              <input
                type="text"
                placeholder={addMode === "pdf" ? "כותרת (למשל: מבחן עבר 2022)" : "שם המאמר / הסרטון"}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-indigo-600 placeholder:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />

              {addMode === "pdf" ? (
                <input
                  key={fileInputKey}
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:ml-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-medium hover:file:bg-indigo-100"
                  required
                />
              ) : (
                <input
                  type="url"
                  dir="ltr"
                  placeholder="https://..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-indigo-600 placeholder:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white py-2 rounded-xl text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {addMode === "pdf" ? (saving ? "מעלה ומאנדקס..." : "העלאת PDF") : "שמירת קישור"}
              </button>
            </form>
          </div>
        )}

        {/* חיפוש וסינון קורסים */}
        <div className="p-4 space-y-3 border-b border-slate-100">
          <div className="relative">
            <Search className="w-4 h-4 text-indigo-500 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="חיפוש לפי שם או קורס..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-sm text-indigo-600 placeholder:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
            />
          </div>

          {courses.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {courses.map((course) => (
                <button
                  key={course}
                  onClick={() => setSelectedCourse(course)}
                  className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                    selectedCourse === course
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {course}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* רשימת המקורות */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredSources.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-10">לא נמצאו מקורות תואמים</p>
          ) : (
            filteredSources.map((src) => {
              const isSelected = selectedSource?.id === src.id;
              const isLink = src.source_type === "link";
              return (
                <div
                  key={src.id}
                  onClick={() => {
                    setSelectedSource(src);
                    setStatus(null);
                    setActiveTab("ask");
                  }}
                  className={`group p-3 rounded-xl border transition cursor-pointer flex items-start gap-3 ${
                    isSelected
                      ? "border-indigo-500 bg-indigo-50/70 shadow-sm"
                      : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg shrink-0 flex items-center justify-center ${
                      isLink
                        ? "bg-sky-100 text-sky-700"
                        : isSelected
                          ? "bg-indigo-600 text-white"
                          : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {isLink ? <Link2 className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-slate-900 truncate">{src.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md truncate">
                        {src.course_name}
                      </span>
                      {src.summary && (
                        <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          מסוכם
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(src.id);
                    }}
                    title="מחק מקור"
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* אזור עבודה ראשי */}
      <main className="flex-1 p-5 md:p-8 lg:p-10 max-w-5xl w-full mx-auto space-y-6">
        {/* הודעת סטטוס */}
        {status && (
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${
              status.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : status.type === "error"
                  ? "bg-red-50 border-red-200 text-red-800"
                  : "bg-indigo-50 border-indigo-200 text-indigo-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {status.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{status.text}</span>
            </div>
            <button
              onClick={() => setStatus(null)}
              className="cursor-pointer opacity-70 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {!selectedSource ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-10 md:p-16 text-center space-y-5 shadow-sm mt-6">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-indigo-100 to-violet-100 text-indigo-600 flex items-center justify-center">
              <BookOpen className="w-8 h-8" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="text-2xl font-bold text-slate-900">ברוכה הבאה למרכז הידע שלך</h2>
              <p className="text-slate-500 text-sm leading-relaxed">
                בחרי מקור מהרשימה כדי לשאול שאלות עם נוסחאות מסודרות, להפיק סיכומים או לתרגל עם כרטיסיות לימוד והדפסה.
              </p>
            </div>
            <button
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              הוסיפי PDF או קישור חדש
            </button>
          </div>
        ) : selectedSource.source_type === "link" ? (
          /* תצוגת סימנייה / קישור */
          <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-sky-100 text-sky-700 px-3 py-1 rounded-full">
                  <Link2 className="w-3.5 h-3.5" />
                  סימנייה · {selectedSource.course_name}
                </span>
                <h2 className="text-2xl font-bold text-slate-900">{selectedSource.title}</h2>
                <p dir="ltr" className="text-sm text-slate-500 text-right truncate max-w-xl">
                  {getDomain(selectedSource.file_path_or_url)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={selectedSource.file_path_or_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition shadow-sm"
              >
                <ExternalLink className="w-4 h-4" />
                פתח קישור בלשונית חדשה
              </a>
            </div>

            <p className="text-xs text-slate-400 border-t pt-4">
              תמיכה מלאה בסיכום ושאילת AI ישירות מקישורים חיצוניים תתווסף בשלב הבא.
            </p>
          </div>
        ) : (
          /* תצוגת PDF מלאה */
          <div className="space-y-6">
            {/* כרטיס כותרת + פעולות מהירות */}
            <header className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full">
                    <FileText className="w-3.5 h-3.5" />
                    {selectedSource.course_name}
                  </span>
                  <h2 className="text-2xl md:text-3xl font-bold text-slate-900">
                    {selectedSource.title}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleSummarize}
                    disabled={loadingAction !== null}
                    className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-sm font-medium disabled:opacity-50 transition cursor-pointer"
                  >
                    {loadingAction === "summarize" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    {selectedSource.summary ? "צור סיכום מחדש" : "סכם מסמך"}
                  </button>

                  <button
                    onClick={handleGenerateFlashcards}
                    disabled={loadingAction !== null}
                    className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium disabled:opacity-50 transition cursor-pointer"
                  >
                    {loadingAction === "flashcards" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    צור 5 כרטיסיות
                  </button>

                  <Link
                    href={`/flashcards/${selectedSource.id}`}
                    className="inline-flex items-center gap-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-4 py-2.5 rounded-xl text-sm font-medium transition"
                  >
                    <Layers className="w-4 h-4" />
                    תרגול והדפסה
                  </Link>
                </div>
              </div>

              {/* טאבים */}
              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveTab("ask")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                      activeTab === "ask"
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                    צ'אט AI {messages.length > 0 && `(${messages.length})`}
                  </button>
                  <button
                    onClick={() => setActiveTab("summary")}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                      activeTab === "summary"
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    סיכום המסמך
                  </button>
                </div>

                {activeTab === "ask" && messages.length > 0 && (
                  <button
                    onClick={handleClearMessages}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-600 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    נקה היסטוריה
                  </button>
                )}
              </div>
            </header>

            {/* תוכן הטאב הפעיל */}
            {activeTab === "ask" ? (
              <section className="space-y-4">
                {/* תיבת שליחת שאלה חדשה */}
                <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="למשל: תכתוב לי תשובה פורמלית ומובנת לשאלה 1..."
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !loadingAction) handleAsk();
                      }}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-indigo-600 placeholder:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
                    />
                    <button
                      onClick={handleAsk}
                      disabled={loadingAction !== null || !question.trim()}
                      className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl text-sm font-medium disabled:opacity-50 transition cursor-pointer"
                    >
                      {loadingAction === "ask" ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      שאל
                    </button>
                  </div>
                </div>

                {/* אינדיקטור טעינה לשאלה החדשה — מופיע בראש השרשור */}
                {loadingAction === "ask" && (
                  <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 flex items-center gap-3 text-sm text-indigo-700 font-medium">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    קורא את המסמך ומנסח תשובה...
                  </div>
                )}

                {/* רשימת השיחות השמורות — החדשה ביותר למעלה */}
                {loadingMessages ? (
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 flex items-center justify-center gap-2 text-sm text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    טוען היסטוריית שיחות...
                  </div>
                ) : messages.length === 0 && loadingAction !== "ask" ? (
                  <div className="bg-white border border-dashed border-slate-200 rounded-3xl p-10 text-center space-y-2">
                    <MessageSquare className="w-7 h-7 text-slate-300 mx-auto" />
                    <p className="text-sm font-medium text-slate-600">עדיין אין שיחות במסמך הזה</p>
                    <p className="text-xs text-slate-400">
                      כל שאלה שתשאלי תישמר כאן אוטומטית כדי שתוכלי לחזור אליה לפני המבחן.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {messages.map((msg, index) => (
                      <article
                        key={msg.id}
                        className={`bg-white border rounded-3xl overflow-hidden shadow-sm transition ${
                          index === 0 ? "border-indigo-200" : "border-slate-200"
                        }`}
                      >
                        {/* כותרת השאלה */}
                        <div className="bg-indigo-50/70 border-b border-indigo-100 px-6 py-4 flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-indigo-600 font-medium">
                              <span>השאלה שלך</span>
                              {msg.created_at && (
                                <>
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-1 text-slate-500 font-normal">
                                    <Clock className="w-3 h-3" />
                                    {formatTimestamp(msg.created_at)}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-sm md:text-base font-bold text-slate-900">
                              {msg.question}
                            </p>
                          </div>

                          <button
                            onClick={() => handleDeleteMessage(msg.id)}
                            title="מחק שאלה זו"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* גוף התשובה */}
                        <div className="p-6">
                          <MarkdownMath content={msg.answer} />
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <section className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                {selectedSource.summary ? (
                  <MarkdownMath content={selectedSource.summary} />
                ) : (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-slate-500 text-sm">עדיין לא נוצר סיכום למסמך הזה.</p>
                    <button
                      onClick={handleSummarize}
                      disabled={loadingAction !== null}
                      className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-sm font-medium cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      צרי סיכום עכשיו
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}