"use client";

import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

interface MarkdownMathProps {
  content: string;
}

export default function MarkdownMath({ content }: MarkdownMathProps) {
  return (
    <div className="space-y-2.5 text-[15px] leading-7 text-slate-800">
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-xl font-bold text-slate-900 mt-4 mb-2 border-b border-slate-200 pb-1">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-lg font-bold text-slate-900 mt-4 mb-1.5">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-base font-bold text-indigo-800 mt-3 mb-1">{children}</h3>
          ),
          p: ({ children }) => <p className="leading-7">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pr-5 space-y-1.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pr-5 space-y-1.5">{children}</ol>,
          li: ({ children }) => <li className="leading-7">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-bold text-slate-900">{children}</strong>
          ),
          hr: () => <hr className="border-slate-200 my-4" />,
          blockquote: ({ children }) => (
            <blockquote className="border-r-4 border-indigo-400 bg-indigo-50/50 pr-4 py-2 rounded-l-lg text-slate-700">
              {children}
            </blockquote>
          ),
          pre: ({ children }) => (
            <pre
              dir="ltr"
              className="bg-slate-900 text-slate-100 rounded-xl p-4 overflow-x-auto text-xs leading-6 font-mono my-3"
            >
              {children}
            </pre>
          ),
          code: ({ className, children }) => {
            if (className?.includes("language-")) {
              return <code className={className}>{children}</code>;
            }
            return (
              <code
                dir="ltr"
                className="bg-slate-100 text-indigo-700 px-1.5 py-0.5 rounded font-mono text-[0.85em]"
              >
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}