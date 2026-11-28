import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import path from "node:path";
export const documentRoot = path.resolve("storage/documents");
export type Snapshot = {
  business: string;
  code: string;
  date: string;
  title: string;
  client: string;
  order: string;
  lines: { name: string; quantity: number; unit: string; subtotal: string }[];
  summary: { label: string; value: string }[];
  note: string;
};
const styles = StyleSheet.create({
  page: {
    padding: 45,
    paddingBottom: 65,
    fontSize: 10,
    color: "#182332",
    fontFamily: "Helvetica",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    borderBottom: 1,
    borderColor: "#cbd5e1",
    paddingBottom: 16,
  },
  logo: { width: 36, height: 36, marginRight: 10 },
  brand: { fontSize: 17, fontFamily: "Helvetica-Bold" },
  muted: { color: "#526176", fontSize: 9 },
  title: {
    fontSize: 26,
    fontFamily: "Helvetica-Bold",
    marginTop: 28,
    color: "#193557",
  },
  client: { marginVertical: 20, padding: 13, backgroundColor: "#eff3f8" },
  row: {
    flexDirection: "row",
    padding: 8,
    borderBottom: 1,
    borderColor: "#e1e6ed",
  },
  name: { width: "44%" },
  qty: { width: "10%", textAlign: "right" },
  amount: { width: "23%", textAlign: "right" },
  summary: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
    padding: 8,
    backgroundColor: "#eef3fc",
  },
  footer: {
    position: "absolute",
    bottom: 25,
    left: 45,
    right: 45,
    fontSize: 9,
    color: "#526176",
    borderTop: 1,
    paddingTop: 8,
    borderColor: "#cbd5e1",
  },
});
export async function makePdf(s: Snapshot) {
  return renderToBuffer(
    <Document title={s.title + " " + s.code}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Image src={path.resolve("public/allkuba.png")} style={styles.logo} />
          <View>
            <Text style={styles.brand}>{s.business}</Text>
            <Text style={styles.muted}>Carpintería de aluminio y cristal</Text>
          </View>
        </View>
        <Text style={styles.title}>{s.title}</Text>
        <Text>
          {s.code} / {s.date}
        </Text>
        <View style={styles.client}>
          <Text style={styles.muted}>CLIENTE</Text>
          <Text>{s.client}</Text>
          {s.order && <Text>{s.order}</Text>}
        </View>
        {!!s.lines.length && (
          <View style={styles.row}>
            <Text style={styles.name}>Descripción</Text>
            <Text style={styles.qty}>Cant.</Text>
            <Text style={styles.amount}>Precio</Text>
            <Text style={styles.amount}>Importe</Text>
          </View>
        )}
        {s.lines.map((i, n) => (
          <View key={n} wrap={false} style={styles.row}>
            <Text style={styles.name}>{i.name}</Text>
            <Text style={styles.qty}>{i.quantity}</Text>
            <Text style={styles.amount}>{i.unit}</Text>
            <Text style={styles.amount}>{i.subtotal}</Text>
          </View>
        ))}
        {s.summary.map((r) => (
          <View key={r.label} wrap={false} style={styles.summary}>
            <Text>{r.label}</Text>
            <Text>{r.value}</Text>
          </View>
        ))}
        <Text style={{ marginTop: 18 }}>{s.note}</Text>
        <Text
          fixed
          style={styles.footer}
          render={({ pageNumber, totalPages }) =>
            "Documento no fiscal   ·   allkubaruiz.com                                     " +
            pageNumber +
            " / " +
            totalPages
          }
        />
      </Page>
    </Document>,
  );
}
