"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { SiteContent } from "@/lib/content-types";

/* The 200 test photographs of THINGS-EEG2 as 200 squares, followed through the
 * three steps of the paper: shown to ten people, picked out from their EEG, and
 * picked out again from the picture a generator drew out of that EEG. Every
 * square and every percentage comes from the released results, one bit per
 * person and photograph (src/content/lost-in-generation.json).
 *
 * It walks through the steps once when it comes into view and then only moves
 * when the visitor asks for something. */

type Copy = SiteContent["home"]["explorer"];
export type Hits = Record<
  "read" | "direct" | "prior" | "retrieval" | "readWrong" | "directWrong" | "priorWrong" | "retrievalWrong",
  string[]
>;
type Route = "direct" | "prior" | "retrieval";

const COLS = 20;
const ROUTES: Route[] = ["direct", "prior", "retrieval"];
const PEOPLE = Array.from({ length: 10 }, (_, i) => i);
const CYAN = "56, 189, 248";
const VIOLET = "150, 138, 255";

const unpack = (hex: string) => [...hex].flatMap((c) => [8, 4, 2, 1].map((b) => (parseInt(c, 16) & b ? 1 : 0)));
const percent = (v: number) => `${Number(v.toFixed(2))}%`;

/** How many of the chosen people got each photograph right, and the share overall. */
function tally(rows: number[][], person: number | null) {
  const used = person === null ? rows : [rows[person]];
  const counts = used[0].map((_, i) => used.reduce((sum, row) => sum + row[i], 0));
  return { counts, rate: (100 * counts.reduce((a, b) => a + b, 0)) / (counts.length * used.length) };
}

