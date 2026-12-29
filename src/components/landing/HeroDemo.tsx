"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DEMO_DOCUMENT, DEMO_QUESTIONS, type DemoQuestion } from "@/lib/demo-data";
import { CitationChip } from "@/components/ui/CitationChip";

interface ConnectorCoords {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function HeroDemo() {
  const [selectedId, setSelectedId] = useState<string>(DEMO_QUESTIONS[0].id);
  const [displayedChars, setDisplayedChars] = useState<number>(
    DEMO_QUESTIONS[0].answer.length
  );
  const [connector, setConnector] = useState<ConnectorCoords | null>(null);
  const [pulsePassage, setPulsePassage] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const passageRefs = useRef<Record<string, HTMLElement | null>>({});
  const citationBadgeRef = useRef<HTMLButtonElement>(null);

  const activeQuestion: DemoQuestion =
    DEMO_QUESTIONS.find((q) => q.id === selectedId) ?? DEMO_QUESTIONS[0];

  // Stream the answer text smoothly unless reduced motion is preferred.
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const total = activeQuestion.answer.length;
    if (prefersReduced || displayedChars >= total) {
      return;
    }

    const timer = window.setInterval(() => {
      setDisplayedChars((prev) => {
        const next = Math.min(total, prev + 3);
        if (next >= total) {
          window.clearInterval(timer);
        }
        return next;
      });
    }, 18);

