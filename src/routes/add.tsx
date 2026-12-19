import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";

import { SheetHead } from "../components/Shell";
import { listUnits, saveUnit } from "../lib/api/units.functions";
import {
  FLOORS, FREQS, FURNISHED, PHASES, PROJECTS, SALES, TYPES, calc, fmt, missing, num, parseMessage, type Unit, type UnitDraft,
} from "../lib/units";

export const Route = createFileRoute("/add")({
  validateSearch: z.object({ id: z.string().optional() }),
  head: () => ({
    meta: [{ title: "Add unit · SEVEN HOMES" }, { name: "robots", content: "noindex" }],
  }),
  loader: () => listUnits(),
  component: AddUnit,
});

type Field = { k: keyof UnitDraft; label: string; req?: boolean; kind?: "num" | "date"; list?: string[] };
const FIELDS: Field[] = [
  { k: "project", label: "Project", req: true, list: PROJECTS },
  { k: "phase", label: "Phase", req: true },
  { k: "unit", label: "Unit number", req: true },
  { k: "area", label: "Area (m²)", req: true, kind: "num" },
  { k: "beds", label: "Bedrooms", req: true },
  { k: "type", label: "Unit type", req: true, list: TYPES },
  { k: "delivery", label: "Delivery" },
  { k: "maint", label: "Maintenance" },
  { k: "floor", label: "Floor", list: FLOORS },
  { k: "furnished", label: "Furnished", req: true, list: FURNISHED },
  { k: "total", label: "Total price", kind: "num" },
  { k: "down", label: "Down payment", kind: "num" },
  { k: "over", label: "Over price", kind: "num" },
  { k: "remaining", label: "Remaining", kind: "num" },
  { k: "inst", label: "Installment", kind: "num" },
  { k: "freq", label: "Frequency", list: FREQS },
  { k: "firstDue", label: "First due date", kind: "date" },
];
const CALC: [string, (c: ReturnType<typeof calc>) => string | number][] = [
  ["Paid", (c) => fmt(c.paid)],
  ["Asking (cash now)", (c) => fmt(c.asking)],
  ["Total + Over", (c) => fmt(c.totalOver)],
  ["Inst. left", (c) => c.left],
  ["Months", (c) => c.months],
  ["Price / m²", (c) => fmt(c.ppm)],
  ["Next due", (c) => c.next || "—"],
];

type Row = Record<string, string>;
const toRow = (u: Partial<Unit>): Row => {
  const r: Row = {};
  for (const f of FIELDS) {
    const v = u[f.k];
    r[f.k] = v == null || (f.kind === "num" && v === 0 && f.k !== "over" && f.k !== "remaining") ? "" : String(v);
  }
  return r;
};
const fromRow = (r: Row): UnitDraft => {
  const o: Record<string, string | number | undefined> = {};
  for (const f of FIELDS) {
    const v = (r[f.k] ?? "").trim();
    o[f.k] = f.kind === "num" ? (v === "" ? undefined : num(v)) : v || undefined;
  }
  return o as UnitDraft;
};

