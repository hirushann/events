"use client";

import { ClipboardPaste, Download, FileUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Select, useErrorText } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/form";
import { guessMapping, IMPORT_FIELDS, MAX_IMPORT_ROWS, parsePasted, toCsv, type ImportMapping } from "@/lib/guests";
import { cn } from "@/lib/utils";
import { PlanLink } from "../plan-link";
import { importHouseholds, readImportFile, type ImportReport } from "./actions";

const PREVIEW_ROWS = 50;

/** Upload → match columns → check (dry run) → import. Rows are parsed on the server; mapping happens here. */
export function ImportPanel({ eventId, onDone }: { eventId: string; onDone: () => void }) {
  const t = useTranslations("guests");
  const errorText = useErrorText();
  const [rows, setRows] = useState<string[][] | null>(null);
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [over, setOver] = useState(false);
  const [pasted, setPasted] = useState("");

  const headers = rows?.[0] ?? [];
  const body = rows?.slice(1) ?? [];

  const start = (table: string[][]) => {
    setRows(table);
    setMapping(guessMapping(table[0]));
    setReport(null);
  };
  const upload = (file: File | undefined) => {
    if (!file) return;
    const formData = new FormData();
    formData.set("file", file);
    startTransition(async () => {
      setError(undefined);
      const res = await readImportFile(eventId, formData);
      if (!res.ok) return setError(errorText(res.error));
      start(res.data.rows);
    });
  };
  /** Rows copied from Excel or Google Sheets (tab-separated), or a pasted CSV. Same limits as a file. */
  const takePasted = () => {
    const table = parsePasted(pasted).map((r) => r.map((c) => c.trim().slice(0, 500)).slice(0, 100));
    if (table.length < 2) return setError(errorText("fileEmpty"));
    if (table.length > MAX_IMPORT_ROWS + 1) return setError(errorText("tooManyRows"));
    setError(undefined);
    start(table);
  };

  const run = (commit: boolean) =>
    startTransition(async () => {
      setError(undefined);
      const res = await importHouseholds(eventId, { rows: body, mapping, commit });
      if (!res.ok) return setError(errorText(res.error));
      setReport(res.data);
    });

  const problems = (r: ImportReport["rows"][number]) =>
    r.errors.map((e) => `${e.field in FIELD_KEYS ? t(`fields.${e.field as Field}`) : e.field}: ${errorText(e.code)}`).join("; ");

  const downloadReport = () => {
    if (!report) return;
    const bad = report.rows.filter((r) => r.status !== "ok");
    const csv = toCsv([
      [t("import.line"), ...headers, t("import.problems")],
      ...bad.map((r) => [r.line, ...(body[r.line - 2] ?? []), problems(r)]),
    ]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "import-errors.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (report?.created) {
    return (
      <div className="grid gap-4">
        <p role="status" className="font-medium">{t("import.done", { count: report.created })}</p>
        {report.rows.some((r) => r.status !== "ok") && (
          <Button variant="outline" size="lg" className="justify-self-start" onClick={downloadReport}>
            <Download aria-hidden /> {t("import.report")}
          </Button>
        )}
        <Button size="lg" className="justify-self-start" onClick={onDone}>{t("import.close")}</Button>
      </div>
    );
  }

  if (!rows || !mapping) {
    return (
      <div className="grid gap-4">
        <p className="text-base text-muted-foreground">{t("import.intro")}</p>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            upload(e.dataTransfer.files[0]);
          }}
          className={cn(
            "grid cursor-pointer justify-items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted/40",
            over && "border-primary bg-primary/5",
            pending && "pointer-events-none opacity-60",
          )}
        >
          <span className="grid size-12 place-items-center rounded-full bg-paper ring-1 ring-brass/30">
            <FileUp className="size-5 text-brass" aria-hidden />
          </span>
          <span className="font-medium">{pending ? t("import.reading") : t("import.drop")}</span>
          <span className="text-sm text-muted-foreground">{t("import.fileHint")}</span>
          <input
            type="file"
            aria-label={t("import.file")}
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <a href="/guest-list-sample.csv" download className={cn(buttonVariants({ variant: "outline", size: "lg" }), "justify-self-start")}>
          <Download aria-hidden /> {t("import.sample")}
        </a>
        <div className="grid gap-2 border-t pt-4">
          <label htmlFor="import-paste" className="text-base font-medium">{t("import.paste")}</label>
          <Textarea id="import-paste" rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={t("import.pastePlaceholder")} className="font-mono text-sm" />
          <span className="text-sm text-muted-foreground">{t("import.pasteHint")}</span>
          <Button variant="outline" size="lg" className="justify-self-start" pending={pending} disabled={!pasted.trim()} onClick={takePasted}>
            <ClipboardPaste aria-hidden /> {t("import.usePasted")}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-base text-destructive">
            {error} {error === errorText("planLimit") && <PlanLink eventId={eventId} />}
          </p>
        )}
      </div>
    );
  }

  const status = new Map(report?.rows.map((r) => [r.line, r]));
  const count = (s: string) => report?.rows.filter((r) => r.status === s).length ?? 0;

  return (
    <div className="grid gap-5">
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-medium">{t("import.mapping")}</legend>
        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
          {IMPORT_FIELDS.map((f) => (
            <label key={f} className="grid grid-cols-[8rem_1fr] items-center gap-2 text-base">
              {t(`fields.${f}`)}
              <Select
                value={mapping[f]}
                onChange={(e) => {
                  setMapping({ ...mapping, [f]: Number(e.target.value) });
                  setReport(null);
                }}
              >
                <option value={-1}>{t("import.skip")}</option>
                {headers.map((h, i) => <option key={i} value={i}>{h || `#${i + 1}`}</option>)}
              </Select>
            </label>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t("import.mappingHint")}</p>
      </fieldset>

      {report && (
        <div role="status" className="flex flex-wrap gap-2 text-base">
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">{t("import.ready", { count: count("ok") })}</span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">{t("import.duplicates", { count: count("duplicate") })}</span>
          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-900 dark:bg-rose-900/40 dark:text-rose-100">{t("import.errors", { count: count("error") })}</span>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <caption className="sr-only">{t("import.preview")}</caption>
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2">{t("import.line")}</th>
              {IMPORT_FIELDS.filter((f) => mapping[f] >= 0).map((f) => <th key={f} className="p-2">{t(`fields.${f}`)}</th>)}
              {report && <th className="p-2">{t("import.problems")}</th>}
            </tr>
          </thead>
          <tbody>
            {body.slice(0, PREVIEW_ROWS).map((r, i) => {
              const s = status.get(i + 2);
              return (
                <tr key={i} className={cn("border-t", s?.status === "error" && "bg-rose-50 dark:bg-rose-950/30", s?.status === "duplicate" && "bg-amber-50 dark:bg-amber-950/30")}>
                  <td className="p-2 text-muted-foreground">{i + 2}</td>
                  {IMPORT_FIELDS.filter((f) => mapping[f] >= 0).map((f) => <td key={f} className="max-w-48 truncate p-2">{r[mapping[f]]}</td>)}
                  {report && <td className="p-2">{s && s.status !== "ok" ? problems(s) : "✓"}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {body.length > PREVIEW_ROWS && <p className="text-sm text-muted-foreground">{t("import.more", { count: body.length - PREVIEW_ROWS })}</p>}

      {error && (
          <p role="alert" className="text-base text-destructive">
            {error} {error === errorText("planLimit") && <PlanLink eventId={eventId} />}
          </p>
        )}
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" size="lg" onClick={() => setRows(null)}>{t("import.back")}</Button>
        {!report ? (
          <Button size="lg" pending={pending} onClick={() => run(false)}>{t("import.check")}</Button>
        ) : (
          <>
            {report.rows.some((r) => r.status !== "ok") && (
              <Button variant="outline" size="lg" onClick={downloadReport}>
                <Download aria-hidden /> {t("import.report")}
              </Button>
            )}
            <Button size="lg" pending={pending} disabled={!count("ok")} onClick={() => run(true)}>{t("import.run", { count: count("ok") })}</Button>
          </>
        )}
      </div>
    </div>
  );
}

type Field = (typeof IMPORT_FIELDS)[number];
const FIELD_KEYS = Object.fromEntries(IMPORT_FIELDS.map((f) => [f, true]));