export function GenerationExplorer({ copy, objects, hits }: { copy: Copy; objects: string[]; hits: Hits }) {
  const root = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [step, setStep] = useState(0);
  const [route, setRoute] = useState<Route>("direct");
  const [person, setPerson] = useState<number | null>(null);
  const [wrong, setWrong] = useState(false);
  const [active, setActive] = useState<number | null>(null);

  const rows = useMemo(
    () => Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, v.map(unpack)])) as Record<keyof Hits, number[][]>,
    [hits]
  );
  const read = tally(wrong ? rows.readWrong : rows.read, person);
  const drawn = tally(wrong ? rows[`${route}Wrong`] : rows[route], person);
  const people = person === null ? 10 : 1;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, to: number) => timers.push(setTimeout(() => !touched.current && setStep(to), ms));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      later(0, 2);
      return () => timers.forEach(clearTimeout);
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        later(1100, 1);
        later(3000, 2);
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
    };
  }, []);

  const act = (change: () => void) => {
    touched.current = true;
    change();
  };

  const steps = [
    { ...copy.steps.shown, value: "200", share: 100, tone: "bg-foreground/70" },
    { ...copy.steps.read, value: percent(read.rate), share: read.rate, tone: "bg-accent" },
    { ...copy.steps.drawn, value: percent(drawn.rate), share: drawn.rate, tone: "bg-accent-2" },
  ];

  const tile = (i: number): React.CSSProperties => {
    if (step === 0) return { backgroundColor: "rgba(234, 242, 255, 0.72)" };
    const r = read.counts[i] / people;
    if (step === 1) return { backgroundColor: r ? `rgba(${CYAN}, ${0.16 + 0.84 * r})` : undefined };
    const d = drawn.counts[i] / people;
    return {
      backgroundColor: d ? `rgba(${VIOLET}, ${0.3 + 0.7 * d})` : undefined,
      // What the EEG carried stays visible as an outline, so the loss can be seen.
      boxShadow: r ? `inset 0 0 0 1.5px rgba(${CYAN}, ${0.14 + 0.6 * r})` : undefined,
    };
  };

  const describe = (i: number) => {
    if (person !== null) {
      const a = read.counts[i] ? "read from the EEG" : "not read from the EEG";
      return step === 2 ? `${a}, ${drawn.counts[i] ? "recognisable once drawn" : "not recognisable once drawn"}` : a;
    }
    const a = read.counts[i] ? `read from the EEG of ${read.counts[i]} in 10 people` : "not read from anyone's EEG";
    if (step !== 2) return a;
    return `${a}, ${drawn.counts[i] ? `recognisable once drawn for ${drawn.counts[i]}` : "not recognisable once drawn"}`;
  };

  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const hit = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.dataset.tile;
    setActive(hit === undefined ? null : Number(hit));
  };
  const move = (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLS, ArrowUp: -COLS }[e.key];
    if (!by) return;
    e.preventDefault();
    setActive((v) => (v === null ? 0 : Math.min(objects.length - 1, Math.max(0, v + by))));
  };

  const chip = (on: boolean) =>
    cn(
      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
      on
        ? "border-accent/60 bg-accent-soft text-foreground"
        : "border-border-strong text-foreground-muted hover:border-accent/40 hover:text-foreground"
    );

  return (
    <div className="mt-12 grid gap-y-8 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-0">
      {/* The steps are also the chart: each bar is drawn to the same scale */}
      <div className="order-2 lg:order-none lg:row-span-2">
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <li key={s.label}>
              <button
                type="button"
                aria-pressed={step === i}
                onClick={() => act(() => setStep(i))}
                className={cn(
                  "block w-full rounded-xl border px-4 py-3.5 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  step === i ? "border-border-strong bg-surface" : "border-transparent hover:bg-surface/60"
                )}
              >
                <span className="flex items-baseline justify-between gap-4">
                  <span className={cn("text-base font-medium", step === i ? "text-foreground" : "text-foreground-muted")}>
                    {s.label}
                  </span>
                  <span className="font-display text-2xl tabular-nums text-foreground">{s.value}</span>
                </span>
                <span className="mt-2.5 block h-1.5 rounded-full bg-foreground/[0.07]" aria-hidden="true">
                  <span
                    className={cn("block h-full min-w-[3px] rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none", s.tone)}
                    style={{ width: `${s.share}%` }}
                  />
                </span>
                <span className="mt-2.5 block text-sm leading-relaxed text-foreground-muted">{s.text}</span>
              </button>
            </li>
          ))}
        </ol>

        <fieldset className="mt-6">
          <legend className="text-xs font-medium text-foreground-faint">{copy.routeLabel}</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {ROUTES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={route === r}
                onClick={() => act(() => { setRoute(r); setStep(2); })}
                className={chip(route === r)}
              >
                {copy.routes[r]}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <div ref={root} className="order-1 lg:order-none">
        <div
          role="group"
          tabIndex={0}
          aria-label={copy.gridLabel}
          onPointerMove={at}
          onPointerDown={at}
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
          onKeyDown={move}
          className="grid touch-pan-y gap-[3px] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-8 focus-visible:ring-offset-background sm:gap-1.5"
          style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
        >
          {objects.map((name, i) => (
            <span
              key={name}
              data-tile={i}
              className={cn(
                "aspect-square rounded-[3px] bg-foreground/[0.06] transition-[background-color,box-shadow] duration-500 motion-reduce:transition-none sm:rounded",
                active === i && "outline outline-2 outline-offset-1 outline-foreground"
              )}
              style={{ ...tile(i), transitionDelay: `${(i % COLS) * 14}ms` }}
            />
          ))}
        </div>

        <p className="mt-4 min-h-[3rem] text-sm leading-relaxed text-foreground-muted" aria-live="polite">
          {active === null ? (
            copy.hint
          ) : (
            <>
              <strong className="font-medium text-foreground">{objects[active][0].toUpperCase() + objects[active].slice(1)}</strong>: {describe(active)}
            </>
          )}
        </p>
      </div>

      <div className="order-3 lg:order-none">
        <div className="flex flex-wrap items-center gap-2 lg:mt-3" role="group" aria-label={copy.peopleLabel}>
          <button type="button" aria-pressed={person === null} onClick={() => act(() => setPerson(null))} className={chip(person === null)}>
            {copy.everyone}
          </button>
          {PEOPLE.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={person === p}
              aria-label={`Person ${p + 1}`}
              onClick={() => act(() => setPerson(p))}
              className={cn(chip(person === p), "min-w-9 px-2 tabular-nums")}
            >
              {p + 1}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-start sm:gap-5">
          <button
            type="button"
            role="switch"
            aria-checked={wrong}
            onClick={() => act(() => { setWrong((v) => !v); setStep((s) => s || 2); })}
            className="flex shrink-0 items-center gap-3 rounded-full text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-background"
          >
            <span className={cn("relative h-5 w-9 rounded-full transition-colors duration-200", wrong ? "bg-accent" : "bg-foreground/20")} aria-hidden="true">
              <span className={cn("absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform duration-200", wrong && "translate-x-4")} />
            </span>
            {copy.controlLabel}
          </button>
          <p className="text-sm leading-relaxed text-foreground-muted">{copy.controlText}</p>
        </div>
      </div>
    </div>
  );
}
