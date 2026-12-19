import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { SheetHead } from "../components/Shell";
import { deleteUnit, listUnits, setUnitStatus } from "../lib/api/units.functions";
import { FURNISHED, PPY, PROJECTS, SALES, calc, fmt, missing, num, parseISO, showDate, type Calc, type Unit } from "../lib/units";

export const Route = createFileRoute("/team")({
  head: () => ({
    meta: [{ title: "Team inventory · SEVEN HOMES" }, { name: "robots", content: "noindex" }],
  }),
  loader: () => listUnits(),
  component: Team,
});

type Col = [string, (u: Unit, c: Calc) => string | number, string?];
const COLS: Col[] = [
  ["Unit ID", (u) => u.id, "k"],
  ["Date added", (u) => showDate(parseISO(u.added))],
  ["Sales", (u) => u.sales ?? ""],
  ["Project", (u) => u.project ?? ""],
  ["Phase", (u) => u.phase ?? ""],
  ["Unit number", (u) => u.unit ?? ""],
  ["Area (m²)", (u) => (num(u.area) ? fmt(num(u.area)) : ""), "n"],
  ["Bedrooms", (u) => u.beds ?? "", "n"],
  ["Unit type", (u) => u.type ?? ""],
  ["Delivery", (u) => u.delivery ?? ""],
  ["Maintenance", (u) => (num(u.maint) ? fmt(num(u.maint)) : u.maint ?? ""), "n"],
  ["Floor", (u) => u.floor ?? ""],
  ["Furnished", (u) => u.furnished ?? ""],
  ["Total price", (_, c) => fmt(c.total), "n"],
  ["Over price", (_, c) => fmt(c.over), "n"],
  ["Total + Over", (_, c) => fmt(c.totalOver), "n"],
  ["Remaining", (_, c) => fmt(c.rem), "n"],
  ["Installment", (_, c) => fmt(c.inst), "n"],
  ["Frequency", (u) => u.freq ?? ""],
  ["First due date", (u) => showDate(parseISO(u.firstDue))],
  ["Payments / year", (u) => PPY[u.freq ?? ""] ?? "", "n"],
  ["Installments left", (_, c) => c.left, "n"],
  ["Months remaining", (_, c) => c.months, "n"],
  ["Annual cost", (_, c) => fmt(c.annual), "n"],
  ["Paid", (_, c) => fmt(c.paid), "n"],
  ["Asking price", (_, c) => fmt(c.asking), "n cash"],
  ["Price / m²", (_, c) => fmt(c.ppm), "n"],
  ["Next payment due", (_, c) => c.next],
];

