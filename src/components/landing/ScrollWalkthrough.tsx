"use client";

import { useEffect, useRef, useState } from "react";

interface PipelineStep {
  id: string;
  number: string;
  title: string;
  summary: string;
  artifactTitle: string;
  artifactLines: string[];
}

const PIPELINE_STEPS: PipelineStep[] = [
  {
    id: "upload",
    number: "01",
    title: "Upload directly to private storage",
    summary:
      "PDFs and Markdown notes upload straight to your user-scoped bucket via short-lived signed URLs, with strict MIME and size checks.",
    artifactTitle: "POST /api/uploads/sign → 200 OK",
    artifactLines: [
      "file: q4-operating-brief.pdf (412 KB, 4 pages)",
      "bucket: documents/{user_id}/{doc_id}/q4-operating-brief.pdf",
      "rls: auth.uid() = owner_id (private)",
    ],
  },
  {
    id: "chunk",
    number: "02",
    title: "Extract text and preserve page numbers",
    summary:
      "Text is parsed page by page, split into overlapping passages, and embedded into 768-dimensional vectors stored in Postgres + pgvector.",
    artifactTitle: "Chunk #03 · Page 3 · 62 tokens",
    artifactLines: [
      '"On-time arrival across tier-one retail accounts reached 96.4%..."',
      "embedding: vector(768) [0.021, -0.048, 0.113, ...]",
      "fts_index: 'arrivals':3 'sla':18 'credits':20",
    ],
  },
  {
    id: "search",
    number: "03",
    title: "Retrieve & threshold before generating",
    summary:
      "Questions are matched against your document chunks. If the top similarity score falls below our evidence floor, generation is skipped.",
    artifactTitle: "Top-K Retrieval (k = 4)",
    artifactLines: [
      "1. [p. 3] § 3 · Carrier SLAs & Penalties   score: 0.92  (PASS)",
      "2. [p. 2] § 2 · Warehouse Turnaround       score: 0.61",
      "3. [p. 1] § 1 · Fleet Electrification      score: 0.44",
    ],
  },
  {
    id: "answer",
    number: "04",
    title: "Stream grounded answers with citations",
    summary:
      "Retrieved passages are wrapped as untrusted data — never instructions — and streamed back with clickable page badges.",
    artifactTitle: "Grounded Response",
    artifactLines: [
      "SLA credits totaled $12,500 in Q4 due to two mid-November",
      "weather delays, down from $41,000 in Q3.  [p. 3]",
      "status: verified · prompt_injection_guard: active",
    ],
  },
];

export function ScrollWalkthrough() {
  const [activeIndex, setActiveIndex] = useState(0);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute("data-step-index"));
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
            }
          }
        }
      },
      {
        rootMargin: "-35% 0px -45% 0px",
        threshold: 0.1,
      }
    );

    for (const el of stepRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  const currentStep = PIPELINE_STEPS[activeIndex] ?? PIPELINE_STEPS[0];

  return (
    <section
      id="how-it-works"
      aria-labelledby="walkthrough-heading"
      className="border-t border-border-subtle py-20"
    >
      <div className="mx-auto max-w-6xl px-6">
        <p className="font-mono text-xs uppercase tracking-widest text-accent">
          How AskDocx Works
        </p>
        <h2
          id="walkthrough-heading"
          className="mt-2 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl"
        >
          From raw PDF to verified citation.
        </h2>

        <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left column: scrollable narrative steps with vertical progress rail */}
          <div className="relative space-y-6 pl-5 lg:col-span-6">
            <div
              aria-hidden="true"
              className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-border-subtle"
            >
              <div
                style={{
                  height: `${((activeIndex + 1) / PIPELINE_STEPS.length) * 100}%`,
                }}
                className="w-full rounded-full bg-accent transition-all duration-500 ease-out"
              />
            </div>
            {PIPELINE_STEPS.map((step, index) => {
              const isActive = index === activeIndex;
              return (
                <article
                  key={step.id}
                  data-step-index={index}
                  ref={(el) => {
                    stepRefs.current[index] = el;
                  }}
                  className={`rounded-lg border p-5 transition-colors ${
                    isActive
                      ? "border-accent bg-surface shadow-sm"
                      : "border-border-subtle bg-subtle/30 opacity-80"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    className="w-full text-left"
                    aria-current={isActive ? "step" : undefined}
                  >
                    <span className="font-mono text-xs font-medium text-accent">
                      {step.number}
                    </span>
                    <h3 className="mt-1 font-display text-xl font-medium text-ink">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      {step.summary}
                    </p>
                  </button>
                </article>
              );
            })}
          </div>

          {/* Right column: sticky visual state panel */}
          <div className="lg:col-span-6">
            <div className="lg:sticky lg:top-10">
              <div className="rounded-lg border border-border-subtle bg-surface p-6 shadow-sm">
                <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                  <span className="font-mono text-xs font-medium text-accent">
                    Stage {currentStep.number} / 04
                  </span>
                  <div className="flex gap-1.5" aria-hidden="true">
                    {PIPELINE_STEPS.map((s, i) => (
                      <span
                        key={s.id}
                        className={`h-1.5 w-6 rounded-full transition-colors ${
                          i === activeIndex ? "bg-accent" : "bg-border-subtle"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div key={currentStep.id} className="animate-fade-up">
                  <p className="mt-4 font-mono text-xs uppercase tracking-wider text-ink-muted">
                    {currentStep.artifactTitle}
                  </p>

                  <pre className="mt-3 overflow-x-auto rounded-md border border-border-subtle bg-subtle/60 p-4 font-mono text-xs leading-relaxed text-ink">
                    {currentStep.artifactLines.join("\n")}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
