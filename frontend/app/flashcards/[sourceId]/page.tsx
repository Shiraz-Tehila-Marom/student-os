"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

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

  useEffect(() => {
    fetch(`${API_URL}/api/sources/${sourceId}/flashcards`)
      .then((res) => res.json())
      .then((data) => {
        setCards(data);
        setLoading(false);
      });
  }, [sourceId]);

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10 print:bg-white print:p-0">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* סרגל עליון — נעלם אוטומטית בהדפסה בזכות print:hidden */}
        <header className="flex items-center justify-between border-b pb-4 print:hidden">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-sm text-indigo-600 hover:underline">
              → חזרה למרכז הידע
            </Link>
            <h1 className="text-2xl font-bold">כרטיסיות לימוד ({cards.length})</h1>
          </div>
          <button
            onClick={() => window.print()}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg text-sm font-medium"
          >
            הדפס / שמור כ-PDF
          </button>
        </header>

        {loading ? (
          <p className="text-slate-500">טוען כרטיסיות...</p>
        ) : cards.length === 0 ? (
          <p className="text-slate-500">עדיין לא נוצרו כרטיסיות למקור הזה. חזרי לדף הבית ולחצי על "צור 5 כרטיסיות".</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2">
            {cards.map((card, index) => (
              <div
                key={card.id}
                className="bg-white border-2 border-slate-200 rounded-xl p-5 space-y-3 break-inside-avoid print:shadow-none"
              >
                <div className="flex justify-between items-center text-xs text-slate-400">
                  <span>כרטיסייה #{index + 1}</span>
                  <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                    {card.topic}
                  </span>
                </div>
                <p className="font-bold text-slate-900 text-base">{card.question}</p>
                <hr className="border-dashed" />
                <p className="text-slate-700 text-sm leading-relaxed">{card.answer}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}