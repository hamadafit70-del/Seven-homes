// Shared unit model, calculations and the message parser (client + server safe).

export type Unit = {
  id: string;
  added?: string;
  sales?: string;
  project?: string;
  phase?: string;
  unit?: string;
  area?: number;
  beds?: string;
  type?: string;
  delivery?: string;
  maint?: string;
  floor?: string;
  furnished?: string;
  total?: number;
  down?: number;
  over?: number;
  remaining?: number;
  inst?: number;
  freq?: string;
  firstDue?: string;
  status?: string;
  msg?: string;
};

export type UnitDraft = Omit<Unit, "id" | "added" | "status">;

export const SALES = ["Ola", "Alaa", "Haneen", "Ismail", "Ahmed", "Mahmoud", "Ziad", "Tarek", "Sara", "Omar", "Other"];
export const PROJECTS = ["Taj City", "Sarai", "Palm Hills"];
export const PHASES: Record<string, string[]> = {
  "Taj City": ["Zone T", "Taj Sultan", "Block 19", "Block 20", "Shalya", "Lake Park", "Origami Gardens", "Origami Golf", "Origami", "Clubside", "Kinda", "Etag", "Taj Ville"],
  Sarai: ["S1", "S2", "Elan", "Rai Valley", "Rai views", "Rai", "Club Views", "Elm Tree", "Esse", "Sheya", "Cavana lakes"],
};
export const TYPES = ["Apartment", "Studio", "Twin villa", "Standalone", "Z-villa", "Triplex", "Duplex", "S-villa", "Loft"];
export const FLOORS = ["Ground with garden", "Ground", "1st floor", "2nd floor", "3rd floor", "4th floor", "5th floor", "Roof"];
export const FURNISHED = ["Furnished", "Semi furnished", "Unfurnished", "Core & shell", "Finished", "Semi finished"];
export const FREQS = ["Monthly", "Quarterly", "Semi-annual", "Annual"];
export const PPY: Record<string, number> = { Monthly: 12, Quarterly: 4, "Semi-annual": 2, Annual: 1 };

export const num = (v: unknown): number => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.\-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
export const dash = (n: number) => (n ? fmt(n) : "—");
export const egp = (n: number) => `${fmt(n)} EGP`;

export function parseISO(s?: string): Date | null {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}
export const showDate = (d: Date | null) =>
  d ? `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}` : "";

export type Calc = {
  total: number; paid: number; totalOver: number; asking: number; left: number;
  months: number; annual: number; ppm: number; next: string; rem: number; inst: number; over: number;
};

export function calc(u: Partial<Unit>, today: Date = new Date()): Calc {
  const area = num(u.area), over = num(u.over), rem = num(u.remaining), inst = num(u.inst);
  const ppy = PPY[u.freq ?? ""] ?? 0;
  let total = num(u.total), paid: number;
  if (total > 0) paid = total - rem;
  else { paid = num(u.down) - over; total = paid + rem; }
  const totalOver = total + over, asking = paid + over;
  const left = inst > 0 && rem > 0 ? Math.ceil(rem / inst - 1e-9) : 0;
  const months = ppy ? (left * 12) / ppy : 0;
  let next = "";
  if (rem <= 0 && total > 0) next = "Paid off";
  else {
    let d = parseISO(u.firstDue);
    if (d && ppy) {
      const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      let g = 0;
      while (d < t && g++ < 600) d = new Date(d.getFullYear(), d.getMonth() + 12 / ppy, d.getDate());
      next = showDate(d);
    }
  }
  return { total, paid, totalOver, asking, left, months, annual: inst * ppy, ppm: area ? totalOver / area : 0, next, rem, inst, over };
}

const REQ: [keyof Unit, string][] = [
  ["project", "Project"], ["phase", "Phase"], ["unit", "Unit number"], ["area", "Area"],
  ["beds", "Bedrooms"], ["type", "Unit type"], ["furnished", "Furnished"],
];
export function missing(u: Partial<Unit>): string[] {
  const out = REQ.filter(([k]) => (k === "area" ? !num(u.area) : String(u[k] ?? "").trim() === "")).map((r) => r[1]);
  if (!num(u.total) && !num(u.down)) out.push("Price");
  return out;
}

