import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useMemo, useRef, useState } from "react";

import { SheetHead } from "../components/Shell";
import { listUnits } from "../lib/api/units.functions";
import { PROJECTS, TYPES, calc, dash, egp, fmt, num, parseISO, type Calc, type Unit } from "../lib/units";

export const Route = createFileRoute("/")({
  loader: () => listUnits(),
  component: Homes,
});

type Col = [string, (u: Unit, c: Calc) => string | number, string?];
const COLS: Col[] = [
  ["Ref", (u) => u.id, "k"],
  ["Project", (u) => u.project ?? "—"],
  ["Phase", (u) => u.phase ?? "—"],
  ["Type", (u) => u.type ?? "—"],
  ["Beds", (u) => u.beds ?? "—", "n"],
  ["Area m²", (u) => dash(num(u.area)), "n"],
  ["Floor", (u) => u.floor || "—"],
  ["Finishing", (u) => u.furnished || "—"],
  ["Delivery", (u) => u.delivery || "—"],
  ["Cash now", (_, c) => fmt(c.asking), "n cash"],
  ["Remaining", (_, c) => (c.rem > 0 ? fmt(c.rem) : "Paid off"), "n"],
  ["Installment", (_, c) => (c.inst ? fmt(c.inst) : "—"), "n"],
  ["Every", (u) => u.freq || "—"],
  ["Months left", (_, c) => c.months || "—", "n"],
  ["Total price", (_, c) => dash(c.totalOver), "n"],
  ["Price / m²", (_, c) => dash(c.ppm), "n"],
  ["Next payment", (_, c) => c.next || "—"],
];

