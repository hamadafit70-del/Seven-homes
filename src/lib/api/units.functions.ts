import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { bindings } from "../bindings.server";
import type { Unit } from "../units";

function database() {
  const { DB } = bindings();
  if (!DB) throw new Error("The database is not available.");
  return DB;
}

function cairoToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
}

const Id = z.string().regex(/^[A-Z]-\d{4}$/);
const S = z.string().max(300).optional();
const N = z.number().finite().min(0).max(1e11).optional();
const UnitInput = z.object({
  sales: S, project: S, phase: S, unit: S, area: N, beds: S, type: S, delivery: S, maint: S,
  floor: S, furnished: S, total: N, down: N, over: N, remaining: N, inst: N, freq: S, firstDue: S,
  msg: z.string().max(5000).optional(),
});

export const listUnits = createServerFn({ method: "GET" }).handler(async () => {
  const { results } = await database().prepare("SELECT id, data FROM units").all<{ id: string; data: string }>();
  return (results ?? []).map((r) => ({ ...(JSON.parse(r.data) as Unit), id: r.id }));
});

export const saveUnit = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: Id.optional(), unit: UnitInput }))
  .handler(async ({ data }) => {
    const db = database();
    if (data.id) {
      const row = await db.prepare("SELECT data FROM units WHERE id = ?").bind(data.id).first<{ data: string }>();
      if (!row) throw new Error("Unit not found.");
      const old = JSON.parse(row.data) as Unit;
      const doc: Unit = { ...data.unit, id: data.id, added: old.added ?? cairoToday(), status: old.status ?? "Available", msg: old.msg ?? data.unit.msg };
      await db.prepare("UPDATE units SET data = ? WHERE id = ?").bind(JSON.stringify(doc), data.id).run();
      return { id: data.id };
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      const { results } = await db.prepare("SELECT id FROM units WHERE id LIKE 'U-%'").all<{ id: string }>();
      const max = Math.max(0, ...(results ?? []).map((r) => parseInt(r.id.slice(2), 10) || 0));
      const id = `U-${String(max + 1 + attempt).padStart(4, "0")}`;
      const doc: Unit = { ...data.unit, id, added: cairoToday(), status: "Available" };
      try {
        await db.prepare("INSERT INTO units (id, data) VALUES (?, ?)").bind(id, JSON.stringify(doc)).run();
        return { id };
      } catch {
        // id taken by a save at the same moment: try the next number
      }
    }
    throw new Error("Could not create the unit. Try again.");
  });

export const setUnitStatus = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: Id, status: z.enum(["Available", "Sold"]) }))
  .handler(async ({ data }) => {
    const db = database();
    const row = await db.prepare("SELECT data FROM units WHERE id = ?").bind(data.id).first<{ data: string }>();
    if (!row) throw new Error("Unit not found.");
    const doc = { ...(JSON.parse(row.data) as Unit), status: data.status };
    await db.prepare("UPDATE units SET data = ? WHERE id = ?").bind(JSON.stringify(doc), data.id).run();
    return { ok: true };
  });

export const deleteUnit = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: Id }))
  .handler(async ({ data }) => {
    await database().prepare("DELETE FROM units WHERE id = ?").bind(data.id).run();
    return { ok: true };
  });