function Team() {
  const units = Route.useLoaderData();
  const router = useRouter();
  const navigate = useNavigate();
  const [f, setF] = useState<Record<string, string>>({ status: "Available" });
  const [busy, setBusy] = useState("");
  const [sure, setSure] = useState("");
  const [err, setErr] = useState("");
  const set = (k: string) => (e: { target: { value: string } }) => setF((o) => ({ ...o, [k]: e.target.value }));

  const phases = useMemo(
    () => [...new Set(units.filter((u) => !f.project || u.project === f.project).map((u) => u.phase).filter((x): x is string => !!x))].sort(),
    [units, f.project],
  );

  const list = useMemo(() => {
    const g = (k: string) => (f[k] ?? "").trim();
    return units
      .filter((u) => {
        const c = calc(u);
        return (
          (!g("project") || u.project === g("project")) &&
          (!g("phase") || u.phase === g("phase")) &&
          (!g("type") || (u.type ?? "").toLowerCase().includes(g("type").toLowerCase())) &&
          (!g("beds") || String(u.beds) === g("beds")) &&
          (!num(g("amin")) || num(u.area) >= num(g("amin"))) &&
          (!num(g("amax")) || num(u.area) <= num(g("amax"))) &&
          (!num(g("ask")) || c.asking <= num(g("ask"))) &&
          (!num(g("tot")) || c.totalOver <= num(g("tot"))) &&
          (!g("del") || (u.delivery ?? "").toLowerCase().includes(g("del").toLowerCase())) &&
          (!g("fur") || u.furnished === g("fur")) &&
          (!g("sales") || String(u.sales ?? "").startsWith(g("sales"))) &&
          (!g("status") || (u.status ?? "Available") === g("status"))
        );
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  }, [units, f]);

  async function act(fn: () => Promise<unknown>, id: string) {
    setBusy(id);
    setErr("");
    try {
      await fn();
      await router.invalidate();
    } catch (e) {
      setErr(`Could not save: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy("");
    }
  }

  const txt = (k: string, label: string, ph?: string) => (
    <label className="f">
      {label}
      <input inputMode={/amin|amax|ask|tot/.test(k) ? "numeric" : undefined} placeholder={ph} value={f[k] ?? ""} onChange={set(k)} />
    </label>
  );
  const sel = (k: string, label: string, opts: string[], any = "Any") => (
    <label className="f">
      {label}
      <select value={f[k] ?? ""} onChange={set(k)}>
        <option value="">{any}</option>
        {opts.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="band page">
      <div className="wrap">
        <div className="th">
          <h2>Team inventory</h2>
          <Link className="btn" to="/add">
            + Add unit
          </Link>
        </div>
        <div className="tf">
          {sel("project", "Project", PROJECTS)}
          {sel("phase", "Phase", phases)}
          {txt("type", "Unit type (contains)")}
          {sel("beds", "Bedrooms", ["1", "2", "3", "4", "5", "6"])}
          {txt("amin", "Min area m²")}
          {txt("amax", "Max area m²")}
          {txt("ask", "Max asking (cash now)")}
          {txt("tot", "Max total (Total + Over)")}
          {txt("del", "Delivery (contains)", "Ready, 2027…")}
          {sel("fur", "Finishing", FURNISHED)}
          {sel("sales", "Sales", SALES, "Anyone")}
          <label className="f">
            Status
            <select value={f.status ?? ""} onChange={set("status")}>
              <option>Available</option>
              <option>Sold</option>
              <option value="">All</option>
            </select>
          </label>
        </div>
        <div className="tsum">
          <div>
            <b>{list.length}</b>rows shown
          </div>
          <div>
            <b>{fmt(list.reduce((s, u) => s + calc(u).asking, 0))}</b>total asking (EGP)
          </div>
          <div>
            <b>{units.filter((u) => u.status === "Sold").length}</b>sold, hidden from Homes
          </div>
          <div>
            <b>{units.filter((u) => missing(u).length).length}</b>incomplete
          </div>
        </div>
        {err && (
          <p className="msg" style={{ color: "var(--acc)" }}>
            {err}
          </p>
        )}
        <div className="sheetbox">
          <table className="sheet">
            <SheetHead cols={[...COLS.map((c) => c[0]), "Status", "Actions"]} />
            <tbody>
              {list.length === 0 ? (
                <tr>
                  <td colSpan={COLS.length + 3} style={{ padding: 24, color: "var(--mut)" }}>
                    {units.length ? "No matches" : "No units yet. Use Add unit to create the first one."}
                  </td>
                </tr>
              ) : (
                list.map((u, i) => {
                  const c = calc(u);
                  const sold = u.status === "Sold";
                  const gaps = missing(u);
                  return (
                    <tr key={u.id} className={sold ? "sold" : ""}>
                      <td className="rn">{i + 1}</td>
                      {COLS.map(([h, fn, cl]) => (
                        <td key={h} className={cl}>
                          {fn(u, c)}
                        </td>
                      ))}
                      <td className={sold ? "st s" : "st"}>
                        {sold ? "Sold" : "Available"}
                        {gaps.length > 0 && (
                          <>
                            <br />
                            <span className="inc">Incomplete · {gaps.join(", ")}</span>
                          </>
                        )}
                      </td>
                      <td>
                        <button className="mini" onClick={() => void navigate({ to: "/add", search: { id: u.id } })}>
                          Edit
                        </button>
                        <button
                          className="mini"
                          disabled={busy === u.id}
                          onClick={() => void act(() => setUnitStatus({ data: { id: u.id, status: sold ? "Available" : "Sold" } }), u.id)}
                        >
                          {sold ? "Mark available" : "Mark sold"}
                        </button>
                        <button
                          className="mini warn"
                          disabled={busy === u.id}
                          onClick={() => {
                            if (sure !== u.id) {
                              setSure(u.id);
                              setTimeout(() => setSure((s) => (s === u.id ? "" : s)), 4000);
                              return;
                            }
                            void act(() => deleteUnit({ data: { id: u.id } }), u.id);
                          }}
                        >
                          {sure === u.id ? "Sure? Delete" : "Delete"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
