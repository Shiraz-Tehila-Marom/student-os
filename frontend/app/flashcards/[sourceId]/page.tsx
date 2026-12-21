"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  PlayCircle,
  Printer,
  RotateCw,
  Trash2,
} from "lucide-react";
import MarkdownMath from "@/components/MarkdownMath";

const API_URL = "http://localhost:8000";

interface Flashcard {
  id: number;
  question: string;
  answer: string;
  topic: string;
}

export default function FlashcardsPage() {
  const { sourceId } = useParams();
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"study" | "grid">("study");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/api/sources/${sourceId}/flashcards`)
      .then((res) => res.json())
      .then((data) => {
        setCards(Array.isArray(data) ? data : []);
        setLoading(false);
      });
  }, [sourceId]);

  const handleDeleteCard = async (cardId: number) => {
    await fetch(`${API_URL}/api/flashcards/${cardId}`, { method: "DELETE" });
    const nextCards = cards.filter((c) => c.id !== cardId);
    setCards(nextCards);
    setCurrentIndex((prev) => Math.max(0, Math.min(prev, nextCards.length - 1)));
    setFlipped(false);
  };

  const currentCard = cards[currentIndex];

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10 print:bg-white print:p-0">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* סרגל עליון (מוסתר בהדפסה) */}
        <header className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm print:hidden">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              <ArrowRight className="w-4 h-4" />
              חזרה למרכז הידע
            </Link>
            <span className="text-slate-300">|</span>
            <h1 className="text-lg font-bold text-slate-900">
              כרטיסיות לימוד ({cards.length})
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-medium">
              <button
                onClick={() => setMode("study")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  mode === "study" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                }`}
              >
                <PlayCircle className="w-3.5 h-3.5" />
                תרגול
              </button>
              <button
                onClick={() => setMode("grid")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  mode === "grid" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                תצוגת רשת
              </button>
            </div>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              הדפס / PDF
            </button>
          </div>
        </header>

        {loading ? (
          <p className="text-slate-500 text-center py-12">טוען כרטיסיות...</p>
        ) : cards.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center text-slate-500">
            עדיין לא נוצרו כרטיסיות למקור הזה. חזרי לדף הבית ולחצי על "צור 5 כרטיסיות".
          </div>
        ) : (
          <>
            {/* מצב תרגול אינטראקטיבי (מוסתר בהדפסה) */}
            {mode === "study" && currentCard && (
              <div className="max-w-2xl mx-auto space-y-6 pt-4 print:hidden">
                <div className="flex items-center justify-between text-sm text-slate-500 px-1">
                  <span>
                    כרטיסייה {currentIndex + 1} מתוך {cards.length}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full text-xs font-medium">
                      {currentCard.topic}
                    </span>
                    <button
                      onClick={() => handleDeleteCard(currentCard.id)}
                      className="text-slate-400 hover:text-red-600 transition cursor-pointer"
                      title="מחק כרטיסייה"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* הכרטיסייה המתהפכת */}
                <div
                  className="perspective cursor-pointer"
                  onClick={() => setFlipped((f) => !f)}
                >
                  <div
                    className={`grid transition-transform duration-500 transform-style-3d ${
                      flipped ? "rotate-y-180" : ""
                    }`}
                  >
                    {/* צד קדמי — שאלה */}
                    <div className="col-start-1 row-start-1 backface-hidden bg-white border-2 border-slate-200 rounded-3xl p-8 md:p-10 min-h-[260px] flex flex-col justify-between shadow-sm">
                      <span className="text-xs font-semibold text-indigo-600">שאלה</span>
                      <div className="my-6 text-center text-lg font-bold text-slate-900">
                        <MarkdownMath content={currentCard.question} />
                      </div>
                      <span className="text-xs text-slate-400 flex items-center justify-center gap-1.5">
                        <RotateCw className="w-3.5 h-3.5" />
                        לחצי כדי להציג תשובה
                      </span>
                    </div>

                    {/* צד אחורי — תשובה */}
                    <div className="col-start-1 row-start-1 backface-hidden rotate-y-180 bg-gradient-to-br from-indigo-50 to-white border-2 border-indigo-200 rounded-3xl p-8 md:p-10 min-h-[260px] flex flex-col justify-between shadow-sm">
                      <span className="text-xs font-semibold text-emerald-700">תשובה</span>
                      <div className="my-6 text-center">
                        <MarkdownMath content={currentCard.answer} />
                      </div>
                      <span className="text-xs text-slate-400 flex items-center justify-center gap-1.5">
                        <RotateCw className="w-3.5 h-3.5" />
                        לחצי כדי לחזור לשאלה
                      </span>
                    </div>
                  </div>
                </div>

                {/* ניווט בין כרטיסיות */}
                <div className="flex items-center justify-center gap-4">
                  <button
                    onClick={() => {
                      setFlipped(false);
                      setCurrentIndex((i) => Math.max(0, i - 1));
                    }}
                    disabled={currentIndex === 0}
                    className="inline-flex items-center gap-1 bg-white border border-slate-200 hover:bg-slate-50 px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                    הקודמת
                  </button>
                  <button
                    onClick={() => {
                      setFlipped(false);
                      setCurrentIndex((i) => Math.min(cards.length - 1, i + 1));
                    }}
                    disabled={currentIndex === cards.length - 1}
                    className="inline-flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-40 cursor-pointer"
                  >
                    הבאה
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* מצב רשת / הדפסה (מוצג תמיד בהדפסה, ועל המסך כשנבחר מצב רשת) */}
            <div
              className={`grid-cols-1 md:grid-cols-2 gap-4 print:grid print:grid-cols-2 print:gap-4 ${
                mode === "grid" ? "grid" : "hidden"
              }`}
            >
              {cards.map((card, index) => (
                <div
                  key={card.id}
                  className="bg-white border-2 border-slate-200 rounded-2xl p-5 space-y-3 break-inside-avoid shadow-sm print:shadow-none"
                >
                  <div className="flex justify-between items-center text-xs text-slate-400">
                    <span>כרטיסייה #{index + 1}</span>
                    <div className="flex items-center gap-2">
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium">
                        {card.topic}
                      </span>
                      <button
                        onClick={() => handleDeleteCard(card.id)}
                        className="text-slate-400 hover:text-red-600 print:hidden cursor-pointer"
                        title="מחק כרטיסייה"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="font-bold text-slate-900">
                    <MarkdownMath content={card.question} />
                  </div>
                  <hr className="border-dashed border-slate-200" />
                  <MarkdownMath content={card.answer} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}