/* ------------------------------------------------------------------ */
/* Message parser: reads a sales message (English / Egyptian Arabic)  */
/* ------------------------------------------------------------------ */

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function normalize(t: string) {
  return t
    .replace(/[٠-٩]/g, (c) => String(AR_DIGITS.indexOf(c)))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة(?=\s|$)/g, "ه");
}

export function parseAmount(s: string): number | null {
  const m = s.match(/(\d[\d,.]*)\s*(million|mn|m(?![²2a-z])|مليون|k(?![a-z])|الف|الاف|آلاف)?/i);
  if (!m) return null;
  const raw = m[1].replace(/[.,]$/, "");
  const unit = (m[2] ?? "").toLowerCase();
  const mult = /^(million|mn|m|مليون)$/.test(unit) ? 1e6 : unit ? 1e3 : 1;
  let n: number;
  if (raw.includes(",")) n = parseFloat(raw.replace(/,/g, ""));
  else if (mult === 1 && /^\d{1,3}(\.\d{3})+$/.test(raw)) n = parseFloat(raw.replace(/\./g, ""));
  else n = parseFloat(raw);
  return Number.isFinite(n) ? Math.round(n * mult) : null;
}

function parseDate(s: string): string | null {
  let m = s.match(/(\d{4})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

const L = {
  total: /(total\s*price|\btotal\b|اجمالي|الاجمالي|سعر العقد|contract)/i,
  down: /(down\s*payment|\bd\.?p\b|المقدم|مقدم|cash\s*now|asking|المطلوب|\bcash\b|كاش)/i,
  over: /(\bover\b|اوفر|الاوفر|overprice)/i,
  remaining: /(remaining|\brest\b|balance|الباقي|باقي|المتبقي|متبقي)/i,
  inst: /(installment|instalment|\binst\b|قسط|القسط|اقساط)/i,
  maint: /(maintenance|maint|صيانه|الصيانه|وديعه)/i,
  due: /(next\s*due|due\s*date|first\s*due|next\s*payment|next\s*installment|القسط\s*(الجاي|القادم)|ميعاد|تاريخ)/i,
};

const ORD: [RegExp, string][] = [
  [/(1|first|الاول)/, "1st floor"], [/(2|second|الثاني|التاني)/, "2nd floor"], [/(3|third|الثالث|التالت)/, "3rd floor"],
  [/(4|fourth|الرابع)/, "4th floor"], [/(5|fifth|الخامس)/, "5th floor"],
];

export function parseMessage(text: string): UnitDraft & { salesGuess?: string } {
  const t = normalize(text);
  const segs = t.split(/\r?\n|\||؛|;|•|\s[-–—]\s|،/).map((s) => s.trim()).filter(Boolean);
  const out: UnitDraft & { salesGuess?: string } = {};
  const isMoneyLine = (s: string) => [L.total, L.down, L.over, L.remaining, L.inst, L.maint].some((r) => r.test(s));

  const grab = (re: RegExp, skip: RegExp[] = []) => {
    for (const s of segs) {
      const m = s.match(re);
      if (!m || skip.some((r) => r.test(s))) continue;
      const after = s.slice((m.index ?? 0) + m[0].length);
      const v = parseAmount(after) ?? parseAmount(s.slice(0, m.index ?? 0));
      if (v != null) return v;
    }
    return null;
  };

  // Project
  if (/taj\s*city|تاج/i.test(t)) out.project = "Taj City";
  else if (/sarai|سراي/i.test(t)) out.project = "Sarai";
  else if (/palm\s*hills|بالم/i.test(t)) out.project = "Palm Hills";

  // Phase
  const list = out.project ? PHASES[out.project] ?? [] : [...PHASES["Taj City"], ...PHASES.Sarai];
  const ph = [...list].sort((a, b) => b.length - a.length).find((p) =>
    new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*")}([^a-z0-9]|$)`, "i").test(t));
  const AR: [RegExp, string][] = [
    [/اوريجامي\s*جاردنز/, "Origami Gardens"], [/اوريجامي\s*جولف/, "Origami Golf"], [/اوريجامي|اوريجامى/, "Origami"], [/شاليا/, "Shalya"],
    [/ليك\s*بارك/, "Lake Park"], [/زون\s*تي/, "Zone T"], [/بلوك\s*19/, "Block 19"], [/بلوك\s*20/, "Block 20"], [/تاج\s*سلطان/, "Taj Sultan"],
    [/تاج\s*فيل/, "Taj Ville"], [/كلوب\s*سايد/, "Clubside"], [/كندا/, "Kinda"], [/ايلان|إيلان/, "Elan"], [/شيا/, "Sheya"],
    [/راي\s*فيوز/, "Rai views"], [/راي\s*فالي/, "Rai Valley"], [/كلوب\s*فيوز/, "Club Views"], [/ايسي/, "Esse"], [/كافانا/, "Cavana lakes"],
  ];
  if (ph) out.phase = ph;
  else if (AR.some(([r]) => r.test(t))) out.phase = AR.find(([r]) => r.test(t))?.[1];
  else if (out.project) {
    const re = out.project === "Taj City" ? /(?:taj\s*city|تاج\s*سيتي|تاج)\s+([^\n,|]+)/i : out.project === "Sarai" ? /(?:sarai|سراي)\s+([^\n,|]+)/i : /(?:palm\s*hills|بالم\s*هيلز)\s+([^\n,|]+)/i;
    const m = t.match(re);
    if (m) {
      const w = m[1].trim().split(/\s+/).filter((x) => !/\d|studio|apartment|villa|شقه|استوديو|فيلا|unit|وحده/i.test(x)).slice(0, 2).join(" ");
      if (w) out.phase = w.replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }

  // Type
  const types: [RegExp, string][] = [
    [/z[\s-]?villa/i, "Z-villa"], [/s[\s-]?villa/i, "S-villa"], [/twin|توين/i, "Twin villa"], [/standalone|stand\s*alone|ستاند/i, "Standalone"],
    [/triplex|تريبلكس/i, "Triplex"], [/duplex|دوبلكس/i, "Duplex"], [/\bloft\b|لوفت/i, "Loft"], [/studio|استوديو|ستوديو/i, "Studio"],
    [/town\s*house|تاون/i, "Twin villa"], [/villa|فيلا/i, "Standalone"], [/apartment|\bapt\b|\bflat\b|شقه/i, "Apartment"],
  ];
  out.type = types.find(([r]) => r.test(t))?.[1];

  // Area
  for (const s of segs) {
    if (isMoneyLine(s)) continue;
    const m = s.match(/(\d+(?:\.\d+)?)\s*(m2|m²|sqm|sq\.?\s*m|meters?|metres?|متر|م2|م(?![\u0600-\u06FF])|m(?![a-z]))/i);
    if (m) { const v = parseFloat(m[1]); if (v >= 20 && v <= 3000) { out.area = v; break; } }
  }

  // Bedrooms
  const bm = t.match(/(\d)\s*(bedrooms?|beds?|br\b|rooms?|غرف|غرفه|اوض|اوضه)/i);
  if (bm) out.beds = bm[1];
  else if (/غرفتين|اوضتين/.test(t)) out.beds = "2";
  else if (out.type === "Studio") out.beds = "1";

  // Floor
  if (/ground\s*(floor)?\s*(with|w\/|\+|&)?\s*garden|\bgarden\b|جاردن|حديقه/i.test(t)) out.floor = "Ground with garden";
  else if (/\bground\b|ارضي/i.test(t)) out.floor = "Ground";
  else if (/\broof\b|روف/i.test(t)) out.floor = "Roof";
  else {
    const fm = t.match(/(\d)\s*(st|nd|rd|th)?\s*floor|floor\s*(\d)|(?:الدور|دور)\s*(\S+)/i);
    if (fm) { const v = fm[1] ?? fm[3] ?? fm[4] ?? ""; out.floor = ORD.find(([r]) => r.test(v))?.[1]; }
  }

  if (!out.type && out.floor && out.floor !== "Roof") out.type = "Apartment";

  // Finishing
  const fur: [RegExp, string][] = [
    [/semi[\s-]*furnished|نص\s*فرش/i, "Semi furnished"], [/unfurnished|بدون\s*فرش/i, "Unfurnished"], [/(?<!un)(?<!semi[\s-]*)furnished|مفروشه|مفروش/i, "Furnished"],
    [/semi[\s-]*finish|نص\s*تشطيب|نصف\s*تشطيب/i, "Semi finished"], [/core\s*(&|and)?\s*shell|محاره|طوب/i, "Core & shell"],
    [/fully\s*finished|\bfinished\b|متشطب|تشطيب\s*كامل|سوبر\s*لوكس/i, "Finished"],
  ];
  out.furnished = fur.find(([r]) => r.test(t))?.[1];

  // Delivery
  if (/ready\s*to\s*move|\bready\b|استلام\s*فوري|جاهز/i.test(t)) out.delivery = "Ready to move";
  else {
    const dm = t.match(/(delivery|استلام|تسليم)[^\d]{0,12}(\d{4}(?:[\/\-.]\d{1,2}(?:[\/\-.]\d{1,2})?)?|\d+\s*(years?|سنه|سنين|سنوات|months?|شهور|شهر))/i);
    if (dm) out.delivery = dm[2].trim();
    else if (/(استلام|تسليم|delivery)\s*(بعد\s*)?سنتين/i.test(t)) out.delivery = "2 years";
    else if (/(استلام|تسليم|delivery)\s*(بعد\s*)?سنه/i.test(t)) out.delivery = "1 year";
  }

  // Unit number
  const um = t.match(/(?:unit\s*(?:no\.?|number|#|code)?|رقم\s*الوحده|كود|code)\s*[:#\-]?\s*([a-z0-9][a-z0-9\-\/]*)/i);
  if (um && /\d/.test(um[1])) out.unit = um[1].toUpperCase();

  // Money
  const total = grab(L.total, [L.over]);
  const down = grab(L.down);
  const over = grab(L.over);
  const remaining = grab(L.remaining);
  const inst = grab(L.inst, [L.due]);
  if (total != null) out.total = total;
  if (down != null) out.down = down;
  out.over = over ?? 0;
  if (remaining != null) out.remaining = remaining;
  else if (/fully\s*paid|paid\s*off|خالص|مدفوع\s*بالكامل/i.test(t)) out.remaining = 0;
  if (inst != null) out.inst = inst;

  // Maintenance
  for (const s of segs) {
    if (!L.maint.test(s)) continue;
    if (/paid|مدفوع|خالص/i.test(s)) out.maint = "Paid";
    else { const v = parseAmount(s.slice((s.match(L.maint)?.index ?? 0))); if (v != null) out.maint = String(v); }
    break;
  }

  // Frequency
  if (/monthly|شهري/i.test(t)) out.freq = "Monthly";
  else if (/quarter|ربع\s*سنوي|كل\s*3\s*شهور|كل\s*تلت\s*شهور/i.test(t)) out.freq = "Quarterly";
  else if (/semi[\s-]*annual|half\s*year|نص\s*سنوي|نصف\s*سنوي|كل\s*6\s*شهور/i.test(t)) out.freq = "Semi-annual";
  else if (/annual|yearly|سنوي/i.test(t)) out.freq = "Annual";

  // First / next due date
  for (const s of segs) {
    if (L.due.test(s)) { const d = parseDate(s); if (d) { out.firstDue = d; break; } }
  }
  if (!out.firstDue && out.inst) { const d = parseDate(t); if (d) out.firstDue = d; }

  // Salesperson
  const sg = SALES.find((n) => n !== "Other" && new RegExp(`\\b${n}\\b`, "i").test(t));
  if (sg) out.salesGuess = sg;

  return out;
}
