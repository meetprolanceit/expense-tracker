import ExcelJS from "exceljs";
import type { ReportData } from "@/lib/services/report";

// Indian digit grouping (12,50,000.00) in Excel's number format language.
const INR_FORMAT = '[>=10000000]"₹"##\\,##\\,##\\,##0.00;[>=100000]"₹"##\\,##\\,##0.00;"₹"##,##0.00';

export async function reportToXlsx(r: ReportData): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "House Expense Tracker";
  wb.created = r.generatedAt;

  const ws = wb.addWorksheet("Expenses", { views: [{ state: "frozen", ySplit: 4 }] });
  ws.mergeCells("A1:L1");
  ws.getCell("A1").value = `${r.projectName} — Expense report`;
  ws.getCell("A1").font = { bold: true, size: 14 };
  ws.getCell("A2").value = `${r.filterLabel} · Generated ${r.generatedAt.toLocaleString("en-IN")}`;
  ws.getCell("A2").font = { italic: true, color: { argb: "FF666666" } };

  const header = ["Date", "Title", "Category", "Phase", "Vendor", "Paid by", "Mode", "Status", "Qty", "Amount", "Paid", "Notes"];
  const widths = [12, 30, 22, 14, 22, 16, 13, 14, 12, 16, 16, 30];
  const headerRow = ws.getRow(4);
  header.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD97706" } };
    ws.getColumn(i + 1).width = widths[i];
  });

  r.rows.forEach((row, idx) => {
    const x = ws.getRow(5 + idx);
    x.values = [
      row.date,
      row.title,
      row.category,
      row.phase,
      row.vendor,
      row.paidBy,
      row.paymentMode,
      row.status,
      row.quantity,
      row.amount / 100,
      row.paidAmount / 100,
      row.notes,
    ];
    x.getCell(1).numFmt = "dd-mmm-yyyy";
    x.getCell(10).numFmt = INR_FORMAT;
    x.getCell(11).numFmt = INR_FORMAT;
  });

  const totalRow = ws.getRow(5 + r.rows.length + 1);
  totalRow.getCell(9).value = "Total";
  totalRow.getCell(10).value = r.total / 100;
  totalRow.getCell(11).value = r.paid / 100;
  totalRow.font = { bold: true };
  totalRow.getCell(10).numFmt = INR_FORMAT;
  totalRow.getCell(11).numFmt = INR_FORMAT;
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + Math.max(r.rows.length, 1), column: 12 } };

  const sum = wb.addWorksheet("Summary");
  sum.columns = [
    { header: "Category", key: "name", width: 30 },
    { header: "Expenses", key: "count", width: 12 },
    { header: "Amount", key: "amount", width: 18 },
  ];
  sum.getRow(1).font = { bold: true };
  for (const c of r.categoryTotals) {
    const row = sum.addRow({ name: c.name, count: c.count, amount: c.amount / 100 });
    row.getCell(3).numFmt = INR_FORMAT;
  }
  const grand = sum.addRow({ name: "Grand total", count: r.rows.length, amount: r.total / 100 });
  grand.font = { bold: true };
  grand.getCell(3).numFmt = INR_FORMAT;
  sum.addRow({});
  const pendingRow = sum.addRow({ name: "Pending to pay", amount: (r.total - r.paid) / 100 });
  pendingRow.getCell(3).numFmt = INR_FORMAT;

  return Buffer.from(await wb.xlsx.writeBuffer());
}
