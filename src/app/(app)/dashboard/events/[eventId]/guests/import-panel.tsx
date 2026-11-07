"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Select, useErrorText } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { guessMapping, IMPORT_FIELDS, toCsv, type ImportMapping } from "@/lib/guests";
import { cn } from "@/lib/utils";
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

  const headers = rows?.[0] ?? [];
  const body = rows?.slice(1) ?? [];

  const upload = (formData: FormData) =>
    startTransition(async () => {
      setError(undefined);
      const res = await readImportFile(eventId, formData);
      if (!res.ok) return setError(errorText(res.error));
      setRows(res.data.rows);
      setMapping(guessMapping(res.data.rows[0]));
      setReport(null);
    });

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
      <form action={upload} className="grid gap-4">
        <p className="text-sm text-muted-foreground">{t("import.intro")}</p>
        <a href="/guest-list-sample.csv" download className={cn(buttonVariants({ variant: "outline", size: "lg" }), "justify-self-start")}>
          <Download aria-hidden /> {t("import.sample")}
        </a>
        <label className="grid gap-1.5 text-sm font-medium">
          {t("import.file")}
          <input name="file" type="file" required accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="text-sm" />
          <span className="text-xs font-normal text-muted-foreground">{t("import.fileHint")}</span>
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" className="justify-self-start" disabled={pending}>{t("import.next")}</Button>
      </form>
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
            <label key={f} className="grid grid-cols-[8rem_1fr] items-center gap-2 text-sm">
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
        <p className="text-xs text-muted-foreground">{t("import.mappingHint")}</p>
      </fieldset>

      {report && (
        <div role="status" className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">{t("import.ready", { count: count("ok") })}</span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">{t("import.duplicates", { count: count("duplicate") })}</span>
          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-900 dark:bg-rose-900/40 dark:text-rose-100">{t("import.errors", { count: count("error") })}</span>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-xs">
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
      {body.length > PREVIEW_ROWS && <p className="text-xs text-muted-foreground">{t("import.more", { count: body.length - PREVIEW_ROWS })}</p>}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" size="lg" onClick={() => setRows(null)}>{t("import.back")}</Button>
        {!report ? (
          <Button size="lg" disabled={pending} onClick={() => run(false)}>{t("import.check")}</Button>
        ) : (
          <>
            {report.rows.some((r) => r.status !== "ok") && (
              <Button variant="outline" size="lg" onClick={downloadReport}>
                <Download aria-hidden /> {t("import.report")}
              </Button>
            )}
            <Button size="lg" disabled={pending || !count("ok")} onClick={() => run(true)}>{t("import.run", { count: count("ok") })}</Button>
          </>
        )}
      </div>
    </div>
  );
}

type Field = (typeof IMPORT_FIELDS)[number];
const FIELD_KEYS = Object.fromEntries(IMPORT_FIELDS.map((f) => [f, true]));
