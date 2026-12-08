import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { ReportData } from "@/lib/services/report";

// The built-in PDF fonts have no ₹ glyph, so amounts are written as "Rs." with Indian grouping.
const num = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rs = (paise: number) => `Rs. ${num.format(paise / 100)}`;
const d = (date: Date) =>
  new Date(date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const s = StyleSheet.create({
  page: { padding: 28, fontSize: 9, fontFamily: "Helvetica", color: "#1f2937" },
  h1: { fontSize: 16, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  sub: { color: "#6b7280", marginBottom: 12 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 6 },
  cards: { flexDirection: "row", gap: 8, marginBottom: 4 },
  card: { flex: 1, padding: 8, borderRadius: 4, backgroundColor: "#fef3c7" },
  cardLabel: { color: "#92400e", fontSize: 8 },
  cardValue: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 2 },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#e5e7eb", paddingVertical: 3 },
  th: { flexDirection: "row", backgroundColor: "#d97706", color: "#fff", paddingVertical: 4, fontFamily: "Helvetica-Bold" },
  total: { flexDirection: "row", paddingVertical: 5, fontFamily: "Helvetica-Bold", borderTopWidth: 1, borderTopColor: "#1f2937" },
  right: { textAlign: "right" },
  footer: { position: "absolute", bottom: 14, left: 28, right: 28, fontSize: 7, color: "#9ca3af", flexDirection: "row", justifyContent: "space-between" },
});

const cols = [
  { key: "date", label: "Date", w: "11%" },
  { key: "title", label: "Title", w: "25%" },
  { key: "category", label: "Category", w: "16%" },
  { key: "vendor", label: "Vendor", w: "14%" },
  { key: "paidBy", label: "Paid by", w: "11%" },
  { key: "status", label: "Status", w: "9%" },
  { key: "amount", label: "Amount", w: "14%" },
] as const;

function Report({ r }: { r: ReportData }) {
  return (
    <Document title={`${r.projectName} expense report`} author="House Expense Tracker">
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>{r.projectName} — Expense report</Text>
        <Text style={s.sub}>
          {r.filterLabel} · Generated {r.generatedAt.toLocaleString("en-IN")}
        </Text>

        <View style={s.cards}>
          <View style={s.card}>
            <Text style={s.cardLabel}>Total</Text>
            <Text style={s.cardValue}>{rs(r.total)}</Text>
          </View>
          <View style={s.card}>
            <Text style={s.cardLabel}>Paid</Text>
            <Text style={s.cardValue}>{rs(r.paid)}</Text>
          </View>
          <View style={s.card}>
            <Text style={s.cardLabel}>Pending</Text>
            <Text style={s.cardValue}>{rs(r.total - r.paid)}</Text>
          </View>
          <View style={s.card}>
            <Text style={s.cardLabel}>Expenses</Text>
            <Text style={s.cardValue}>{r.rows.length}</Text>
          </View>
        </View>

        <Text style={s.h2}>Category summary</Text>
        <View style={s.th}>
          <Text style={{ width: "60%", paddingLeft: 4 }}>Category</Text>
          <Text style={{ width: "15%", ...s.right }}>Count</Text>
          <Text style={{ width: "25%", ...s.right, paddingRight: 4 }}>Amount</Text>
        </View>
        {r.categoryTotals.map((c) => (
          <View style={s.tr} key={c.name} wrap={false}>
            <Text style={{ width: "60%", paddingLeft: 4 }}>{c.name}</Text>
            <Text style={{ width: "15%", ...s.right }}>{c.count}</Text>
            <Text style={{ width: "25%", ...s.right, paddingRight: 4 }}>{rs(c.amount)}</Text>
          </View>
        ))}
        <View style={s.total}>
          <Text style={{ width: "60%", paddingLeft: 4 }}>Grand total</Text>
          <Text style={{ width: "15%", ...s.right }}>{r.rows.length}</Text>
          <Text style={{ width: "25%", ...s.right, paddingRight: 4 }}>{rs(r.total)}</Text>
        </View>

        <Text style={s.h2} break={r.categoryTotals.length > 12}>
          All expenses
        </Text>
        <View style={s.th} fixed>
          {cols.map((c) => (
            <Text key={c.key} style={{ width: c.w, paddingHorizontal: 3, ...(c.key === "amount" ? s.right : {}) }}>
              {c.label}
            </Text>
          ))}
        </View>
        {r.rows.map((row, i) => (
          <View style={s.tr} key={i} wrap={false}>
            <Text style={{ width: cols[0].w, paddingHorizontal: 3 }}>{d(row.date)}</Text>
            <Text style={{ width: cols[1].w, paddingHorizontal: 3 }}>{row.title}</Text>
            <Text style={{ width: cols[2].w, paddingHorizontal: 3 }}>{row.category}</Text>
            <Text style={{ width: cols[3].w, paddingHorizontal: 3 }}>{row.vendor}</Text>
            <Text style={{ width: cols[4].w, paddingHorizontal: 3 }}>{row.paidBy}</Text>
            <Text style={{ width: cols[5].w, paddingHorizontal: 3 }}>{row.status}</Text>
            <Text style={{ width: cols[6].w, paddingHorizontal: 3, ...s.right }}>{rs(row.amount)}</Text>
          </View>
        ))}
        <View style={s.total}>
          <Text style={{ width: "86%", paddingLeft: 3 }}>Total</Text>
          <Text style={{ width: "14%", ...s.right, paddingHorizontal: 3 }}>{rs(r.total)}</Text>
        </View>

        {r.income && <IncomeSection r={r} />}

        <View style={s.footer} fixed>
          <Text>{r.projectName}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

function IncomeSection({ r }: { r: ReportData }) {
  const inc = r.income!;
  const cell = (w: string, right = false) => ({ width: w, paddingHorizontal: 3, ...(right ? s.right : {}) });
  return (
    <View break>
      <Text style={s.h1}>Money received</Text>
      <View style={s.cards}>
        <View style={s.card}>
          <Text style={s.cardLabel}>Received</Text>
          <Text style={s.cardValue}>{rs(inc.received)}</Text>
        </View>
        <View style={s.card}>
          <Text style={s.cardLabel}>Pending / not cleared</Text>
          <Text style={s.cardValue}>{rs(inc.pending)}</Text>
        </View>
        <View style={s.card}>
          <Text style={s.cardLabel}>Received − paid on expenses</Text>
          <Text style={s.cardValue}>{rs(inc.received - r.paid)}</Text>
        </View>
      </View>

      <Text style={s.h2}>By person / source</Text>
      <View style={s.th}>
        <Text style={cell("40%")}>From</Text>
        <Text style={cell("24%")}>Type</Text>
        <Text style={cell("18%", true)}>Received</Text>
        <Text style={cell("18%", true)}>Pending</Text>
      </View>
      {inc.bySource.map((b) => (
        <View style={s.tr} key={b.name} wrap={false}>
          <Text style={cell("40%")}>{b.name}</Text>
          <Text style={cell("24%")}>{b.type}</Text>
          <Text style={cell("18%", true)}>{rs(b.received)}</Text>
          <Text style={cell("18%", true)}>{b.pending ? rs(b.pending) : "—"}</Text>
        </View>
      ))}

      <Text style={s.h2}>All entries</Text>
      <View style={s.th} fixed>
        <Text style={cell("12%")}>Date</Text>
        <Text style={cell("26%")}>Title</Text>
        <Text style={cell("20%")}>From</Text>
        <Text style={cell("14%")}>Mode</Text>
        <Text style={cell("12%")}>Status</Text>
        <Text style={cell("16%", true)}>Amount</Text>
      </View>
      {inc.rows.map((x, i) => (
        <View style={s.tr} key={i} wrap={false}>
          <Text style={cell("12%")}>{d(x.date)}</Text>
          <Text style={cell("26%")}>{x.title}</Text>
          <Text style={cell("20%")}>{x.source}</Text>
          <Text style={cell("14%")}>{x.mode}{x.chequeNumber ? ` #${x.chequeNumber}` : ""}</Text>
          <Text style={cell("12%")}>{x.status.startsWith("Pending") ? "Pending" : "Received"}</Text>
          <Text style={cell("16%", true)}>{rs(x.amount)}</Text>
        </View>
      ))}
      <View style={s.total}>
        <Text style={{ width: "84%", paddingLeft: 3 }}>Total received</Text>
        <Text style={cell("16%", true)}>{rs(inc.received)}</Text>
      </View>
    </View>
  );
}

export async function reportToPdf(r: ReportData): Promise<Buffer> {
  return renderToBuffer(<Report r={r} />);
}