function AddUnit() {
  const units = Route.useLoaderData();
  const { id } = Route.useSearch();
  const router = useRouter();
  const navigate = useNavigate();
  const editing = useMemo(() => (id ? units.find((u) => u.id === id) : undefined), [id, units]);

  const [text, setText] = useState("");
  const [sales, setSales] = useState("");
  const [row, setRow] = useState<Row>(() => toRow({}));
  const [readMsg, setReadMsg] = useState("");
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) {
      setRow(toRow(editing));
      setSales(String(editing.sales ?? "").startsWith("Other") ? "Other" : editing.sales ?? "");
      setText("");
      setMsg("");
    }
  }, [editing]);

  const draft = fromRow(row);
  const c = calc(draft);
  const isMissing = (f: Field) => {
    if (f.k === "total" || f.k === "down") return !num(draft.total) && !num(draft.down);
    return !!f.req && (row[f.k] ?? "").trim() === "";
  };
  const empties = FIELDS.filter(isMissing).length;

  function split() {
    if (!text.trim()) {
      setReadMsg("Paste the message first.");
      return;
    }
    const p = parseMessage(text);
    setRow(toRow(p));
    if (p.salesGuess && !sales) setSales(p.salesGuess);
    const draftNow = fromRow(toRow(p));
    const n = FIELDS.filter((f) =>
      f.k === "total" || f.k === "down" ? !num(draftNow.total) && !num(draftNow.down) : !!f.req && draftNow[f.k] == null,
    ).length;
    setReadMsg((n ? `Done. ${n} cell${n > 1 ? "s are" : " is"} empty. You can save now or fill ${n > 1 ? "them" : "it"} first.` : "Done.") + " Check the numbers before saving.");
  }

  function clear() {
    setText("");
    setSales("");
    setRow(toRow({}));
    setReadMsg("");
    if (id) void navigate({ to: "/add", search: {} });
  }

  async function save() {
    const d = fromRow(row);
    if (!d.project && !d.unit && !d.area && !d.total && !d.down && !text.trim()) {
      setMsg("The row is empty. Paste a message or type something first.");
      return;
    }
    setSaving(true);
    setMsg("Saving…");
    try {
      const salesValue = sales === "Other" && editing?.sales?.startsWith("Other") ? editing.sales : sales || editing?.sales;
      const res = await saveUnit({ data: { id: editing?.id, unit: { ...d, sales: salesValue, msg: text.trim() || undefined } } });
      const gaps = missing(d).length;
      const priced = calc(d).asking > 0;
      await router.invalidate();
      setText("");
      setSales("");
      setRow(toRow({}));
      setReadMsg("");
      setMsg(
        `Saved ${res.id}.` +
          (gaps ? ` ${gaps} empty cell${gaps > 1 ? "s" : ""}: it's marked Incomplete in Team inventory, finish it any time with Edit.` : "") +
          (priced ? " It shows on Homes." : " It stays off Homes until it has a price."),
      );
      if (editing) void navigate({ to: "/add", search: {} });
    } catch (e) {
      setMsg(`Could not save: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  }

  const phaseList = PHASES[row.project ?? ""] ?? [];

  return (
    <div className="band page">
      <div className="wrap">
        <h2>{editing ? `Edit unit ${editing.id}` : "Add unit"}</h2>
        <p className="meta">
          {editing
            ? "Change any cell, then save."
            : "Paste the message you sent the buyer. It's split into the sheet's columns, you check the row, then save."}
        </p>

        {!editing && (
          <>
            <div className="step">
              <span>1</span>
              <h3>Paste the message</h3>
            </div>
            <div className="paste">
              <textarea
                id="msg"
                dir="auto"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={"e.g.\nSarai S2 unit AB2811\nApartment 164m, 3 bedrooms, 1st floor\nCore & shell, ready to move\nDp 2,100,000\nRemaining 450,000\nQuarterly installment 37,500\nNext due date 2027/1/1"}
              />
              <div style={{ display: "grid", gap: 10 }}>
                <label className="f">
                  Sales
                  <select id="sales" value={sales} onChange={(e) => setSales(e.target.value)}>
                    <option value="">Choose</option>
                    {SALES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <button className="btn" type="button" onClick={split}>
                  Split into sheet
                </button>
                <p className="meta" style={{ margin: 0 }}>
                  {readMsg}
                </p>
              </div>
            </div>
          </>
        )}

        {editing && (
          <label className="f" style={{ maxWidth: 260, marginTop: 12 }}>
            Sales
            <select value={sales} onChange={(e) => setSales(e.target.value)}>
              <option value="">Choose</option>
              {SALES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}

        <div className="step">
          <span>{editing ? "✎" : "2"}</span>
          <h3>Check the row</h3>
        </div>
        <p className="meta" style={{ margin: "0 0 8px" }}>
          Highlighted cells are empty. You can still save, and finish them later with Edit. Shaded cells are calculated.
        </p>
        <div className="sheetbox" style={{ maxHeight: "none" }}>
          <table className="sheet ed">
            <SheetHead cols={[...FIELDS.map((f) => f.label + (f.req ? " *" : "")), ...CALC.map((x) => x[0])]} />
            <tbody>
              <tr>
                <td className="rn">1</td>
                {FIELDS.map((f) => {
                  const list = f.k === "phase" ? phaseList : f.list;
                  return (
                    <td key={f.k} className={isMissing(f) ? "miss" : ""}>
                      <input
                        id={`e-${f.k}`}
                        aria-label={f.label}
                        type={f.kind === "date" ? "date" : "text"}
                        inputMode={f.kind === "num" ? "decimal" : undefined}
                        list={list && list.length ? `dl-${f.k}` : undefined}
                        autoComplete="off"
                        value={row[f.k] ?? ""}
                        onChange={(e) => setRow((r) => ({ ...r, [f.k]: e.target.value }))}
                      />
                      {list && list.length > 0 && (
                        <datalist id={`dl-${f.k}`}>
                          {list.map((o) => (
                            <option key={o} value={o} />
                          ))}
                        </datalist>
                      )}
                    </td>
                  );
                })}
                {CALC.map(([h, fn]) => (
                  <td key={h} className="calc n">
                    {draft.area || draft.total || draft.down ? fn(c) : ""}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14, alignItems: "center" }}>
          <button className="btn" type="button" disabled={saving} onClick={() => void save()}>
            {editing ? "Save changes" : "Save to sheet"}
          </button>
          <button className="btn ghost" type="button" onClick={clear}>
            {editing ? "Cancel" : "Clear"}
          </button>
          {empties > 0 && <span className="meta">{empties} empty cell{empties > 1 ? "s" : ""}</span>}
        </div>
        <div className="msg" aria-live="polite">
          {msg}
        </div>
      </div>
    </div>
  );
}
