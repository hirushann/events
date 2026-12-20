"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Result } from "@/lib/result";
import { maxPeople, planRsvp, questionsFor, type Answer, type QuestionDef, type Reply } from "@/lib/rsvp-rules";

// Guest page island: plain elements and props-only labels (no icon or message bundles) to stay light on low-end phones.

type Person = { key: number; id?: string; name: string; addedByGuest: boolean; responses: Record<string, Reply>; answers: Record<string, Answer> };
type Fn = { id: string; name: string; when: string; google: string };
type Errors = Record<string, string>;
type Labels = {
  title: string; intro: string; everyone: string; nobodyComing: string; attending: string; declined: string; addGuest: string; guestName: string;
  remove: string; seatsLeft: string[]; submit: string; sending: string; thanks: string; summary: string; nobody: string;
  note: string; noteHint: string; yourNote: string;
  change: string; changeUntil: string; calendar: string; ics: string; google: string; yes: string; no: string;
  required: string; closed: string; errors: Errors;
};

// The same dress as the landing page's demo: ivory paper, a brass hairline, deep green buttons.
const card = "grid gap-4 rounded-2xl border border-brass/30 bg-white p-5 shadow-card";
const primary = "btn btn-primary btn-xl";
const secondary = "btn btn-secondary h-auto min-h-11 px-4 text-sm";
const field = "h-11 rounded-lg border border-ink/20 bg-white px-3 text-base font-normal";
const heading = (latin: boolean) => `text-center font-heading font-medium ${latin ? "text-4xl" : "text-2xl"}`;

// A few seconds of falling petals in the brand colours when someone is coming. CSS only; off for reduced motion.
const PETALS = ["#b69658", "#143d32", "#d9c08a", "#1f6b4f", "#e8d9b5"];
const CONFETTI_CSS = `
.rs-fall{position:absolute;top:-12px;width:9px;height:14px;border-radius:60% 40% 60% 40%;opacity:0;animation:rs-fall 2.6s ease-in forwards}
@keyframes rs-fall{0%{opacity:0;transform:translate3d(0,0,0) rotate(0)}12%{opacity:1}100%{opacity:0;transform:translate3d(var(--dx),230px,0) rotate(var(--rot))}}
@media (prefers-reduced-motion:reduce){.rs-fall{display:none}}`;
function Celebration() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <style>{CONFETTI_CSS}</style>
      {Array.from({ length: 22 }, (_, i) => (
        <span
          key={i}
          className="rs-fall"
          style={{ left: `${(i * 37 + 11) % 100}%`, background: PETALS[i % PETALS.length], animationDelay: `${(i % 7) * 0.13}s`, "--dx": `${((i * 53) % 60) - 30}px`, "--rot": `${180 + ((i * 71) % 360)}deg` } as React.CSSProperties}
        />
      ))}
    </span>
  );
}
const choice = (on: boolean, tone: "yes" | "no" = "yes") =>
  `min-h-11 flex-1 rounded-full border px-3 text-sm font-medium ${
    on ? (tone === "yes" ? "border-ceylon bg-ceylon text-white" : "border-[#8c2f39] bg-[#8c2f39] text-white") : "border-ink/20 bg-white"
  }`;
const errorText = (errors: Errors, key?: string) => (key ? (errors[key] ?? errors.generic) : undefined);

let nextKey = 0;

