/* ---------- capital gains: a book of up to 20 long-term and 20 short-term sales, quarterly dues, and a sale planner ---------- */
const CG_ROWS = 20, CG_KINDS = [["ltE", "Long-term equity"], ["ltO", "Long-term other"], ["stE", "Short-term equity"], ["stO", "Short-term other"]];
const cgBlank = () => Array.from({ length: CG_ROWS }, () => ({ v: null, neg: false, t: "e", d: "" }));
const CAL = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12" rx="2"/><path d="M3 8.5h14M7 3v3M13 3v3"/></svg>';
/* "1.5L", "2 cr", "50k", "(40,000)" and "-40000" all work */
function cgParse(s) {
  s = String(s || "").trim().toLowerCase().replace(/[₹,\s]/g, "").replace(/−/g, "-"); if (!s) return null; let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s[0] === "-") { neg = !neg; s = s.slice(1); } else if (s[0] === "+") s = s.slice(1);
  const m = s.match(/^(\d*\.?\d+)(cr|crore|crores|l|lakh|lakhs|lac|k)?$/); if (!m) return NaN;
  const v = Math.round(parseFloat(m[1]) * ({ cr: 1e7, crore: 1e7, crores: 1e7, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, k: 1e3 }[m[2]] || 1)); return neg ? -v : v;
}
function cgWho() { let m = member(S.ui.gainsWho) || member(S.ui.taxWho); if (!m) m = S.members[0]; S.ui.gainsWho = m.id; return m; }
/* the book for a person; first visit seeds it from the gains already on the Tax page */
function cgBook(p) {
  if (!S.gains || typeof S.gains !== "object") S.gains = {};
  let b = S.gains[p.id];
  if (!b || !Array.isArray(b.L) || !Array.isArray(b.S)) {
    b = S.gains[p.id] = { L: cgBlank(), S: cgBlank(), und: "spread", plan: { v: "", k: "ltE" } };
    const seed = (side, i, v, t) => { v = N(v); if (v) Object.assign(b[side][i], { v: Math.abs(v), neg: v < 0, t }); };
    seed("L", 0, p.t.lt112A, "e"); seed("L", 1, p.t.ltOther, "o"); seed("S", 0, p.t.st111A, "e"); seed("S", 1, p.t.stSlab, "o");
  }
  ["L", "S"].forEach(k => { while (b[k].length < CG_ROWS) b[k].push({ v: null, neg: false, t: "e", d: "" }); });
  if (!b.plan) b.plan = { v: "", k: "ltE" };
  return b;
}
const cgKey = (side, r) => (side === "L" ? "lt" : "st") + (r.t === "o" ? "O" : "E");
const cgVal = r => r.v == null || r.v === "" ? 0 : (r.neg ? -N(r.v) : N(r.v));
function cgEntries(b) { const out = []; ["L", "S"].forEach(side => b[side].forEach(r => { const v = cgVal(r); if (v) out.push({ v, k: cgKey(side, r), d: r.d || "" }); })); return out; }
function cgBase(p) {
  const b = FE.bestRegime(p, S.year), r = b.r, n = k => Math.max(0, N(p.t[k]));
  return { b, base: { normal: Math.max(0, r.normal - r.stSlab), div: r.c.div, vda: r.c.vda, agri: r.c.agri, credits: n("tds") + n("tcs") },
    o: { regime: b.pick, age: p.age, huf: p.kind === "huf" } };
}
const cgIn = v => v == null || v === "" ? "" : fmt(N(v));
const cgRate = (base, fin) => `<span class="tag">${pct(base, Math.round(base * 1000) % 10 ? 1 : 0)}</span><i>→</i><span class="tag acc">${pct(fin, 2)}</span>`;
const CG_DUE = ["15 Jun", "15 Sep", "15 Dec", "15 Mar"];

