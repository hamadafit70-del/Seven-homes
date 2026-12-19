import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <nav className="nav">
        <div className="wrap">
          <Link to="/" className="logo">
            SEVEN<span>·</span>HOMES
          </Link>
          <Link to="/" className="tab" activeOptions={{ exact: true }}>
            Homes
          </Link>
          <Link to="/team" className="tab">
            Team inventory
          </Link>
          <Link to="/add" className="tab">
            Add unit
          </Link>
        </div>
      </nav>
      <main>{children}</main>
      <footer className="foot band" style={{ paddingBlock: 24 }}>
        <div className="wrap">
          <div>
            <b style={{ color: "#fff", font: "800 18px Outfit, sans-serif" }}>SEVEN HOMES</b>
            <div>Resale units in Taj City and Sarai.</div>
          </div>
          <div>Prices in Egyptian pounds. Availability changes daily.</div>
        </div>
      </footer>
    </>
  );
}

export function SheetHead({ cols }: { cols: string[] }) {
  const letters = cols.map((_, i) => {
    let s = "";
    let k = i;
    do {
      s = String.fromCharCode(65 + (k % 26)) + s;
      k = Math.floor(k / 26) - 1;
    } while (k >= 0);
    return s;
  });
  return (
    <thead>
      <tr className="letters">
        <th className="rn" />
        {letters.map((l) => (
          <th key={l}>{l}</th>
        ))}
      </tr>
      <tr>
        <th className="rn">#</th>
        {cols.map((c) => (
          <th key={c}>{c}</th>
        ))}
      </tr>
    </thead>
  );
}