export function RsvpForm({
  action,
  people: initial,
  functions,
  questions,
  context,
  replied,
  note: initialNote,
  latin,
  closed,
  icsUrl,
  labels: l,
}: {
  action: (input: unknown) => Promise<Result>;
  people: Omit<Person, "key">[];
  functions: Fn[];
  questions: QuestionDef[];
  context: { seatCap: number; plusOne: boolean };
  replied: boolean;
  note: string;
  /** English page: the display serif suits Latin text only. */
  latin: boolean;
  closed: boolean;
  icsUrl: string;
  labels: Labels;
}) {
  const [people, setPeople] = useState<Person[]>(() => initial.map((p) => ({ ...p, key: nextKey++ })));
  const [note, setNote] = useState(initialNote);
  const [view, setView] = useState<"form" | "summary" | "thanks">(replied || closed ? "summary" : "form");
  const [error, setError] = useState<{ key: string; path?: string }>();
  const [pending, startTransition] = useTransition();
  const section = useRef<HTMLElement>(null);
  // After sending, the long form becomes a short summary: bring the thank-you into view and announce it.
  useEffect(() => {
    if (view !== "thanks") return;
    section.current?.scrollIntoView({ block: "start" });
    section.current?.querySelector<HTMLElement>("[role=status]")?.focus();
  }, [view]);
  const fnIds = functions.map((f) => f.id);
  const max = maxPeople(context);
  const left = Math.max(0, max - people.length);

  const update = (key: number, patch: (p: Person) => Partial<Person>) => setPeople((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch(p) } : p)));
  const all = (r: Reply) => setPeople((ps) => ps.map((p) => ({ ...p, responses: Object.fromEntries(fnIds.map((f) => [f, r])) })));
  const missing = error?.key === "answerAll";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { people: people.map(({ id, name, responses, answers }) => ({ id, name, responses, answers })), note: note.trim() };
    // Same rules as the server, for instant feedback; the server checks again.
    const check = planRsvp(input, { members: initial.map((p) => ({ id: p.id!, addedByGuest: p.addedByGuest })), ...context, functionIds: fnIds, questions });
    if (!check.ok) {
      setError({ key: check.error, path: check.path });
      // Point at the first unanswered person/function (outlined below) rather than only saying "everyone".
      requestAnimationFrame(() => {
        const first = document.querySelector<HTMLElement>("[data-missing]");
        first?.scrollIntoView({ block: "center" });
        first?.querySelector("button")?.focus({ preventScroll: true });
      });
      return;
    }
    setError(undefined);
    startTransition(async () => {
      // A dropped connection (common in WhatsApp's browser on mobile data) keeps the form and says so.
      const res = await action(input).catch(() => ({ ok: false as const, error: "network", fieldErrors: undefined }));
      if (!res.ok) return setError({ key: res.error, path: Object.keys(res.fieldErrors ?? {})[0] });
      setView("thanks");
    });
  };

  if (view !== "form") {
    const going = (fid: string) => people.filter((p) => p.responses[fid] === "ATTENDING");
    const anyGoing = fnIds.some((f) => going(f).length);
    return (
      <section ref={section} aria-labelledby="rsvp-title" id="rsvp" className="grid gap-4 scroll-mt-4">
        <h2 id="rsvp-title" className={heading(latin)}>{l.title}</h2>
        {view === "thanks" && (
          <p role="status" tabIndex={-1} className="relative rounded-2xl bg-success/10 p-4 text-center text-lg font-medium text-success outline-none">
            {anyGoing && <Celebration />}
            ✓ {l.thanks}
          </p>
        )}
        {closed && !replied && view !== "thanks" ? (
          <p className="text-center">{l.closed}</p>
        ) : (
          <div className={card}>
            <h3 className="font-semibold">{l.summary}</h3>
            <ul className="grid gap-3">
              {functions.map((f) => (
                <li key={f.id} className="grid gap-0.5">
                  <span className="font-medium">{f.name}</span>
                  <span className="text-sm text-stone">{f.when}</span>
                  {/* Each person with their answer, so a household sees exactly what was sent. */}
                  <ul className="mt-1 grid gap-1">
                    {people.filter((p) => p.responses[f.id]).map((p) => (
                      <li key={p.key} className="flex items-baseline justify-between gap-3">
                        <span>{p.name}</span>
                        <span className={`shrink-0 text-sm font-medium ${p.responses[f.id] === "ATTENDING" ? "text-success" : "text-stone"}`}>
                          {p.responses[f.id] === "ATTENDING" ? `✓ ${l.attending}` : l.declined}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {going(f.id).length > 0 && (
                    <a href={f.google} target="_blank" rel="noopener noreferrer" className={`${secondary} mt-1 inline-flex items-center justify-self-start`}>{l.google}</a>
                  )}
                </li>
              ))}
            </ul>
            {anyGoing && (
              <a href={icsUrl} className={`${secondary} inline-flex items-center justify-self-start`} download>{l.ics}</a>
            )}
            {note.trim() && (
              <p className="grid gap-1 border-t border-brass/20 pt-3">
                <span className="text-sm text-stone">{l.yourNote}</span>
                <span className={`whitespace-pre-line ${latin ? "font-heading text-xl italic" : ""}`}>{note.trim()}</span>
              </p>
            )}
          </div>
        )}
        {!closed && (
          <div className="grid justify-items-center gap-1">
            <button type="button" className={secondary} onClick={() => setView("form")}>{l.change}</button>
            {l.changeUntil && <p className="text-sm text-stone">{l.changeUntil}</p>}
          </div>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby="rsvp-title" id="rsvp" className="grid gap-4 scroll-mt-4">
      <h2 id="rsvp-title" className={heading(latin)}>{l.title}</h2>
      <p className="text-center">{l.intro}</p>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {/* Shortcuts for a family; one person just answers for themselves. */}
        {people.length > 1 && (
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className={secondary} onClick={() => all("ATTENDING")}>{l.everyone}</button>
            <button type="button" className={secondary} onClick={() => all("DECLINED")}>{l.nobodyComing}</button>
          </div>
        )}

        {people.map((p, i) => {
          const fieldErr = (qid: string) => (error?.path === `people.${i}.${qid}` ? errorText(l.errors, error.key) : undefined);
          const extra = !p.id || p.addedByGuest;
          return (
            <fieldset key={p.key} className={card}>
              {/* First child, so it names the fieldset; floated so it lays out like any grid item. */}
              <legend className={extra ? "sr-only" : "float-left w-full text-lg font-semibold"}>{p.name || l.guestName}</legend>
              {extra && (
                <div className="flex items-end gap-2">
                  <label className="grid flex-1 gap-1 text-sm font-medium">
                    {l.guestName}
                    <input
                      value={p.name}
                      onChange={(e) => update(p.key, () => ({ name: e.target.value }))}
                      maxLength={120}
                      autoComplete="off"
                      aria-invalid={error?.path === `people.${i}.name` || undefined}
                      className={field}
                    />
                  </label>
                  <button type="button" className={secondary} onClick={() => setPeople((ps) => ps.filter((x) => x.key !== p.key))}>{l.remove}</button>
                </div>
              )}

              {functions.map((f) => (
                <div
                  key={f.id}
                  role="group"
                  aria-label={`${p.name || l.guestName} – ${f.name}`}
                  data-missing={(missing && !p.responses[f.id]) || undefined}
                  className={`grid gap-1.5 rounded-xl ${missing && !p.responses[f.id] ? "-mx-2 p-2 ring-2 ring-[#8c2f39]/70" : ""}`}
                >
                  {/* The function's name and time, so nobody answers without knowing which day it is. */}
                  <span className="font-medium">
                    {f.name} <span className="font-normal text-stone">· {f.when}</span>
                  </span>
                  <div className="flex gap-2">
                    {(["ATTENDING", "DECLINED"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={p.responses[f.id] === r}
                        className={choice(p.responses[f.id] === r, r === "ATTENDING" ? "yes" : "no")}
                        onClick={() => update(p.key, (x) => ({ responses: { ...x.responses, [f.id]: r } }))}
                      >
                        {r === "ATTENDING" ? l.attending : l.declined}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {questionsFor(questions, p.responses).map((q) => (
                <QuestionField
                  key={q.id}
                  q={q}
                  label={q.functionId ? `${q.label} (${functions.find((f) => f.id === q.functionId)?.name})` : q.label}
                  value={p.answers[q.id]}
                  onChange={(v) => update(p.key, (x) => ({ answers: { ...x.answers, [q.id]: v } }))}
                  error={fieldErr(q.id)}
                  name={`${p.key}-${q.id}`}
                  labels={l}
                />
              ))}
            </fieldset>
          );
        })}

        {left > 0 && (
          <div className="grid justify-items-center gap-1">
            <button
              type="button"
              className={secondary}
              onClick={() => setPeople((ps) => [...ps, { key: nextKey++, name: "", addedByGuest: true, responses: {}, answers: {} }])}
            >
              + {l.addGuest}
            </button>
            <p className="text-sm text-stone">{l.seatsLeft[left]}</p>
          </div>
        )}

        <label className={`${card} gap-2`}>
          <span className={latin ? "font-heading text-2xl font-medium" : "text-lg font-semibold"}>{l.note}</span>
          <span className="text-sm text-stone">{l.noteHint}</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={600}
            rows={3}
            className={`rounded-lg border border-ink/20 bg-alabaster px-3 py-2 ${latin ? "font-heading text-xl italic" : "text-base"}`}
          />
        </label>

        {error && (
          <p role="alert" className="text-center text-sm font-medium text-[#8c2f39]">{errorText(l.errors, error.key)}</p>
        )}
        <button type="submit" disabled={pending} className={primary}>{pending ? l.sending : l.submit}</button>
      </form>
    </section>
  );
}

function QuestionField({
  q,
  label,
  value,
  onChange,
  error,
  name,
  labels: l,
}: {
  q: QuestionDef;
  label: string;
  value: Answer | undefined;
  onChange: (v: Answer) => void;
  error?: string;
  name: string;
  labels: Labels;
}) {
  const title = (
    <>
      {label}
      {q.required && <span aria-hidden> *</span>}
      {q.required && <span className="sr-only"> ({l.required})</span>}
    </>
  );
  // Not role="alert": the form's summary message already announces it.
  const err = error && <span className="text-sm text-[#8c2f39]">{error}</span>;

  if (q.type === "TEXT") {
    return (
      <label className="grid gap-1 text-sm font-medium">
        <span>{title}</span>
        <input
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          maxLength={500}
          aria-invalid={!!error || undefined}
          className={field}
        />
        {err}
      </label>
    );
  }
  const options: [string, Answer][] =
    q.type === "YES_NO" ? [[l.yes, true], [l.no, false]] : q.options.map((o) => [o, o]);
  const multi = q.type === "MULTI_CHOICE";
  const selected = (v: Answer) => (multi ? Array.isArray(value) && value.includes(v as string) : value === v);
  return (
    <fieldset className="grid gap-1.5" aria-invalid={!!error || undefined}>
      <legend className="mb-1 text-sm font-medium">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([text, v]) => (
          <label key={text} className={`${choice(selected(v))} inline-flex flex-none cursor-pointer items-center has-focus-visible:outline-2`}>
            <input
              type={multi ? "checkbox" : "radio"}
              name={name}
              className="sr-only"
              checked={selected(v)}
              onChange={(e) => {
                if (!multi) return onChange(v);
                const cur = Array.isArray(value) ? value : [];
                onChange(e.target.checked ? [...cur, v as string] : cur.filter((x) => x !== v));
              }}
            />
            {text}
          </label>
        ))}
      </div>
      {err}
    </fieldset>
  );
}

/** Open link: name + phone, then continue on that household's personal link (same page, envelope stays open). */
export function OpenRsvpForm({
  action,
  labels: l,
}: {
  action: (input: unknown) => Promise<Result<{ token: string }>>;
  labels: { title: string; intro: string; name: string; phone: string; submit: string; errors: Errors };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <section aria-labelledby="rsvp-title" id="rsvp" className="grid gap-4 scroll-mt-4">
      <h2 id="rsvp-title" className="text-center font-heading text-4xl font-medium">{l.title}</h2>
      <p className="text-center">{l.intro}</p>
      <form
        className={card}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(async () => {
            const res = await action({ name: fd.get("name"), phone: fd.get("phone") }).catch(() => ({ ok: false as const, error: "network", fieldErrors: undefined }));
            if (!res.ok) return setError(errorText(l.errors, Object.values(res.fieldErrors ?? {})[0] ?? res.error));
            router.replace(`${pathname}?t=${res.data.token}#rsvp`, { scroll: false });
          });
        }}
      >
        <label className="grid gap-1 text-sm font-medium">
          {l.name}
          <input name="name" required maxLength={120} autoComplete="name" className={field} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          {l.phone}
          <input name="phone" type="tel" inputMode="tel" required maxLength={20} autoComplete="tel" className={field} />
        </label>
        {error && <p role="alert" className="text-sm font-medium text-[#8c2f39]">{error}</p>}
        <button type="submit" disabled={pending} className={primary}>{l.submit}</button>
      </form>
    </section>
  );
}