VIEWS.gains = {
  render() {
    const Y = FE.YEARS[S.year], p = cgWho(), b = cgBook(p);
    const rows = side => b[side].map((r, i) => `<div class="cg-row"><button type="button" class="cg-sg" id="cg-${side}${i}s" aria-label="Gain or loss, row ${i + 1}">+</button><input class="cg-amt" id="cg-${side}${i}" inputmode="decimal" autocomplete="off" placeholder="${i + 1}. Amount" aria-label="${side === "L" ? "Long" : "Short"}-term amount ${i + 1}"><button type="button" class="cg-ty" id="cg-${side}${i}t">Equity</button><button type="button" class="cg-dt" id="cg-${side}${i}d" aria-label="Sale date, optional">${CAL}</button><div class="cg-rt" id="cg-${side}${i}x"></div><div class="cg-dw" id="cg-${side}${i}w" hidden><label>Sale date <input type="date" id="cg-${side}${i}dd" min="${Y.start}-04-01" max="${Y.start + 1}-03-31"></label><button type="button" class="btn sm" id="cg-${side}${i}dc">No date</button></div></div>`).join("");
    const led = (side, title, sub, rates) => `<section class="card cg-led"><h3><span>${title}</span><span id="cg-${side}sum"></span></h3><p class="small">${sub}</p><div class="cg-rates">${rates}</div><div class="cg-lt"><div><span>Net gain</span><b id="cg-${side}net"></b></div><div><span>Tax</span><b id="cg-${side}tax"></b></div><div><span>Effective</span><b id="cg-${side}eff"></b></div></div><div id="cg-${side}rows">${rows(side)}</div></section>`;
    return `<div class="ph"><div><h2>Capital gains</h2><p>${esc(Y.label)}. One box per sale. Losses, the ₹1.25 lakh relief, surcharge and cess are worked in, with the tax due each quarter.</p></div><div class="btns"><button class="btn" type="button" id="cg-send">Send totals to Tax</button><button class="btn" type="button" id="cg-copy">Copy summary</button></div></div>
    <div class="pills" id="cg-pills" style="margin-bottom:8px"></div><p class="small" id="cg-base" style="margin-bottom:12px"></p>
    <button class="pin" id="cg-pin" type="button" aria-label="Jump to the result"></button>
    <div class="cols"><div class="stack">
      ${led("L", "Long-term gains", "Equity held over 12 months, other assets over 24. Tap the type for property, gold or unlisted shares.", `<div><span>Equity</span><span id="cg-rLe"></span><small>after ₹1.25 L free</small></div><div><span>Other</span><span id="cg-rLo"></span><small>no relief</small></div>`)}
      ${led("S", "Short-term gains", "Equity held up to 12 months. “Other” covers debt funds and other assets, taxed at your slab.", `<div><span>Equity</span><span id="cg-rSe"></span></div><div><span>Other</span><span id="cg-rSo"></span><small>your slab</small></div>`)}
      <div class="btns"><button class="btn sm danger" type="button" id="cg-clear">Clear ${esc(p.name)}'s gains</button></div>
    </div>
    <div class="stack sticky" id="cg-out">
      <section class="hero"><div class="eyebrow">Tax on capital gains</div><div class="big" id="cg-big"></div><div class="sub" id="cg-sub"></div></section>
      <section class="card"><h3><span>Due each quarter</span><span id="cg-qh"></span></h3><div class="cg-qs" id="cg-qs"></div>
        <div class="legend"><span><i style="background:var(--gold)"></i>Capital gains</span><span><i style="background:var(--accent)"></i>Other income</span></div>
        <p class="small" id="cg-qd" style="margin-top:8px"></p>
        <div class="f" style="margin-top:10px"><label>Gains with no date</label><div class="seg" id="cg-und"><button type="button" data-v="spread">Spread evenly</button><button type="button" data-v="q4">All in the last quarter</button></div></div></section>
      <section class="card"><h3><span>From rate to final rate</span></h3><div id="cg-lad"></div>
        <div class="legend"><span><i style="background:var(--accent)"></i>Rate</span><span><i style="background:var(--gold)"></i>Surcharge</span><span><i style="background:var(--red)"></i>Cess</span></div><p class="small" id="cg-surn" style="margin-top:8px"></p></section>
    </div></div>
    <section class="card" id="cg-plan" style="margin-top:14px"><h3><span>Plan a sale</span><span id="cg-ph"></span></h3>
      <div class="cg-pg"><div><div class="fields"><div class="f"><label for="cg-pv">Gain you plan to book</label><input id="cg-pv" inputmode="decimal" autocomplete="off" placeholder="₹ gain"><small id="cg-pvw"></small></div></div>
        <div class="f"><label>Kind of gain</label><div class="seg cg-kseg" id="cg-pk">${CG_KINDS.map(([k, n]) => `<button type="button" data-v="${k}">${n}</button>`).join("")}</div></div>
        <div class="cg-add" id="cg-add"></div><p class="small" id="cg-adds"></p></div>
      <div><p class="small" style="margin-bottom:6px">Total tax over this year and next, by how much you book before 31 March</p><div id="cg-chart"></div><div id="cg-cmp" style="margin-top:10px"></div></div></div>
      <div class="tiles" id="cg-win" style="margin-top:14px"></div><div class="stack" id="cg-tips" style="margin-top:12px;gap:8px"></div></section>
    <section class="card" style="margin-top:14px"><h3><span>From gains to tax</span></h3><div class="cg-flow"><div id="cg-wf"></div><div class="tw"><table id="cg-bd"></table></div></div><p class="small" id="cg-cf" style="margin-top:8px"></p></section>
    <footer class="fine">Other income, regime and TDS come from the Tax page; gains entered on the Tax page are left out here, so use Send totals to Tax to carry these totals across. Short-term losses go first against short-term gains, long-term losses against long-term gains, then the rest of a short-term loss against long-term gains. Tax on a gain is due at the next advance-tax instalment after the sale and, paid then, draws no interest under s.234C. Plan a sale assumes next year has the same rules and other income and no other gains. Rules verified ${FE.RULES_VERIFIED}.</footer>`;
  },
  mount(v) {
    const p = cgWho(), b = cgBook(p), self = this;
    const paintRow = (side, i) => { const r = b[side][i], q = FE.gainQuarter(r.d, FE.YEARS[S.year].start);
      $("#cg-" + side + i, v).value = cgIn(r.v); const sg = $("#cg-" + side + i + "s", v); sg.textContent = r.neg ? "−" : "+"; sg.classList.toggle("neg", !!r.neg);
      const ty = $("#cg-" + side + i + "t", v); ty.textContent = r.t === "o" ? "Other" : "Equity"; ty.classList.toggle("o", r.t === "o");
      $("#cg-" + side + i + "dd", v).value = r.d || ""; const dt = $("#cg-" + side + i + "d", v); dt.innerHTML = q == null ? CAL : "Q" + (q + 1); dt.classList.toggle("on", q != null); };
    const paintAll = () => { ["L", "S"].forEach(side => b[side].forEach((_, i) => paintRow(side, i))); $("#cg-pv", v).value = cgIn(b.plan.v);
      $$("#cg-und button", v).forEach(x => x.setAttribute("aria-pressed", String(x.dataset.v === (b.und || "spread")))); $$("#cg-pk button", v).forEach(x => x.setAttribute("aria-pressed", String(x.dataset.v === b.plan.k))); };
    paintAll();
    ["L", "S"].forEach(side => { const box = $("#cg-" + side + "rows", v);
      box.addEventListener("input", e => { const t = e.target; if (!t.classList.contains("cg-amt")) return; const i = +t.id.slice(4), r = b[side][i], x = cgParse(t.value);
        t.classList.toggle("bad", Number.isNaN(x)); if (Number.isNaN(x)) return;
        if (x == null) r.v = null; else { r.v = Math.abs(x); if (/^\s*[-−(]/.test(t.value)) r.neg = true; }
        const sg = $("#cg-" + side + i + "s", v); sg.textContent = r.neg ? "−" : "+"; sg.classList.toggle("neg", !!r.neg); save(); self.refresh(v); });
      box.addEventListener("focusout", e => { const t = e.target; if (t.classList.contains("cg-amt") && !t.classList.contains("bad")) t.value = cgIn(b[side][+t.id.slice(4)].v); });
      box.addEventListener("change", e => { const t = e.target; if (t.type !== "date") return; const i = parseInt(t.id.slice(4)); b[side][i].d = t.value; paintRow(side, i); save(); self.refresh(v); });
      box.addEventListener("click", e => { const bt = e.target.closest("button"); if (!bt) return; const m = bt.id.match(/^cg-[LS](\d+)(s|t|d|dc)$/); if (!m) return; const i = +m[1], r = b[side][i];
        if (m[2] === "s") r.neg = !r.neg; else if (m[2] === "t") r.t = r.t === "o" ? "e" : "o";
        else if (m[2] === "d") { const w = $("#cg-" + side + i + "w", v); w.hidden = !w.hidden; if (!w.hidden) $("#cg-" + side + i + "dd", v).focus(); return; }
        else { r.d = ""; $("#cg-" + side + i + "w", v).hidden = true; }
        paintRow(side, i); save(); self.refresh(v); });
    });
    $("#cg-und", v).addEventListener("click", e => { const x = e.target.closest("button"); if (!x) return; b.und = x.dataset.v; paintAll(); save(); self.refresh(v); });
    $("#cg-pk", v).addEventListener("click", e => { const x = e.target.closest("button"); if (!x) return; b.plan.k = x.dataset.v; paintAll(); save(); self.refresh(v); });
    const pv = $("#cg-pv", v);
    pv.addEventListener("input", () => { const x = cgParse(pv.value); pv.classList.toggle("bad", Number.isNaN(x) || x < 0); if (Number.isNaN(x) || x < 0) return; b.plan.v = x || ""; save(); self.refresh(v); });
    pv.addEventListener("blur", () => { if (!pv.classList.contains("bad")) pv.value = cgIn(b.plan.v); });
    $("#cg-qs", v).addEventListener("click", e => { const x = e.target.closest("[data-q]"); if (!x) return; self.qSel = +x.dataset.q; self.refresh(v); });
    v.addEventListener("click", e => { const x = e.target.closest("[data-who]"); if (x) { S.ui.gainsWho = x.dataset.who; self.qSel = null; save(); render(); } });
    $("#cg-pin", v).onclick = () => $("#cg-out", v).scrollIntoView({ behavior: "smooth", block: "start" });
    $("#cg-clear", v).onclick = () => { const old = JSON.stringify(b); b.L = cgBlank(); b.S = cgBlank(); paintAll(); save(); self.refresh(v);
      toast(p.name + "'s gains cleared", () => { Object.assign(b, JSON.parse(old)); save(); render(); }); };
    $("#cg-send", v).onclick = () => { const gb = self.last; if (!gb) return; const keys = { ltE: "lt112A", ltO: "ltOther", stE: "st111A", stO: "stSlab" }, old = {};
      for (const k in keys) { old[keys[k]] = p.t[keys[k]]; p.t[keys[k]] = Math.round(gb.net[k]) || ""; }
      save(); toast("Totals sent to " + p.name + "'s Tax page", () => { Object.assign(p.t, old); save(); render(); }); };
    $("#cg-copy", v).onclick = async () => { const gb = self.last; if (!gb) return; const Y = FE.YEARS[S.year];
      const t = [`Rupee Desk, capital gains, ${p.name}, ${Y.label} (${gb.o.regime} regime)`, `Tax on gains: ${inr(gb.cg)}; total tax ${inr(gb.r.exact)}`, ...gb.q.map((x, i) => `${CG_DUE[i]}: ${inr(x.total)} (gains ${inr(x.gains)}, other income ${inr(x.other)})`)].join("\n");
      try { await navigator.clipboard.writeText(t); toast("Summary copied"); } catch (err) { toast("Copy was blocked by the browser"); } };
    this.refresh(v);
  },
  refresh(v) {
    const p = cgWho(), b = cgBook(p), Y = FE.YEARS[S.year], { b: br, base, o } = cgBase(p); o.und = b.und;
    const ent = cgEntries(b), gb = FE.gainsBook(ent, base, o, S.year, TODAY); gb.o = o; this.last = gb;
    $("#cg-pills", v).innerHTML = S.members.map(m => `<button class="pill ${m.on === false ? "off" : ""}" type="button" data-who="${m.id}" aria-pressed="${m.id === p.id}">${esc(m.name || "Person")}</button>`).join("");
    $("#cg-base", v).innerHTML = `${esc(p.name)}: other income ${sh(base.normal)} at slab rates${base.div ? ", dividends " + sh(base.div) + " within it" : ""}, ${br.pick} regime${base.credits ? ", TDS " + sh(base.credits) : ""}. <a href="#tax">Change on the Tax page</a>`;
    /* rates beside the boxes */
    $("#cg-rLe", v).innerHTML = cgRate(gb.rate.ltE, gb.fin.ltE); $("#cg-rLo", v).innerHTML = cgRate(gb.rate.ltO, gb.fin.ltO);
    $("#cg-rSe", v).innerHTML = cgRate(gb.rate.stE, gb.fin.stE); $("#cg-rSo", v).innerHTML = cgRate(gb.rate.stO, gb.fin.stO);
    ["L", "S"].forEach(side => { let net = 0, filled = 0;
      b[side].forEach((r, i) => { const x = cgVal(r), k = cgKey(side, r), el = $("#cg-" + side + i + "x", v); net += x; if (x) filled++;
        if (!x) { el.innerHTML = ""; return; } if (x < 0) { el.innerHTML = "<span>Loss, set off against gains</span>"; return; }
        const t = gb.gross[k] > 0 ? gb.bucket[k] * x / gb.gross[k] : 0; el.innerHTML = `${cgRate(gb.rate[k], gb.fin[k])}<b>tax ${inr(t)}</b>`; });
      const tx = side === "L" ? gb.bucket.ltE + gb.bucket.ltO : gb.bucket.stE + gb.bucket.stO;
      $("#cg-" + side + "net", v).textContent = sh(net); $("#cg-" + side + "tax", v).textContent = sh(tx); $("#cg-" + side + "eff", v).textContent = net > 0 ? pct(tx / net, 2) : "–";
      $("#cg-" + side + "sum", v).textContent = filled + " of " + CG_ROWS; });
    const netAll = gb.g.stE + gb.g.stO + gb.g.ltE + gb.g.ltO;
    $("#cg-big", v).textContent = inr(gb.cg);
    $("#cg-sub", v).textContent = (netAll > 0 ? pct(gb.cg / netAll, 2) + " of net gains of " + sh(netAll) : "No net gains yet") + " · total tax " + sh(gb.r.exact);
    /* quarters */
    if (this.qSel == null) this.qSel = gb.next; const qs = this.qSel, mx = Math.max(1, ...gb.q.map(x => x.total));
    $("#cg-qh", v).textContent = "¼ split " + sh(gb.r.exact / 4);
    $("#cg-qs", v).innerHTML = gb.q.map((x, i) => `<button type="button" class="cg-q${i === gb.next ? " now" : ""}" data-q="${i}" aria-pressed="${i === qs}"><span class="v">${sh(x.total)}</span><span class="cg-qb"><i style="height:${x.other / mx * 100}%;background:var(--accent)"></i><i style="height:${x.gains / mx * 100}%;background:var(--gold)"></i></span><b>Q${i + 1}${i === gb.next ? " · next" : ""}</b><span>by ${CG_DUE[i]}</span></button>`).join("");
    const x = gb.q[qs], paid = gb.q.slice(0, qs + 1).reduce((s, z) => s + z.total, 0);
    $("#cg-qd", v).innerHTML = `<b>By ${dfmt(x.due)}:</b> ${inr(x.other)} for other income${base.credits ? " after TDS" : ""} and ${inr(x.gains)} for gains, ${inr(x.total)} in all. Paid by then: ${inr(paid)}.` + (qs === 3 ? " Gains after 15 March can be paid by 31 March." : "") + (gb.overpaid > 1 ? ` Losses later in the year cut the gains tax by ${inr(gb.overpaid)}; it comes back as a credit.` : "");
    /* ladder */
    const sc = z => (z / .45 * 100).toFixed(2) + "%";
    $("#cg-lad", v).innerHTML = CG_KINDS.map(([k, n]) => { const r = gb.rate[k], s = k === "stO" ? gb.rN : gb.rS, su = r * s, ce = (r + su) * .04;
      return `<div class="cg-lr${gb.gross[k] > 0 ? "" : " dim"}"><span>${n}</span><span class="cg-lb"><i style="width:${sc(r)};background:var(--accent)"></i><i style="width:${sc(su)};background:var(--gold)"></i><i style="width:${sc(ce)};background:var(--red)"></i></span><b>${pct(gb.fin[k], 2)}</b></div>`; }).join("");
    $("#cg-surn", v).textContent = gb.rS === 0 && gb.rN === 0 ? "No surcharge: total income is under ₹50 lakh." : `Surcharge ${pct(gb.rS, 0)} on gains and dividends (capped at 15%), ${pct(gb.rN, 0)} on other income.` + (gb.r.relief > 0 ? " Marginal relief applied." : "");
    /* pin for phones */
    const nq = gb.q[gb.next];
    $("#cg-pin", v).innerHTML = `<span style="opacity:1;letter-spacing:0;text-transform:none"><span>Tax on gains</span><b>${inr(gb.cg)}</b></span><span style="text-align:right;opacity:1;letter-spacing:0;text-transform:none"><span>Due ${CG_DUE[gb.next]} ↓</span><b>${inr(nq.total)}</b></span>`;
    /* waterfall and working */
    const gg = Math.max(gb.grossAll, gb.cg, 1), wf = [["Gross gains", 0, gb.grossAll, "c3"], ["Losses set off", gb.grossAll - gb.setOff, gb.setOff, "red"], ["₹1.25 lakh relief", gb.grossAll - gb.setOff - gb.ltFree, gb.ltFree, "accent"], ["Basic exemption used", gb.taxable, gb.basicUsed, "accent"], ["Taxable gains", 0, gb.taxable, "gold"], ["Tax on gains", 0, gb.cg, "red"]];
    $("#cg-wf", v).innerHTML = wf.map(([n, s, l, c], i) => `<div class="cg-wr"><span>${n}</span><span class="cg-wt"><i style="left:${s / gg * 100}%;width:${l > 0 ? Math.max(.6, l / gg * 100) : 0}%;background:var(--${c})"></i></span><b>${i > 0 && i < 4 && l > 0 ? "−" : ""}${inr(l)}</b></div>`).join("");
    const r = gb.r, row = (l, val, c) => `<tr class="${c || ""}"><td>${l}</td><td class="${val < 0 ? "neg" : ""}">${inr(val)}</td></tr>`;
    $("#cg-bd", v).innerHTML = row("Tax at slab rates" + (gb.g.stO ? ", with slab gains" : ""), r.slabTax) + (r.rebate ? row("Rebate", -r.rebate, "sub") : "") + row("Tax on gains at 20% and 12.5%", r.stTax + r.ltTax) + (r.vdaTax ? row("Tax on crypto at 30%", r.vdaTax) : "") + row("Surcharge" + (r.relief ? ", after marginal relief of " + inr(r.relief) : ""), r.sur) + row("Health and education cess, 4%", r.cess) + row("Total tax", r.exact, "tot") + row("Without these gains", gb.r0.exact, "sub") + row("Tax on gains", gb.cg, "tot");
    const cf = gb.cfST + gb.cfLT; $("#cg-cf", v).textContent = cf > 0 ? `Loss left to carry forward: ${inr(cf)} (short-term ${inr(gb.cfST)}, long-term ${inr(gb.cfLT)}). It can be used for 8 years if the return is filed on time.` : "";
    this.plan(v, p, b, base, o, ent, gb);
  },
  plan(v, p, b, base, o, ent, gb) {
    const val = Math.max(0, N(b.plan.v)), pl = FE.gainsPlan(ent, base, o, b.plan.k, val), Y = FE.YEARS[S.year];
    $("#cg-pvw", v).textContent = words(val);
    $("#cg-add", v).textContent = val ? "+" + inr(pl.add) : "₹0";
    $("#cg-adds", v).textContent = val ? `Extra tax if booked by 31 March ${Y.start + 1}, ${pct(pl.add / val, 2)} of the gain.` : "Enter a gain to see what it adds.";
    $("#cg-ph", v).textContent = val ? words(val) : "";
    if (!val) { $("#cg-chart", v).innerHTML = '<p class="empty">Enter a gain to draw the comparison.</p>'; $("#cg-cmp", v).innerHTML = ""; }
    else {
      const nar = NARROW.matches, W = nar ? 360 : 560, H = nar ? 200 : 220, Lm = 60, R = 12, T = 14, B = 24, pts = pl.pts;
      let lo = Math.min(...pts.map(z => z.total)), hi = Math.max(...pts.map(z => z.total)); const pad = Math.max((hi - lo) * .15, hi * .02, 1); lo = Math.max(0, lo - pad); hi += pad;
      const X = f => Lm + f * (W - Lm - R), Yv = y => T + (1 - (y - lo) / (hi - lo)) * (H - T - B);
      let g = `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Total tax over two years by share booked before 31 March">`;
      for (let i = 0; i <= 3; i++) { const y = lo + (hi - lo) * i / 3; g += `<line class="gl" x1="${Lm}" x2="${W - R}" y1="${Yv(y)}" y2="${Yv(y)}"/><text x="${Lm - 8}" y="${Yv(y) + 4}" text-anchor="end">${sh(y)}</text>`; }
      [0, .25, .5, .75, 1].forEach((f, i) => { if (nar && i % 2) return; g += `<text x="${X(f)}" y="${H - 6}" text-anchor="${f === 0 ? "start" : f === 1 ? "end" : "middle"}">${f * 100}% now</text>`; });
      const d = pts.map((z, i) => (i ? "L" : "M") + X(z.f).toFixed(1) + " " + Yv(z.total).toFixed(1)).join("");
      g += `<path class="band" d="${d}L${X(1)} ${H - B}L${X(0)} ${H - B}Z"/><path class="ln" d="${d}"/>`;
      const bx = X(pl.best.f), by = Yv(pl.best.total), rt = pl.best.f < .6;
      g += `<circle class="dot" cx="${bx}" cy="${by}" r="6" style="fill:var(--gold)"/><text x="${rt ? bx + 10 : bx - 10}" y="${Math.max(T + 10, by - 10)}" text-anchor="${rt ? "start" : "end"}" style="fill:var(--ink);font-weight:600">Lowest ${sh(pl.best.total)}</text>`;
      const cw = (W - Lm - R) / 20; pts.forEach(z => { g += `<rect class="hit" x="${X(z.f) - cw / 2}" y="${T}" width="${cw}" height="${H - T - B}" data-tip="${Math.round(z.f * 100)}% now: ${inr(z.now)} this year + ${inr(z.next)} next year = ${inr(z.total)}"/>`; });
      $("#cg-chart", v).innerHTML = g + "</svg>";
      const lab = pl.best.f > 0 && pl.best.f < 1 ? `Best: ${Math.round(pl.best.f * 100)}% now, rest in April` : pl.best.f === 1 ? "Best: all now" : "Best: all from April";
      $("#cg-cmp", v).innerHTML = hbars([{ label: "All by 31 March", v: pl.allNow, text: inr(pl.allNow), c: "accent" }, { label: lab, v: pl.best.total, text: inr(pl.best.total), c: "gold" }, { label: "All from 1 April", v: pl.allLater, text: inr(pl.allLater), c: "c1" }]);
    }
    /* sale windows from today */
    const ins = [[new Date(Y.start, 5, 15), "15 Jun"], [new Date(Y.start, 8, 15), "15 Sep"], [new Date(Y.start, 11, 15), "15 Dec"], [new Date(Y.start + 1, 2, 15), "15 Mar"], [new Date(Y.start + 1, 2, 31), "31 Mar"]];
    const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()), today = day(TODAY), fyStart = new Date(Y.start, 3, 1);
    let start = today < fyStart ? fyStart : today; const win = [];
    for (const [d, l] of ins) { if (d < start) continue; win.push({ k: (+start === +today ? "Sell now" : "Sell " + dfmt(start, { day: "numeric", month: "short" })) + " to " + l, v: val ? inr(pl.add) : "–", s: "Pay by " + dfmt(d) }); start = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
    win.push({ k: "Sell on or after 1 Apr " + (Y.start + 1), v: val ? inr(pl.next) : "–", s: val ? `${inr(pl.next * .15)} by 15 Jun ${Y.start + 1}, the rest by 15 Mar ${Y.start + 2}` : "Next year's instalments" });
    $("#cg-win", v).innerHTML = win.slice(-4).map(w => `<div class="tile"><div class="k">${w.k}</div><div class="v">${w.v}</div><div class="s">${w.s}</div></div>`).join("");
    /* pointers */
    const tips = [];
    if (val && pl.hold != null) tips.push(`<b>Wait until it turns long-term</b> (12 months for equity, 24 for others): ${inr(pl.hold)} instead of ${inr(pl.add)}, a saving of ${inr(Math.max(0, pl.add - pl.hold))}.`);
    tips.push(gb.room > 0 ? `<b>${inr(gb.room)} of long-term equity gains can still be booked tax-free this year.</b> Selling and buying back raises your cost for later.` : "This year's ₹1.25 lakh of tax-free long-term equity gains is used up. A fresh ₹1.25 lakh opens on 1 April.");
    const cf = gb.cfST + gb.cfLT; tips.push(cf > 0 ? `<b>${inr(cf)} of losses are not yet used.</b> Gains booked against them this year cost no tax.` : "Booking a loss before 31 March cuts this year's gains tax. A short-term loss can offset any gain.");
    $("#cg-tips", v).innerHTML = tips.map((t, i) => `<div class="note${i === 0 && val && pl.hold != null ? " gold" : ""}">${t}</div>`).join("");
  }
};