    return () => window.clearInterval(timer);
  }, [activeQuestion.answer.length, displayedChars]);

  function handleSelectQuestion(question: DemoQuestion) {
    setSelectedId(question.id);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setDisplayedChars(prefersReduced ? question.answer.length : 0);
  }

  // Measure and draw the SVG leader line between the highlighted passage and citation badge.
  useLayoutEffect(() => {
    function updateConnector() {
      const container = containerRef.current;
      const badge = citationBadgeRef.current;
      const passageEl = activeQuestion.citedPassageId
        ? passageRefs.current[activeQuestion.citedPassageId]
        : null;

      if (
        !container ||
        !badge ||
        !passageEl ||
        activeQuestion.refused ||
        window.innerWidth < 768
      ) {
        setConnector(null);
        return;
      }

      const cRect = container.getBoundingClientRect();
      const pRect = passageEl.getBoundingClientRect();
      const bRect = badge.getBoundingClientRect();

      setConnector({
        x1: pRect.right - cRect.left,
        y1: pRect.top + pRect.height / 2 - cRect.top,
        x2: bRect.left - cRect.left,
        y2: bRect.top + bRect.height / 2 - cRect.top,
      });
    }

    updateConnector();
    window.addEventListener("resize", updateConnector);
    return () => window.removeEventListener("resize", updateConnector);
  }, [activeQuestion, displayedChars]);

  function handleCitationClick() {
    if (!activeQuestion.citedPassageId) return;
    const el = passageRefs.current[activeQuestion.citedPassageId];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    setPulsePassage(true);
    window.setTimeout(() => setPulsePassage(false), 600);
  }

  const streamedText = activeQuestion.answer.slice(0, displayedChars);
  const isStreaming = displayedChars < activeQuestion.answer.length;

  return (
    <div
      ref={containerRef}
      className="relative mt-10 grid grid-cols-1 gap-6 md:grid-cols-12"
      aria-label="Interactive document citation demo"
    >
      {/* Desktop SVG leader line */}
      {connector && (
        <svg
          key={activeQuestion.id}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full overflow-visible md:block"
        >
          <path
            d={`M ${connector.x1} ${connector.y1} C ${
              connector.x1 + (connector.x2 - connector.x1) * 0.48
            } ${connector.y1}, ${
              connector.x1 + (connector.x2 - connector.x1) * 0.52
            } ${connector.y2}, ${connector.x2} ${connector.y2}`}
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="1.75"
            className="animate-line-draw"
          />
          <circle
            cx={connector.x1}
            cy={connector.y1}
            r="6"
            fill="var(--accent-primary)"
            className="animate-pulse-ring"
          />
          <circle
            cx={connector.x1}
            cy={connector.y1}
            r="3.5"
            fill="var(--accent-primary)"
          />
          <circle
            cx={connector.x2}
            cy={connector.y2}
            r="3.5"
            fill="var(--accent-primary)"
          />
        </svg>
      )}

      {/* Left Pane: Sample Document */}
      <section
        aria-label="Sample document excerpt"
        className="rounded-lg border border-border-subtle bg-surface p-5 shadow-sm md:col-span-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle pb-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Sample Document
            </p>
            <h2 className="font-display text-lg font-medium text-ink">
              {DEMO_DOCUMENT.title}
            </h2>
          </div>
          <span className="font-mono text-xs text-ink-muted">
            {DEMO_DOCUMENT.subtitle}
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {DEMO_DOCUMENT.passages.map((passage) => {
            const isCited = activeQuestion.citedPassageId === passage.id;
            return (
              <article
                key={passage.id}
                ref={(el) => {
                  passageRefs.current[passage.id] = el;
                }}
                className={`rounded-md border-l-2 px-3.5 py-2.5 transition-all duration-300 ease-out ${
                  isCited
                    ? "translate-x-1 border-l-[var(--accent-highlight-border)] bg-highlight shadow-xs"
                    : "border-l-transparent bg-subtle/40"
                } ${pulsePassage && isCited ? "ring-2 ring-accent/40" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-ink-secondary">
                    {passage.label}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted">
                    p. {passage.page}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-ink">
                  {passage.text}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Right Pane: Question Selector & Grounded Answer */}
      <section
        aria-label="Question and cited answer"
        className="flex flex-col justify-between rounded-lg border border-border-subtle bg-surface p-5 shadow-sm md:col-span-6"
      >
        <div>
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Ask a Prepared Question
            </p>
            <span className="font-mono text-[11px] text-accent">
              No login · $0.00
            </span>
          </div>

          <div
            role="group"
            aria-label="Sample questions"
            className="mt-4 flex flex-col gap-2"
          >
            {DEMO_QUESTIONS.map((question) => {
              const isSelected = question.id === activeQuestion.id;
              return (
                <button
                  key={question.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectQuestion(question)}
                  className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-left text-sm transition-colors ${
                    isSelected
                      ? "border-accent bg-accent-soft font-medium text-ink"
                      : "border-border-subtle bg-page text-ink-secondary hover:border-border-strong hover:text-ink"
                  }`}
                >
                  <span>{question.prompt}</span>
                  {question.refused && (
                    <span className="shrink-0 rounded-sm border border-border-strong px-1.5 py-0.5 font-mono text-[10px] uppercase text-ink-muted">
                      Unanswerable
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Answer Box */}
          <div
            aria-live="polite"
            className={`mt-5 rounded-md border p-4 ${
              activeQuestion.refused
                ? "border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)]/50"
                : "border-border-subtle bg-subtle/40"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                {activeQuestion.refused ? "Refusal · Weak Evidence" : "Grounded Answer"}
              </span>

              {!activeQuestion.refused && activeQuestion.page !== null && (
                <CitationChip
                  onButtonMount={(el) => {
                    citationBadgeRef.current = el;
                  }}
                  label={`p. ${activeQuestion.page}`}
                  pageNumber={activeQuestion.page}
                  similarity={activeQuestion.similarityScore}
                  quote={
                    DEMO_DOCUMENT.passages.find(
                      (p) => p.id === activeQuestion.citedPassageId
                    )?.text ?? ""
                  }
                  onClick={handleCitationClick}
                />
              )}

              {activeQuestion.refused && (
                <span className="rounded-sm border border-[var(--status-danger)]/40 px-2 py-0.5 font-mono text-xs text-[var(--status-danger)]">
                  Score {activeQuestion.similarityScore?.toFixed(2)} &lt; 0.65
                </span>
              )}
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-ink">
              {streamedText}
              {isStreaming && (
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-accent align-middle"
                />
              )}
            </p>
          </div>
        </div>

        <p className="mt-4 border-t border-border-subtle pt-3 font-mono text-xs text-ink-muted">
          Tip: Select the &ldquo;net profit margin&rdquo; question to see AskDocx refuse when the source lacks evidence.
        </p>
      </section>
    </div>
  );
}