function Homes() {
  const units = Route.useLoaderData();
  const [project, setProject] = useState("");
  const [type, setType] = useState("");
  const [beds, setBeds] = useState("");
  const [cash, setCash] = useState("");
  const [sort, setSort] = useState("new");
  const [open, setOpen] = useState<Unit | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);

  const avail = useMemo(() => units.filter((u) => u.status !== "Sold" && calc(u).asking > 0), [units]);
  const list = useMemo(() => {
    const max = num(cash);
    const rows = avail.filter(
      (u) =>
        (!project || u.project === project) &&
        (!type || u.type === type) &&
        (!beds || (beds === "5" ? num(u.beds) >= 5 : String(u.beds) === beds)) &&
        (!max || calc(u).asking <= max),
    );
    const key: Record<string, (u: Unit) => number> = {
      new: (u) => -(parseISO(u.added)?.getTime() ?? 0),
      cash: (u) => calc(u).asking,
      ppm: (u) => calc(u).ppm,
      area: (u) => -num(u.area),
    };
    return rows.sort((a, b) => key[sort](a) - key[sort](b));
  }, [avail, project, type, beds, cash, sort]);

  const cashes = avail.map((u) => calc(u).asking).filter((x) => x > 0);
  const show = (u: Unit) => {
    setOpen(u);
    dlg.current?.showModal();
  };
  const c = open ? calc(open) : null;
  const pct = c && c.totalOver ? Math.round((c.asking / c.totalOver) * 100) : 0;

  return (
    <>
      <div className="top band">
        <div className="wrap">
          <div>
            <h1>Resale homes in Taj City &amp; Sarai</h1>
            <p>
              Every available unit in one sheet: what you pay the owner now, what's left with the developer, and when the next
              installment is due. Tap a row for the full plan.
            </p>
          </div>
          <div className="stats">
            <div>
              <strong>{avail.length}</strong>available units
            </div>
            <div>
              <strong>{cashes.length ? (Math.min(...cashes) / 1e6).toFixed(2) + "M" : "–"}</strong>cash now, from
            </div>
            <div>
              <strong>{avail.filter((u) => num(u.remaining) <= 0).length}</strong>fully paid
            </div>
          </div>
        </div>
      </div>

      <div className="band">
        <div className="wrap">
          <div className="bar0">
            <label className="f">
              Project
              <select value={project} onChange={(e) => setProject(e.target.value)}>
                <option value="">All projects</option>
                {PROJECTS.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="f">
              Type
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All types</option>
                {TYPES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="f">
              Bedrooms
              <select value={beds} onChange={(e) => setBeds(e.target.value)}>
                <option value="">Any</option>
                <option>1</option>
                <option>2</option>
                <option>3</option>
                <option>4</option>
                <option value="5">5+</option>
              </select>
            </label>
            <label className="f">
              Max cash now (EGP)
              <input inputMode="numeric" placeholder="e.g. 4,000,000" value={cash} onChange={(e) => setCash(e.target.value)} />
            </label>
            <label className="f">
              Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="new">Newest</option>
                <option value="cash">Lowest cash now</option>
                <option value="ppm">Lowest price / m²</option>
                <option value="area">Largest area</option>
              </select>
            </label>
          </div>
          <p className="meta" style={{ margin: "0 0 8px" }}>
            {list.length} of {avail.length} available units · tap a row for the payment plan
          </p>
          <div className="sheetbox">
            <table className="sheet">
              <SheetHead cols={COLS.map((x) => x[0])} />
              <tbody>
                {list.length === 0 ? (
                  <tr>
                    <td colSpan={COLS.length + 1} style={{ padding: 24, color: "var(--mut)" }}>
                      {avail.length ? "No units match these filters." : "No units listed yet."}
                    </td>
                  </tr>
                ) : (
                  list.map((u, i) => {
                    const cc = calc(u);
                    return (
                      <tr key={u.id} className="click" tabIndex={0} onClick={() => show(u)} onKeyDown={(e) => e.key === "Enter" && show(u)}>
                        <td className="rn">{i + 1}</td>
                        {COLS.map(([h, f, cl]) => (
                          <td key={h} className={cl}>
                            {f(u, cc)}
                          </td>
                        ))}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <dialog ref={dlg} onClick={(e) => e.target === dlg.current && dlg.current?.close()}>
        {open && c && (
          <>
            <div className="dh">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "start" }}>
                <h3>
                  {open.beds ? `${open.beds}-bed ` : ""}
                  {open.type ?? "Unit"}
                  {num(open.area) ? ` · ${fmt(num(open.area))} m²` : ""}
                </h3>
                <button className="mini" style={{ background: "transparent", color: "#fff", borderColor: "#ffffff55" }} onClick={() => dlg.current?.close()}>
                  Close
                </button>
              </div>
              <div style={{ color: "#a9c4c1", marginTop: 6 }}>
                {open.project} · {open.phase} · Ref {open.id}
              </div>
            </div>
            <div className="db">
              <div className="specs">
                {[
                  ["Delivery", open.delivery || "—"],
                  ["Floor", open.floor || "—"],
                  ["Finishing", open.furnished || "—"],
                  ["Maintenance", open.maint ? (num(open.maint) ? egp(num(open.maint)) : open.maint) : "—"],
                  ["Price / m²", c.ppm ? egp(c.ppm) : "—"],
                  ["Bedrooms", open.beds || "—"],
                ].map(([k, v]) => (
                  <div key={k}>
                    {k}
                    <b>{v}</b>
                  </div>
                ))}
              </div>
              <div>
                <div className="meta">You pay {pct}% now, the rest over the developer's plan</div>
                <div className="pbar">
                  <i style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="plan">
                {[
                  ["Cash now (to the owner)", egp(c.asking)],
                  ["Remaining with developer", egp(c.rem)],
                  ["Installment", c.inst ? `${egp(c.inst)} ${open.freq ?? ""}` : "—"],
                  ["Installments left", c.left || "—"],
                  ["Months remaining", c.months || "—"],
                  ["Next payment", c.next || "—"],
                  ["Total price", egp(c.totalOver)],
                ].map(([k, v]) => (
                  <Fragment key={String(k)}>
                    <span>{k}</span>
                    <span>{v}</span>
                  </Fragment>
                ))}
              </div>
              <div className="meta" style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
                Interested? Contact the sales team and quote reference <b style={{ color: "var(--ink)" }}>{open.id}</b>.
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
