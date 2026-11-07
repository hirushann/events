import "server-only";
import ExcelJS from "exceljs";
import { parseCsv } from "@/lib/guests";

/** Rows of a .csv or .xlsx file (first sheet) as trimmed strings. Throws on files it can't read. */
export async function readSheet(file: File): Promise<string[][]> {
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") return parseCsv(await file.text());
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const sheet = wb.worksheets[0];
  if (!sheet) return [];
  const rows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    // row.values is 1-based with a hole at 0.
    for (let c = 1; c <= row.cellCount; c++) cells.push(row.getCell(c).text.trim());
    if (cells.some(Boolean)) rows.push(cells);
  });
  return rows;
}

/** A one-sheet .xlsx with a bold, frozen header row. */
export async function writeXlsx(sheetName: string, header: string[], rows: (string | number)[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet(sheetName.slice(0, 31), { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.addRow(header).font = { bold: true };
  sheet.addRows(rows);
  sheet.columns.forEach((col, i) => {
    const longest = Math.max(header[i].length, ...rows.map((r) => String(r[i] ?? "").split("\n")[0].length));
    col.width = Math.min(Math.max(longest + 2, 10), 60);
    col.alignment = { wrapText: true, vertical: "top" };
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
