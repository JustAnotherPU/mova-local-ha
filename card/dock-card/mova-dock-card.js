// mova-dock-card: one screen for a robot run by the MOVA Local add-on, built around a drawing of the dock.
// No build step. The font file sits next to this one. Config keys: README.md in this folder.
const VERSION = "0.2.0";
const FONT = new URL("./AtkinsonHyperlegibleNext.woff2", import.meta.url).href;

const BAD = new Set(["unavailable", "unknown", "", undefined, null]);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cap = (s) => { s = String(s ?? "").replace(/_/g, " ").trim(); return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : ""; };
const PLAIN = /^((living|dining|laundry|sun|guest|primary|main|kids) ?room|(primary |main |guest |secondary |kids )?(bedroom|bathroom)|kitchen|hall(way)?|corridor|entry(way)?|office|study|laundry|balcony|toilet|pantry|garage|basement|attic)$/i;
const ruler = document.createElement("canvas").getContext("2d");
// the free stretch of a room around x at height y, in the units of its outline
const span = (poly, x, y) => {
  const cut = poly.flatMap(([ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length]; return ay > y !== by > y ? [ax + (y - ay) * (bx - ax) / (by - ay)] : []; });
  return [Math.max(...cut.filter((c) => c <= x)), Math.min(...cut.filter((c) => c > x))];
};
const COUNT = ["", "One", "Two", "Three", "Four", "Five"];

// ---------- what the sensors can say ----------
const PARTS = {
  dirty: ["Dirty water", "dirty_water_tank_status", { installed: "OK", not_installed_or_full: "Check" }],
  clean: ["Clean water", "clean_water_tank_status", { installed: "OK", low_water: "Low", not_installed: "Out" }],
  bag: ["Dust bag", "dust_bag_status", { installed: "OK", check: "Check", not_installed: "Out" }],
  soap: ["Detergent", "detergent_status", { installed: "OK", low_detergent: "Low", disabled: "Off" }],
  mops: ["Mops", "mop_pad", { installed: "OK", mop_installed: "OK", in_station: "OK", not_installed: "Off" }],
};
const FIX = { // the headline for one problem, and the line under it
  "dirty Check": ["Empty the dirty water", "Then check the tank is in place"],
  "clean Low": ["Refill the clean water", "The tank is running low"],
  "clean Out": ["Put the clean water tank back", "The robot can’t mop without it"],
  "bag Check": ["Check the dust bag", "It may be full"],
  "bag Out": ["Put in a dust bag", "The dock can’t empty the robot without one"],
};
const MODES = [["auto", "Robot decides"], ["sweeping_and_mopping", "Vacuum and mop"], ["sweeping", "Vacuum only"], ["mopping", "Mop only"], ["mopping_after_sweeping", "Vacuum first, then mop"]];
const SUCTION = [["quiet", "Quiet"], ["standard", "Standard"], ["strong", "Strong"], ["turbo", "Turbo"]];
const CARE = [["main_brush", "Replace the main brush"], ["side_brush", "Replace the side brush"], ["filter", "Replace the filter"], ["sensor_dirty", "Wipe the sensors"], ["wheel_dirty", "Clean the wheel"]];

// ---------- the dock drawing ----------
// Levels show OK or a problem, not litres: the robot reports nothing finer.
const LEVEL = { dirty: { OK: .14, Check: .86 }, clean: { OK: .64, Low: .13 }, bag: { OK: .4, Check: .88 }, soap: { OK: .62, Low: .13 } };
const FILL = { dirty: ["#8B6D40", "#A98A5A"], clean: ["#4F9DD0", "#8CC4E8"], bag: ["#8A8377", "#A59E92"], soap: ["#7B4DFF", "#B9A0FF"] };
const FX = {
  washing: [34, 48, 128, 142].map((x) => `<circle class="drip" cx="${x}" cy="154" r="2.6" fill="#86C7F0"/>`).join(""),
  drying: [30, 46, 130, 146].map((x) => `<path class="air" d="M${x} 164q-4-4 0-7t0-6" fill="none" stroke="#FFC38F" stroke-width="2.4" stroke-linecap="round"/>`).join(""),
  emptying: `<path class="up" d="M112 163V151M106 157l6-6 6 6" fill="none" stroke="#FBFDFD" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
};
const pill = (x, y, t) => { const w = t.length * 7 + 17; return `<g><rect x="${x - w / 2}" y="${y - 11}" width="${w}" height="22" rx="11" fill="#fff" stroke="#A84300" stroke-width="2"/><text x="${x}" y="${y + 4.7}" text-anchor="middle" font-size="14" font-weight="750" fill="#A84300">${esc(t)}</text></g>`; };
const level = (x, y, w, h, l, [c, lip]) => { const t = y + h * (1 - l); return `<rect x="${x}" y="${t}" width="${w}" height="${y + h - t}" fill="${c}"/><rect x="${x}" y="${t}" width="${w}" height="3" fill="${lip}"/>`; };
const isBad = (v) => !["OK", "–"].includes(v);
function part(k, x, y, w, h, v) {
  const soap = k === "soap", bad = isBad(v) && !(soap && v === "Off"), out = v === "Out", id = "c-" + k;
  const l = v === "–" || v === "Off" ? 0 : LEVEL[k][v] ?? LEVEL[k].OK;
  let o = `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/></clipPath><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${k === "bag" ? "#EADFC8" : "#DCE6EA"}"/>`;
  if (!out && l) o += `<g clip-path="url(#${id})">${level(x, y, w, h, l, FILL[k])}</g>`;
  return o + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="none" stroke="${bad ? "#A84300" : "#5E757E"}" stroke-width="${bad ? 3 : 1.5}"${out ? ' stroke-dasharray="5 4"' : ""}/>` + (bad ? pill(x + w / 2, y + h / 2, v.length > 6 ? "Check" : v) : "");
}
function robot(home, mops) {
  if (!home) return `<rect x="17" y="167" width="142" height="33" rx="12" fill="none" stroke="#8FA5AD" stroke-width="1.5" stroke-dasharray="5 5"/>`;
  const off = mops === "Off";
  return [30, 102].map((x) => `<rect x="${x}" y="196" width="44" height="7" rx="2.5" ${off ? 'fill="none" stroke="#FFB27A" stroke-width="1.5" stroke-dasharray="4 3"' : 'fill="#86C7F0"'}/>`).join("")
    + `<rect x="69" y="159" width="38" height="11" rx="4" fill="#CDB68E" stroke="#5E757E" stroke-width="1.5"/><rect x="17" y="167" width="142" height="30" rx="12" fill="#FBFDFD" stroke="#5E757E" stroke-width="1.5"/><rect x="59" y="174" width="58" height="16" rx="5" fill="#15282F"/><circle cx="80" cy="182" r="2.5" fill="#86C7F0"/><circle cx="96" cy="182" r="2.5" fill="#86C7F0"/>`
    + (off ? pill(88, 199, "Mops off") : "");
}
const dockSvg = (k, home, fx) => `<svg viewBox="0 0 176 216" aria-hidden="true"><path d="M5 204V18Q5 2 21 2H155Q171 2 171 18V204Z" fill="var(--shell)" stroke="var(--wall)" stroke-width="2"/>${part("dirty", 27, 20, 56, 46, k.dirty)}${part("clean", 93, 20, 56, 46, k.clean)}<rect x="11" y="79" width="154" height="62" rx="9" fill="#D2BC95" stroke="#A98F62" stroke-width="1.5"/>${part("soap", 16, 84, 46, 52, k.soap)}${part("bag", 67, 84, 93, 52, k.bag)}<path d="M11 204V154Q11 147 18 147H158Q165 147 165 154V204Z" fill="#22363F"/>${FX[fx] || ""}<path d="M7 203H169L175 214H1Z" fill="var(--wall)"/>${robot(home, k.mops)}</svg>`;

// ---------- floors, rugs and furniture ----------
const n1 = (v) => v.toFixed(1);
const outline = (px) => `M${px.map((p) => p.map(n1).join()).join("L")}Z`;
const inside = (g, x, y) => g.reduce((r, [ax, ay], i) => { const [bx, by] = g[(i + 1) % g.length]; return ay > y !== by > y && x < ax + (y - ay) * (bx - ax) / (by - ay) ? !r : r; }, false);
const slab = (x, y, w, h, r) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(Math.max(0, w))}" height="${n1(Math.max(0, h))}" rx="${n1(Math.max(0, Math.min(r, w / 2, h / 2)))}"/>`;
const oval = (y, rx, ry) => `<ellipse cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}"/>`;
// Plank or tile lines across the box a, b, c, d in px. Planks run along the first axis, or the second when across is true.
function crop(p, [l, t, r, b]) { // cut a shape to a box, so a room's own box (what a screen reader taps) stays its size
  for (const [i, v, k] of [[0, l, 1], [0, r, -1], [1, t, 1], [1, b, -1]]) p = p.flatMap((q, n) => {
    const o = p.at(n - 1), d = (q[i] - v) * k, e = (o[i] - v) * k, cut = [d, e].some((x) => x < 0) && [d, e].some((x) => x > 0) ? [o.map((x, j) => x + (q[j] - x) * e / (e - d))] : [];
    return d < 0 ? cut : [...cut, q];
  });
  return p;
}
function floorLines(wood, across, [a, b, c, d], s) {
  const q = wood ? Math.max(6, 190 * s) : Math.max(9, 420 * s), [u0, u1, v0, v1] = across ? [b, d, a, c] : [a, c, b, d];
  const line = (u, v, u2, v2) => (across ? `M${n1(v)} ${n1(u)}L${n1(v2)} ${n1(u2)}` : `M${n1(u)} ${n1(v)}L${n1(u2)} ${n1(v2)}`);
  let o = "", i = 0;
  for (let v = v0 + q; v < v1 + q; v += q, i++) {
    const w = Math.min(v, v1 + 1);
    o += line(u0, w, u1, w);
    if (wood) for (let u = u0 + q * [2.2, 5.4, 3.7, 7][i % 4]; u < u1; u += q * 8) o += line(u, v - q, u, w); // the ends of the planks
  }
  if (!wood) for (let u = u0 + q; u < u1; u += q) o += line(u, v0, u, v1);
  return o;
}
// One piece of furniture, L wide and D deep, centred on 0,0 with its back at the top. Types are the add-on's; an unknown one is a plain box.
function piece(t, L, D) {
  const x = -L / 2, y = -D / 2, box = slab(x, y, L, D, 3), bar = (d) => `<path d="${d}"/>`, each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  if (t === 1 || t === 2) { const g = L * .07, w = (L - g * (t + 1)) / t; return box + each(t, (i) => slab(x + g + i * (w + g), y + D * .06, w, D * .17, 3)) + bar(`M${n1(x)} ${n1(y + D * .32)}H${n1(-x)}`); } // beds
  if (t >= 3 && t <= 5) { const n = t - 2, a = Math.min(L * .16, D * .22), b = y + D * .26, w = (L - 2 * a) / n; return box + bar(`M${n1(x + a)} ${n1(-y)}V${n1(b)}H${n1(-x - a)}V${n1(-y)}`) + each(n - 1, (i) => bar(`M${n1(x + a + (i + 1) * w)} ${n1(b)}V${n1(-y)}`)); } // armchair, sofas
  if (t === 6) { const c = Math.min(L, D) * .2, tw = L - c * 1.4, th = D - c * 1.4, n = tw > th * 1.2 ? 3 : 2; return each(n, (i) => { const cx = x + c * .7 + tw * (i + .5) / n - c * .8; return slab(cx, y, c * 1.6, c * 1.4, 2) + slab(cx, -y - c * 1.4, c * 1.6, c * 1.4, 2); }) + slab(x + c * .7, y + c * .7, tw, th, 3); } // dining table and chairs
  if (t === 8 || t === 12) return oval(0, L / 2, D / 2); // round table, food bowl
  if (t === 9) return slab(x + L * .08, y, L * .84, D * .3, 2) + oval(y + D * .65, L * .36, D * .35); // toilet
  if (t === 18) return box + bar(`M${n1(x + L * .14)} ${n1(y + D * .4)}H${n1(-x - L * .14)}`); // TV cabinet
  return box;
}
// The robot traces a rug in 5 cm steps. One that nearly fills its box becomes the box; another loses its small corners.
function rugShape(p) {
  const X = p.map((q) => q[0]), Y = p.map((q) => q[1]), [a, b, c, d] = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
  const area = Math.abs(p.reduce((t, q, i) => { const n = p[(i + 1) % p.length]; return t + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
  if (area > .68 * (c - a) * (d - b)) return [[a, b], [c, b], [c, d], [a, d]];
  const thin = (l) => { // keep a corner only if it is 13 cm or more off the straight line
    const [p0, p1] = [l[0], l[l.length - 1]], w = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); let far = 0, k = 0;
    l.forEach((q, i) => { const e = w ? Math.abs((p1[0] - p0[0]) * (p0[1] - q[1]) - (p0[0] - q[0]) * (p1[1] - p0[1])) / w : Math.hypot(q[0] - p0[0], q[1] - p0[1]); if (e > far) { far = e; k = i; } });
    return far > 130 ? [...thin(l.slice(0, k + 1)).slice(0, -1), ...thin(l.slice(k))] : [p0, p1];
  }, h = p.length >> 1;
  return [...thin(p.slice(0, h + 1)).slice(0, -1), ...thin([...p.slice(h), p[0]]).slice(0, -1)];
}

// ---------- icons ----------
const stroke = (d, w = 18, h = w) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHEV = stroke("M2 2l6 6-6 6", 10, 16);
const BOLT = '<svg width="9" height="14" viewBox="0 0 9 14" role="img" aria-label="charging"><path d="M5.5 0L0 8h3.5L3 14l6-8.5H5.2z" fill="currentColor"/></svg>';
const DOTS = '<svg width="22" height="6" aria-hidden="true"><g fill="currentColor"><circle cx="3" cy="3" r="2.4"/><circle cx="11" cy="3" r="2.4"/><circle cx="19" cy="3" r="2.4"/></g></svg>';
const TICK = "M3.5 7.3l2.5 2.5 4.5-5";
const PAD = { f: ["Forward", "M14 23V5M6 13l8-8 8 8", 0, 200], l: ["Turn left", "M23 14H5M13 6l-8 8 8 8", 100, 0], r: ["Turn right", "M5 14h18M15 6l8 8-8 8", -100, 0], b: ["Back", "M14 5v18M6 15l8 8 8-8", 0, -200] };

const STYLE = `
:host{display:block;height:100%}
.app{--bg:#E4EAEC;--panel:#F8FBFB;--ink:#15282F;--mute:#4C626A;--line:#A9B9BF;--wall:#5E757E;--shell:#FBFDFD;--acc:#0A5C94;--on:#fff;--soft:#BFDCEF;--warn:#A84300;--gold:#D2BC95;--wood:#F1E6D2;--tile:#E9F0F2;--item:#FBFDFD;--fur:#8A7F6C;--plank:#DDCDB2;--grout:#CCD9DE;--sline:#A9CCE3;--sfur:#6F97B0;
 color-scheme:light;position:relative;box-sizing:border-box;height:100%;overflow:hidden;background:var(--bg);color:var(--ink);font:400 16px/1.35 "Atkinson Hyperlegible Next",system-ui,sans-serif;-webkit-tap-highlight-color:transparent;
 display:flex;flex-direction:column;gap:10px;padding:14px max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
.app.dark{--bg:#16252C;--panel:#22363F;--ink:#EAF2F4;--mute:#A9BDC4;--line:#48616B;--wall:#7D96A0;--shell:#D5DFE2;--acc:#86C7F0;--on:#0C2331;--soft:#2A5B7A;--warn:#FFA366;--gold:#B7A177;--wood:#3A3A33;--tile:#263C46;--item:#2D444E;--fur:#9A9483;--plank:#4B4A40;--grout:#36505B;--sline:#3A6D8D;--sfur:#7FAAC4;color-scheme:dark}
*{box-sizing:border-box;margin:0}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;touch-action:manipulation}
button:disabled{cursor:default}
:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
.busy{opacity:.55}
.hd{position:relative;display:grid;grid-template-columns:176px minmax(0,1fr);gap:16px;align-items:center}
.dk{display:block;width:100%;border-radius:12px}.dk svg{display:block;width:100%;overflow:visible}
h1{font-size:25px;line-height:1.12;font-weight:700;letter-spacing:-.01em;text-wrap:balance;overflow-wrap:break-word}
.bad h1{color:var(--warn)}
.sub{color:var(--mute);margin-top:6px}.sub:empty{display:none}
.bat{display:flex;align-items:center;gap:6px;font-size:15px;white-space:nowrap;margin-top:16px}
.bat i{flex:none;width:26px;height:12px;border:1.5px solid currentColor;border-radius:3px;padding:1.5px}.bat i b{display:block;height:100%;background:currentColor;border-radius:1px}
.bat.low{color:var(--warn);font-weight:650}
.more{position:absolute;top:-8px;right:-10px;width:44px;height:44px;display:grid;place-items:center}
.map{flex:1;min-height:0;position:relative;margin-top:4px}.map svg{position:absolute;inset:0;overflow:visible}
.map.zone{touch-action:none;cursor:crosshair}.map.zone .rm{pointer-events:none}
.map p{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:var(--mute);padding:20px}
.rm[data-a]{cursor:pointer}
.rm{--floor:var(--panel)}.rm.wood{--floor:var(--wood);--grain:var(--plank)}.rm.tile{--floor:var(--tile);--grain:var(--grout)}
.rm.sel,.rm.done{--floor:var(--soft);--grain:var(--sline);--fur:var(--sfur)}.rm.now{--floor:var(--panel)}
.wall{fill:var(--floor)}.edge{fill:none;stroke:var(--wall);stroke-width:2.5;stroke-linejoin:round;pointer-events:none}.now .wall{fill:url(#hatch)}
.grain{fill:none;stroke:var(--grain)}.now .grain{display:none}
.rug{fill:url(#rug);stroke:var(--fur);stroke-width:1.2;stroke-dasharray:1.5 3;stroke-linecap:round;stroke-linejoin:round}
.fur{fill:var(--item);stroke:var(--fur);stroke-width:1.2;stroke-linejoin:round}.fur path{fill:none}
.gap{stroke:var(--panel);stroke-width:3.6}.jamb{stroke:var(--wall);stroke-width:2.5;stroke-linecap:round}
.rm text{fill:var(--ink);font-weight:550;text-anchor:middle;pointer-events:none;paint-order:stroke;stroke:var(--floor);stroke-width:4;stroke-linejoin:round}
.tick{fill:none;stroke:var(--on);stroke-width:2.2;stroke-linecap:round}.dot{fill:var(--acc)}
.rm:focus{outline:none}.rm:focus-visible .edge{stroke:var(--acc);stroke-width:5}
.box{fill:var(--acc);fill-opacity:.22;stroke:var(--acc);stroke-width:2.5}
.how{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:4px 2px;text-align:left;border-top:1px solid var(--line)}
.how span{flex:1}.how strong{font-weight:600}.how small{display:block;font-size:14px;color:var(--mute)}
.act{display:flex;gap:10px;margin-top:10px}.act:empty{display:none}
.act button{flex:1;min-height:56px;border-radius:12px;padding:0 12px;font-weight:650;font-size:18px;line-height:1.15}
.go{background:var(--acc);color:var(--on)}
.go:disabled{background:none;color:var(--mute);box-shadow:inset 0 0 0 1.5px var(--line)}
.two{box-shadow:inset 0 0 0 1.5px var(--wall)}
.slim .hd{grid-template-columns:132px minmax(0,1fr);gap:12px}.slim h1{font-size:21px}
/* wide: dock and buttons left, map right */
.app.wide{display:grid;grid-template-columns:372px minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;gap:16px 36px;padding-top:24px;padding-bottom:24px}
.wide .hd{align-content:start;align-self:start}.wide .map{grid-column:2;grid-row:1/3;margin:0}.wide .foot{grid-column:1;grid-row:2}
.wide.tall .hd{grid-template-columns:minmax(0,1fr);gap:28px}.wide.tall .dk{width:min(280px,42cqh)}.wide.tall h1{font-size:34px}.wide.tall .sub{font-size:18px}
.wide.short{gap:8px 28px;padding-top:12px;padding-bottom:12px;grid-template-columns:min(372px,46%) minmax(0,1fr)}.wide.short .hd{grid-template-columns:118px minmax(0,1fr)}.wide.short h1{font-size:21px}.wide.short .bat{margin-top:8px}
@keyframes drip{0%{transform:translateY(-3px);opacity:0}30%{opacity:1}100%{transform:translateY(9px);opacity:0}}.drip{animation:drip 1.4s linear infinite}.drip:nth-of-type(2n){animation-delay:.5s}
@keyframes air{from{opacity:.35}to{opacity:1}}.air{animation:air 1.8s ease-in-out infinite alternate}
@keyframes up{0%{transform:translateY(7px);opacity:0}40%{opacity:1}100%{transform:translateY(-3px);opacity:0}}.up{animation:up 1.2s ease-out infinite}
@media(prefers-reduced-motion:reduce){.drip,.air,.up{animation:none}}
/* sheets */
dialog{border:0;color:var(--ink);background:var(--panel);width:100%;max-width:440px;margin:auto auto 0;border-radius:16px 16px 0 0;padding:14px 18px max(18px,env(safe-area-inset-bottom));max-height:86dvh;overflow:auto;overscroll-behavior:contain}
dialog::backdrop{background:#0b161bb0}
.wide dialog{margin:auto;border-radius:16px}
h2{font-size:21px;line-height:1.2;display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}h2 button{min-width:44px;min-height:44px;font-size:16px;font-weight:600;color:var(--acc)}
h3{font-size:15px;margin:16px 0 8px}
.row{display:flex;align-items:center;gap:12px;min-height:52px;width:100%;text-align:left;border-top:1px solid var(--line)}
.row span{flex:1}.row small{display:block;color:var(--mute);font-size:14px}.row:disabled{color:var(--mute)}
.warn{color:var(--warn);font-weight:650}
.rad{width:22px;height:22px;border:2px solid var(--wall);border-radius:50%;flex:none}[aria-checked=true]>.rad{border:7px solid var(--acc)}
.trio{display:flex;gap:8px;margin:4px 0 14px}.trio button{flex:1;min-height:48px;padding:0 4px;border-radius:10px;box-shadow:inset 0 0 0 1.5px var(--wall);font-weight:600;font-size:15px;line-height:1.15}
.trio button:disabled{color:var(--mute);box-shadow:inset 0 0 0 1.5px var(--line)}.trio [aria-checked=true]{background:var(--acc);color:var(--on);box-shadow:none}
.sw{width:50px;height:30px;border-radius:15px;background:var(--wall);position:relative;flex:none}.sw::after{content:"";position:absolute;width:24px;height:24px;border-radius:50%;background:#fff;left:3px;top:3px;transition:transform .15s}
[aria-checked=true]>.sw{background:var(--acc)}[aria-checked=true]>.sw::after{transform:translateX(20px)}.dark [aria-checked=true]>.sw::after{background:var(--on)}
input{font:inherit;color:inherit;accent-color:var(--acc)}input[type=range]{flex:1;min-width:0;height:44px;margin:0}
input[type=time]{min-height:44px;padding:0 10px;border:1.5px solid var(--wall);border-radius:10px;background:var(--bg)}
output{min-width:46px;text-align:right}
.pad{display:grid;grid-template:repeat(3,84px)/repeat(3,84px);gap:8px;justify-content:center;margin:12px 0 6px}
.pad button{border-radius:16px;background:var(--acc);color:var(--on);display:grid;place-items:center;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.pad button.held{background:var(--ink);color:var(--bg)}.pad button:disabled{background:none;color:var(--mute);box-shadow:inset 0 0 0 1.5px var(--line)}
.pad .f{grid-area:1/2}.pad .l{grid-area:2/1}.pad .r{grid-area:2/3}.pad .b{grid-area:3/2}
`;

class MovaDockCard extends HTMLElement {
  static getStubConfig() { return { entity_prefix: "mova_v50", theme: "auto" }; }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: "full", rows: 12 }; }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("mova-dock-card: config missing");
    const p = config.entity_prefix || "mova_v50";
    const id = (d, s) => (config.entities && config.entities[s]) || `${d}.${p}${s ? "_" + s : ""}`;
    this._cfg = config;
    this._e = {
      vac: id("vacuum", ""), state: id("sensor", "state"), battery: id("sensor", "battery_level"), charging: id("binary_sensor", "charging_state"), error: id("sensor", "error"), problem: id("binary_sensor", "problem"),
      wash: id("sensor", "self_wash_base_status"), autoEmpty: id("sensor", "auto_empty_status"), task: id("sensor", "task_status"), room: id("sensor", "current_room"), progress: id("sensor", "cleaning_progress"), dryLeft: id("sensor", "drying_left"),
      history: id("sensor", "cleaning_history"), map: id("camera", "map"), mode: id("select", "cleaning_mode"), suction: id("select", "suction_level"), genius: id("select", "cleangenius"), geniusMode: id("select", "cleangenius_mode"),
      btnWash: id("button", "self_clean"), btnDry: id("button", "manual_drying"), btnEmpty: id("button", "start_auto_empty"),
      volume: id("number", "volume"), dnd: id("switch", "dnd"), dndStart: id("text", "dnd_start"), dndEnd: id("text", "dnd_end"), shortcuts: id("sensor", "shortcuts"),
    };
    Object.entries(PARTS).forEach(([k, [, s]]) => { this._e[k] = id("sensor", s); });
    CARE.forEach(([k]) => { this._e[k] = id("sensor", `${k}_left`); this._e[k + "_h"] = id("sensor", `${k}_time_left`); });
    const names = config.room_names || {}, plan = config.plan, area = (b) => (b[2] - b[0]) * (b[3] - b[1]), hide = (config.hide_furniture || []).map(Number);
    this._rooms = plan && Array.isArray(plan.rooms) ? plan.rooms.map((r) => {
      const xs = r.poly.map((p) => p[0]), ys = r.poly.map((p) => p[1]), at = (config.label_points || {})[r.id] || r.label;
      return { id: +r.id, name: names[r.id] || String(r.name ?? "").trim() || `Room ${r.id}`, poly: r.poly, at, wood: [1, 3, 4].includes(+r.material), tile: +r.material === 2, across: +r.direction === 90, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    }).sort((a, b) => area(b.box) - area(a.box)) : [];
    this._b = [0, 1].map((i) => Math.min(...this._rooms.map((r) => r.box[i]))).concat([2, 3].map((i) => Math.max(...this._rooms.map((r) => r.box[i]))));
    this._items = ((plan && plan.furniture) || []).filter((q) => !hide.includes(+q.id)); this._rugs = ((plan && plan.rugs) || []).filter((q) => q.length > 2).map(rugShape); this._doors = (plan && plan.doors) || [];
    this._sel = [];
    if (this._root) this._fit();
  }

  set hass(h) {
    this._hass = h;
    if (!this._root || !this._cfg) return;
    const used = Object.values(this._e).map((k) => h && h.states && h.states[k]), dark = !!(h && h.themes && h.themes.darkMode);
    if (this._used && dark === this._dark && used.every((s, i) => s === this._used[i])) return; // nothing this card shows changed
    this._used = used; this._dark = dark; this._pend = {};
    this._settle(); this._update();
  }
  get hass() { return this._hass; }

  connectedCallback() {
    if (!this._root) this._build();
    this._ro = new ResizeObserver(() => { cancelAnimationFrame(this._raf); this._raf = requestAnimationFrame(() => this._fit()); });
    this._ro.observe(this);
    this._onWin = () => this._fit(); // iPhone toolbars show and hide without resizing the card
    this._onVis = () => { if (document.hidden) this._driveEnd(); };
    window.addEventListener("resize", this._onWin); window.addEventListener("blur", this._onBlur = () => this._driveEnd());
    document.addEventListener("visibilitychange", this._onVis);
    this._fit();
  }
  disconnectedCallback() {
    this._ro.disconnect(); this._driveEnd(); [this._pendT, this._wantT, this._foundT].forEach(clearTimeout);
    window.removeEventListener("resize", this._onWin); window.removeEventListener("blur", this._onBlur);
    document.removeEventListener("visibilitychange", this._onVis);
  }

  // ---------- helpers ----------
  $(s) { return this._root.querySelector(s); }
  st(k) { return (this._hass && this._hass.states && this._hass.states[this._e[k]]) || null; }
  sv(k) { const s = this.st(k); return s ? s.state : undefined; }
  ok(k) { return !BAD.has(this.sv(k)); }
  num(k) { const v = parseFloat(this.sv(k)); return Number.isFinite(v) ? v : null; }
  attr(k, a) { const s = this.st(k); return s && s.attributes ? s.attributes[a] : undefined; }
  get online() { return this.ok("vac"); }
  get robotName() { return this._cfg.name || this.attr("vac", "friendly_name") || "Robot"; }
  _room(id) { return this._rooms.find((r) => r.id === +id); }
  // inside a sentence: "the kitchen", but "Emma’s room" and "Hall 2" as they are written
  _the(id, fallback) { const n = (this._room(id) || {}).name || String(fallback ?? "").trim(); return PLAIN.test(n) ? "the " + n.toLowerCase() : n; }
  // Replace an element's content only when it changed, and keep keyboard focus on the same control.
  _set(el, html) {
    if (el._html === html) return; el._html = html;
    const f = this._root.activeElement, k = f && el.contains(f) && f.dataset.a ? `[data-a="${f.dataset.a}"]${f.dataset.v != null ? `[data-v="${f.dataset.v}"]` : ""}` : null;
    el.innerHTML = html;
    if (k) { const n = el.querySelector(k); if (n) n.focus({ preventScroll: true }); }
  }
  // A second tap is ignored until the robot answers or 5 s pass.
  call(pk, domain, service, data, key) {
    if (!this._hass || !this.online || this._pend[pk]) return false;
    this._pend[pk] = true; clearTimeout(this._pendT); this._pendT = setTimeout(() => { this._pend = {}; this._update(); }, 5000);
    this._send(domain, service, data, key); this._update();
    return true;
  }
  _send(domain, service, data, key = "vac") { // Home Assistant shows its own message when a call fails
    try { const r = this._hass.callService(domain, service, data || {}, { entity_id: this._e[key] }); if (r && r.catch) r.catch((e) => console.warn("mova-dock-card:", e)); } catch (e) { console.warn("mova-dock-card:", e); }
  }
  _cmd(pk, command, params) { return this.call(pk, "vacuum", "send_command", { command, params }); }

  _build() {
    if (!document.getElementById("mova-dock-card-font")) { // a font declared inside a shadow root does not load
      const s = document.createElement("style"); s.id = "mova-dock-card-font";
      s.textContent = `@font-face{font-family:"Atkinson Hyperlegible Next";src:url("${FONT}") format("woff2");font-weight:200 800;font-display:swap}`; document.head.appendChild(s);
    }
    this._pend = {};
    this._root = this.attachShadow({ mode: "open" });
    this._root.innerHTML = `<style>${STYLE}</style><div class="app"><div class="hd"><button class="dk" data-a="sheet" data-v="dock"></button><div><div role="status"><h1></h1><p class="sub"></p></div><div class="bat"></div></div><button class="more" data-a="sheet" data-v="more" aria-label="More">${DOTS}</button></div><div class="map"></div><div class="foot"><div class="hw"></div><div class="act"></div></div><dialog aria-labelledby="t"></dialog></div>`;
    const app = this.$(".app"), dlg = this.$("dialog");
    app.addEventListener("click", (ev) => {
      const f = this._root.activeElement; if (f && f !== ev.target && f.localName === "input") f.blur(); // iPhone leaves the field focused, so its value would not be sent
      if (ev.target === dlg) { const q = dlg.getBoundingClientRect(); if (ev.clientY < q.top || ev.clientY > q.bottom || ev.clientX < q.left || ev.clientX > q.right) dlg.close(); return; }
      const b = ev.target.closest("[data-a]"); if (b && !b.disabled) this._do(b.dataset.a, b.dataset.v);
    });
    app.addEventListener("keydown", (ev) => { const g = ev.target.closest && ev.target.closest("g.rm"); if (g && (ev.key === " " || ev.key === "Enter")) { ev.preventDefault(); this._do("room", g.dataset.v); } });
    dlg.addEventListener("close", () => { this._driveEnd(); this._sheet = null; });
    dlg.addEventListener("input", (ev) => { if (ev.target.type === "range") this.$("output").textContent = ev.target.value; });
    dlg.addEventListener("change", (ev) => { const t = ev.target; if (t.type === "range") this.call("volume", "number", "set_value", { value: +t.value }, "volume"); });
    dlg.addEventListener("focusout", (ev) => { const t = ev.target, k = t.dataset && t.dataset.t; if (k && /^\d\d:\d\d$/.test(t.value) && t.value !== this.sv(k)) this.call(k, "text", "set_value", { value: t.value }, k); });
    this._bindZone(this.$(".map")); this._bindDrive(dlg);
  }

  // ---------- size ----------
  _fit() {
    if (!this._root || !this._cfg) return;
    const app = this.$(".app"), r = this.getBoundingClientRect(), vis = Math.floor(window.innerHeight - r.top);
    // HA gives a panel view 100vh, which on iPhone reaches behind the browser's toolbar.
    if (this._cfg.height) app.style.height = this._cfg.height;
    else if (r.height < 300) app.style.height = "calc(100dvh - var(--header-height, 56px) - env(safe-area-inset-top, 0px))";
    else app.style.height = r.bottom > window.innerHeight + 1 && vis >= 300 ? vis + "px" : "";
    const W = app.clientWidth, H = app.clientHeight, wide = W >= 860 || (W >= 560 && W > H * 1.2);
    app.classList.toggle("wide", wide); app.classList.toggle("slim", W < 350); app.classList.toggle("tall", wide && H >= 640); app.classList.toggle("short", wide && H < 420);
    this._big = W >= 600 && H >= 640;
    app.style.containerType = "size";
    this._update();
  }

  // ---------- state ----------
  _phase() {
    if (!this.online) return "unavailable";
    const vac = this.sv("vac"), st = this.sv("state"), wash = this.sv("wash"), ae = this.sv("autoEmpty");
    if (vac === "error" || st === "error" || (this.sv("problem") === "on" && this.attr("problem", "type") === "error")) return "error";
    if (wash === "washing" || st === "washing") return "washing";
    if (wash === "drying" || st === "drying") return "drying";
    if (st === "washing_paused" || wash === "paused") return "wash_paused";
    if (ae === "active" || st === "auto_emptying" || st === "emptying") return "emptying";
    if (st === "remote_control") return "remote"; // HA shows the vacuum as cleaning while it is driven by hand
    return ["cleaning", "paused", "returning", "docked"].includes(vac) ? vac : "idle";
  }
  _parts() {
    const o = {};
    for (const k in PARTS) { const s = this.sv(k); o[k] = !this.online || BAD.has(s) ? "–" : PARTS[k][2][s] || cap(s); }
    return o;
  }
  _live() { return ["cleaning", "paused", "returning", "washing", "wash_paused", "remote", "error"].includes(this._ph) && (this._open || !["washing", "error"].includes(this._ph)); }
  _text(ph, k) {
    const name = this.robotName, fix = ["dirty", "clean", "bag"].filter((p) => isBad(k[p])), done = this._done, total = this._total;
    const rooms = done && total ? (done.length >= total ? `All ${total} rooms done` : `${done.length} of ${total} rooms done`) : this._open && this.ok("progress") ? `${Math.round(this.num("progress"))}% done` : "";
    const one = fix.length === 1 && (FIX[`${fix[0]} ${k[fix[0]]}`] || [`Check the ${PARTS[fix[0]][0].toLowerCase()}`, k[fix[0]]]);
    const problem = !fix.length ? null : one || [`${COUNT[fix.length]} things to fix`, cap(fix.map((p) => PARTS[p][0].toLowerCase()).join(" and ").replace(" and ", fix.length > 2 ? ", " : " and "))];
    const where = this.ok("room") ? this._the(this.attr("room", "room_id"), this.attr("room", "room_name")) : "";
    switch (ph) {
      case "unavailable": return [`Can’t reach ${name}`, `Check ${name}’s power and Wi-Fi`, 1];
      case "error": return [`${name} needs help`, this.attr("error", "description") || cap(this.sv("error")), 1];
      case "washing": return ["Washing the mops", problem ? problem[0] : rooms];
      case "wash_paused": return problem ? [...problem, 1] : ["Mop wash paused", rooms];
      case "drying": { const m = this.num("dryLeft"), h = Math.floor(m / 60); return ["Drying the mops", problem ? problem[0] : m ? `${h ? h + " hr" : ""}${h && m % 60 ? " " : ""}${m % 60 ? Math.round(m % 60) + " min" : ""} left` : ""]; }
      case "emptying": return ["Emptying the bin", rooms];
      case "remote": return [`Driving ${name}`, ""];
      case "cleaning": return [where ? `Cleaning ${where}` : "Cleaning", problem ? problem[0] : rooms];
      case "paused": return problem ? [...problem, 1] : ["Paused", [where && `In ${where}`, rooms].filter(Boolean).join(", ")];
      case "returning": return ["Heading back to the dock", rooms];
    }
    if (problem) return [...problem, 1];
    if (k.mops === "Off") return ["Mops are off", `${name} can vacuum but not mop`];
    const charging = this.sv("charging") === "on" && this.num("battery") < 100;
    const note = k.soap === "Low" ? "Refill the detergent soon" : this.sv("problem") === "on" && this.attr("error", "description") !== "No error" ? this.attr("error", "description") : "";
    if (ph === "idle") return ["Ready to clean", note || `${name} is off the dock`];
    return charging ? ["Charging", note || "You can still start a clean"] : ["Ready to clean", note || this._last()];
  }
  _last() {
    const h = this.st("history"), r = Object.values((h && h.attributes) || {}).filter((v) => v && typeof v === "object" && v.timestamp).sort((a, b) => b.timestamp - a.timestamp)[0];
    if (!r) return "";
    const d = new Date(r.timestamp * 1000), day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((day(new Date()) - day(d)) / 864e5);
    const when = n <= 0 ? "today" : n === 1 ? "yesterday" : n < 7 ? d.toLocaleDateString("en-US", { weekday: "long" }) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const m2 = parseFloat(r.cleaned_area), units = this._hass.config && this._hass.config.unit_system, ft = units && units.length === "mi";
    return `Last cleaned ${when}${m2 ? `, ${ft ? Math.round(m2 * 10.7639) + " sq ft" : Math.round(m2) + " m²"}` : ""}`;
  }

  // ---------- how to clean ----------
  // CleanGenius locks mode and suction, so a manual mode first turns it off and then waits for the mode to unlock.
  _modeNow() {
    if (this._want) return this._want.mode;
    if (this.ok("genius") && this.sv("genius") !== "off") return "auto";
    return MODES.some((m) => m[0] === this.sv("mode")) ? this.sv("mode") : null;
  }
  _setMode(m) {
    if (m === this._modeNow() || !this.online) return;
    this._want = { mode: m }; clearTimeout(this._wantT); this._wantT = setTimeout(() => { this._want = null; this._update(); }, 15000);
    if (m === "auto") this._send("select", "select_option", { option: "routine_cleaning" }, "genius");
    else if (this.ok("genius") && this.sv("genius") !== "off") this._send("select", "select_option", { option: "off" }, "genius");
    this._settle(); this._update();
  }
  _settle() {
    const w = this._want; if (!w) return;
    const auto = this.ok("genius") && this.sv("genius") !== "off";
    if (w.mode === "auto" ? auto : !auto && this.sv("mode") === w.mode) { this._want = null; clearTimeout(this._wantT); }
    else if (w.mode !== "auto" && !auto && this.ok("mode") && !w.sent) { w.sent = true; this._send("select", "select_option", { option: w.mode }, "mode"); }
  }
  _modeText() {
    const m = this._modeNow(), label = (MODES.find((x) => x[0] === m) || [])[1];
    if (m === "auto") return [this.sv("geniusMode") === "mop_after_vacuum" ? "Vacuum first, then mop" : "Vacuum and mop", `${this.robotName} decides the settings`];
    const s = SUCTION.find((x) => x[0] === this.sv("suction"));
    return [label || "How to clean", m === "mopping" ? "" : s ? `${s[1]} suction` : ""];
  }

  // ---------- drawing ----------
  _update() {
    if (!this._root || !this._cfg || !this._hass) return;
    const app = this.$(".app"), ph = this._ph = this._phase(), k = this._parts(), t = this._cfg.theme;
    app.classList.toggle("dark", t === "dark" || t === "evening" || (t !== "light" && t !== "day" && !!(this._hass.themes && this._hass.themes.darkMode)));
    const done = this.attr("map", "completed_segments"), left = this.attr("map", "pending_segments"), task = this.sv("task");
    this._open = Array.isArray(done) || (!BAD.has(task) && task !== "completed");
    this._done = Array.isArray(done) ? done.map(Number) : null;
    this._now = ph === "cleaning" && this.ok("room") ? +this.attr("room", "room_id") : null;
    if (this._done && this._now) this._done = this._done.filter((i) => i !== this._now);
    this._total = this._done ? new Set([...this._done, ...(left || []).map(Number), ...(this._now ? [this._now] : [])]).size : 0;
    const home = ["docked", "washing", "drying", "emptying", "wash_paused", "unavailable"].includes(ph); this._home = home;
    if (this._live() || !this.online) { this._sel = []; this._zoning = false; }

    const [h, sub, bad] = this._zoning ? ["Draw a box", "Drag across the map"] : this._text(ph, k), dk = this.$(".dk"), b = this.num("battery"), charging = this.sv("charging") === "on" && b < 100;
    app.classList.toggle("bad", !!bad);
    const h1 = this.$("h1"), p = this.$(".sub"); if (h1.textContent !== h) h1.textContent = h; if (p.textContent !== sub) p.textContent = sub;
    this._set(dk, dockSvg(k, home, ph)); dk.setAttribute("aria-label", "Dock. " + Object.keys(PARTS).map((x) => `${PARTS[x][0]} ${k[x] === "–" ? "not known" : k[x]}`).join(", "));
    const bat = this.$(".bat"); bat.classList.toggle("low", b != null && b < 20 && !charging);
    this._set(bat, b == null || !this.online ? "" : `<i><b style="width:${b}%"></b></i>Battery ${Math.round(b)}%${charging ? BOLT : ""}`);
    const [m, ms] = this._modeText();
    this._set(this.$(".hw"), this._zoning ? "" : `<button class="how" data-a="sheet" data-v="how"${this.online ? "" : " disabled"}><span><strong>${m}</strong>${ms ? `<small>${esc(ms)}</small>` : ""}</span>${CHEV}</button>`);
    this._set(this.$(".act"), this._actions(ph, k));
    this._map(); // last, because the buttons above decide how much room it gets
    this._drawSheet();
  }
  _actions(ph, k) {
    const b = (cls, a, v, label, off) => `<button class="${cls}${this._pend[v || a] ? " busy" : ""}" data-a="${a}"${v ? ` data-v="${v}"` : ""}${off ? " disabled" : ""}>${label}</button>`;
    if (this._zoning) return b("go", "zone", "", "Clean this area", !this._zone) + b("two", "unzone", "", "Cancel");
    const dock = b("two", "vac", "return_to_base", "Send to dock"), end = this._open ? b("two", "vac", "stop", "End cleaning") : "";
    if (ph === "cleaning") return b("go", "vac", "pause", "Pause") + dock;
    if (ph === "returning") return b("go", "vac", "pause", "Pause");
    if (ph === "washing") return b("go", "vac", "pause", "Pause") + end;
    if (ph === "paused") return b("go", "vac", "start", "Resume") + dock;
    if (ph === "wash_paused") return b("go", "vac", "start", "Resume") + end;
    if (ph === "error") return b("go", "vac", "start", "Try again") + dock;
    if (ph === "remote") return dock;
    const n = this._sel.length, dry = this._modeNow() === "sweeping";
    const blocked = k.bag === "Out" || (!dry && (k.dirty === "Check" || k.clean === "Out"));
    const label = !n || n === this._rooms.length ? "Clean the whole house" : n === 1 ? `Clean ${esc(this._the(this._sel[0]))}` : `Clean ${n} rooms`;
    return b("go", "clean", "", label, !this.online || blocked || ph === "emptying" || !!this._want) + (ph === "idle" ? dock : "");
  }

  // ---------- map ----------
  _map() {
    const el = this.$(".map"), W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
    el.classList.toggle("zone", !!this._zoning);
    if (!this._rooms.length) return this._set(el, "<p>Add your floor plan as plan: in this card’s settings. The README shows how.</p>");
    const ids = (a) => a.map(Number).sort((x, y) => x - y).join(), rooms = this.attr("map", "rooms"), mid = this.attr("map", "map_id");
    if ((mid != null && String(mid) !== String(this._cfg.plan.map_id)) || (rooms && typeof rooms === "object" && ids(Object.keys(rooms)) !== ids(this._rooms.map((r) => r.id)))) return this._set(el, `<p>${esc(this.robotName)}’s map has changed. Export the plan again (see the README) to choose rooms here.</p>`);
    const [x0, y0, x1, y1] = this._b, m = 12, bw = x1 - x0, bh = y1 - y0, fit = (w, h) => Math.min((W - m) / w, (H - m) / h);
    const rot = this._rot = fit(bh, bw) > fit(bw, bh) * 1.05, s = rot ? fit(bh, bw) : fit(bw, bh), ox = (W - (rot ? bh : bw) * s) / 2, oy = (H - (rot ? bw : bh) * s) / 2; // a wide plan on a phone gets a quarter turn to the left
    this._P = (x, y) => (rot ? [ox + (y1 - y) * s, oy + (x1 - x) * s] : [ox + (x - x0) * s, oy + (y1 - y) * s]);
    this._U = (px, py) => (rot ? [x1 - (py - oy) / s, y1 - (px - ox) / s] : [(px - ox) / s + x0, y1 - (py - oy) / s]);
    const P = this._P, B = (b) => { const [p, q] = [P(b[0], b[1]), P(b[2], b[3])]; return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; }; // B: a box in map mm as left, top, right, bottom in px
    const live = this._live(), off = live || this._zoning || !this.online, F = this._big ? 17 : 13, LH = F * 1.16, f = n1;
    const items = this._items.map((q) => ({ q, b: B([q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2]) }));
    const mats = this._rugs.map((g) => g.map((p) => P(...p)));
    let o = `<svg width="${W}" height="${H}" role="group" aria-label="Rooms"><defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="var(--panel)"/><rect width="3.5" height="8" fill="var(--soft)"/></pattern><pattern id="rug" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.5" cy="2.5" r=".8" fill="var(--fur)"/></pattern></defs>`;
    const ch = this._cfg.plan.charger, deg = ((ch && ch.a) || 0) + (rot ? 90 : 0), turn = deg * Math.PI / 180, pos = this.attr("map", "vacuum_position"), c = ch && P(ch.x, ch.y), at = !this.online ? null : this._home ? c && [c[0] + 4 * Math.cos(turn), c[1] - 4 * Math.sin(turn)] : pos && Number.isFinite(+pos.x) ? P(+pos.x, +pos.y) : null;
    ruler.font = `650 ${F}px "Atkinson Hyperlegible Next", system-ui, sans-serif`;
    const wide = (a) => Math.max(...a.map((t) => ruler.measureText(t).width));
    for (const r of this._rooms) {
      const done = live && !!this._done && this._done.includes(r.id), now = this._now === r.id, sel = this._sel.includes(r.id), mark = done || sel, px = r.poly.map((p) => P(p[0], p[1])), b = B(r.box);
      let [lx, ly] = P(...(r.at || [(r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2]));
      const rw = b[2] - b[0], rh = b[3] - b[1], tight = rw < F * 4.6 || rh < F * 4.6;
      const lines = wide([r.name]) > rw - 8 && !/ \d$/.test(r.name) ? r.name.split(" ") : [r.name], up = (lines.length - 1) * LH / 2, w = wide(lines), turned = w > rw - 6 && rh > rw, row = mark && tight && !turned && rw > w + 40; // row: the tick goes beside the name
      if (turned) { lx = (b[0] + b[2]) / 2; ly = (b[1] + b[3]) / 2; }
      else {
        const [l, e] = span(px, lx, ly); if (e - l < w + 10) lx = (l + e) / 2; else if (Number.isFinite(e - l)) lx = Math.max(l + w / 2 + 5, Math.min(e - w / 2 - 5, lx)); // clear of the walls
        if (at && !mark && Math.abs(at[0] - lx) < w / 2 + 13 && Math.abs(at[1] - ly) < up + F / 2 + 13) { const d = up + F / 2 + 17; ly = at[1] + (at[1] + d + up + F / 2 < b[3] ? d : -d); } // clear of the robot
        [lx, ly] = this._place([lx, ly], w / 2 + 3 + (row ? 12 : 0), up + F * .6 + (mark && !tight ? 12 : 0), px, b, items, at);
      }
      const things = items.filter(({ q }) => inside(r.poly, q.x, q.y)).map(({ q }) => { const a = +q.angle || 0, side = a % 180 !== 0, [p, h] = side ? [q.h, q.w] : [q.w, q.h]; return `<g class="fur" transform="translate(${P(q.x, q.y).map(f)}) rotate(${a - (rot ? 90 : 0)})">${piece(+q.type || (/dining/i.test(q.name) ? 6 : 0), p * s, h * s)}</g>`; }).join("");
      const grain = r.wood || r.tile ? `<path class="grain" d="${floorLines(r.wood, r.across !== rot, b, s)}"/>` : "";
      const rugs = mats.map((g) => crop(g, [b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3])).filter((g) => g.length > 2).map((g) => `<path class="rug" d="${outline(g)}"/>`).join("");
      o += `<g class="rm${r.wood ? " wood" : r.tile ? " tile" : ""}${sel ? " sel" : ""}${done ? " done" : ""}${now ? " now" : ""}"${off ? "" : ` tabindex="0" role="checkbox" aria-checked="${sel}" data-a="room" data-v="${r.id}"`} aria-label="${esc(r.name)}"><path class="wall" d="${outline(px)}"/>`;
      if (grain || rugs) o += `<clipPath id="r${r.id}"><path d="${outline(px)}"/></clipPath><g clip-path="url(#r${r.id})">${grain}${rugs}</g>`;
      o += `<path class="edge" d="${outline(px)}"/>${things}`;
      if (!mark || !tight || row) o += lines.map((t, i) => `<text font-size="${F}" x="${f(lx + (row ? 12 : 0))}" y="${f(ly + F * .35 - up + i * LH + (mark && !row ? 12 : 0))}"${turned ? ` transform="rotate(-90 ${f(lx)} ${f(ly)})"` : ""}>${esc(t)}</text>`).join("");
      if (mark) { const gap = tight ? 0 : up + 8, cx = lx - (row ? w / 2 + 2 : turned ? gap : 0), cy = ly - (turned ? 0 : gap); o += `<circle class="dot" cx="${f(cx)}" cy="${f(cy)}" r="9"/><path class="tick" transform="translate(${f(cx - 7)} ${f(cy - 7)})" d="${TICK}"/>`; }
      o += "</g>";
    }
    for (const d of this._doors) { // an opening in the wall, with a short line at each end
      const [p, q] = [P(d[0], d[1]), P(d[2], d[3])], up = Math.abs(p[0] - q[0]) < 1;
      o += `<path class="gap" d="M${p.map(f)}L${q.map(f)}"/>` + [p, q].map(([x, y]) => `<path class="jamb" d="${up ? `M${f(x - 3)} ${f(y)}h6` : `M${f(x)} ${f(y - 3)}v6`}"/>`).join("");
    }
    if (c) o += `<g transform="translate(${c.map(f)}) rotate(${-deg})"><rect x="-6" y="-10" width="12" height="20" rx="3" fill="var(--gold)" stroke="var(--wall)" stroke-width="2"/></g>`;
    if (at) o += `<g transform="translate(${at.map(f)})"><circle r="11" fill="#FBFDFD" stroke="#15282F" stroke-width="2.5"/><circle r="4" fill="#CDB68E" stroke="#15282F" stroke-width="1.5"/></g>`;
    if (this._zoning && this._zone) { const z = B(this._zone); o += `<rect class="box" x="${f(z[0])}" y="${f(z[1])}" width="${f(z[2] - z[0])}" height="${f(z[3] - z[1])}"/>`; }
    this._set(el, o + "</svg>");
  }
  // The spot for a room's name nearest to where it should be, off the furniture and the robot. hw and hh are half its size.
  _place([x0, y0], hw, hh, px, b, items, at) {
    const over = (x, y) => items.reduce((t, { b: q }) => t + Math.max(0, Math.min(x + hw, q[2]) - Math.max(x - hw, q[0])) * Math.max(0, Math.min(y + hh, q[3]) - Math.max(y - hh, q[1])), 0) * 3 + (at && Math.abs(at[0] - x) < hw + 11 && Math.abs(at[1] - y) < hh + 11 ? 4000 : 0);
    let best = [over(x0, y0), x0, y0]; if (!best[0]) return [x0, y0];
    const mid = (b[0] + b[2]) / 2; // tried even when the name only just fits
    for (let x = Math.min(mid, b[0] + hw + 3); x <= Math.max(mid, b[2] - hw - 3); x += 4) for (let y = b[1] + hh + 4; y <= b[3] - hh - 4; y += 4) {
      const far = Math.hypot(x - x0, y - y0); if (far >= best[0]) continue;
      const cost = far + over(x, y); if (cost < best[0] && [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, j]) => inside(px, x + i * hw, y + j * hh))) best = [cost, x, y];
    }
    return best.slice(1);
  }
  _bindZone(el) {
    const at = (ev) => { const r = el.getBoundingClientRect(), [x, y] = this._U(ev.clientX - r.left, ev.clientY - r.top), [a, b, c, d] = this._b; return [Math.max(a, Math.min(c, x)), Math.max(b, Math.min(d, y))]; };
    let from = null;
    el.addEventListener("pointerdown", (ev) => { if (!this._zoning || !this._U || from) return; ev.preventDefault(); el.setPointerCapture(ev.pointerId); from = at(ev); });
    el.addEventListener("pointermove", (ev) => {
      if (!from || !this._zoning) return;
      const to = at(ev), z = [Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.max(from[0], to[0]), Math.max(from[1], to[1])].map(Math.round);
      this._zone = z[2] - z[0] >= 400 && z[3] - z[1] >= 400 ? z : null; // smaller than the robot itself
      this._update();
    });
    ["pointerup", "pointercancel"].forEach((e) => el.addEventListener(e, () => { from = null; }));
  }

  // ---------- taps ----------
  _do(a, v) {
    if (a === "sheet") return this._openSheet(v);
    if (a === "close") return this.$("dialog").close();
    if (a === "vac") return this.call(v, "vacuum", v);
    if (a === "room") { const i = +v, n = this._sel.indexOf(i); if (this._live() || this._zoning) return; n >= 0 ? this._sel.splice(n, 1) : this._sel.push(i); return this._update(); }
    if (a === "clean") { const all = !this._sel.length || this._sel.length === this._rooms.length; if (all ? this.call("clean", "vacuum", "start") : this._cmd("clean", "clean_segment", { segments: this._sel.slice() })) { this._sel = []; this._update(); } return; }
    if (a === "area") { this.$("dialog").close(); this._sel = []; this._zone = null; this._zoning = true; return this._update(); }
    if (a === "zone") { if (this._zone && this._cmd("zone", "clean_zone", { zones: [this._zone] })) { this._zoning = false; this._zone = null; this._update(); } return; }
    if (a === "unzone") { this._zoning = false; this._zone = null; return this._update(); }
    if (a === "edit") return this._leave(this._cfg.map_editor);
    if (a === "mode") return this._setMode(v);
    if (a === "suction") return this.call("suction", "select", "select_option", { option: v }, "suction");
    if (a === "press") return this.call(v, "button", "press", {}, v);
    if (a === "dnd") return this.call("dnd", "switch", this.sv("dnd") === "on" ? "turn_off" : "turn_on", {}, "dnd");
    if (a === "run") { if (this._cmd("run" + v, "start_shortcut", { id: +v })) this.$("dialog").close(); return; }
    if (a === "find" && this.call("find", "vacuum", "locate")) { this._found = true; clearTimeout(this._foundT); this._foundT = setTimeout(() => { this._found = false; this._update(); }, 6000); this._update(); }
  }

  _leave(to) { // a page of Home Assistant opens in place, any other address in a new tab
    this.$("dialog").close();
    if (/^https?:/.test(to)) window.open(to, "_blank", "noopener");
    else { history.pushState(null, "", to); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
  }

  // ---------- sheets ----------
  _openSheet(name) { const d = this.$("dialog"); this._driveEnd(); this._sheet = name; d._html = null; this._drawSheet(true); if (!d.open) d.showModal(); d.scrollTop = 0; }
  _drawSheet(force) {
    if (!this._sheet) return;
    const d = this.$("dialog"), f = this._root.activeElement;
    if (!force && (this._drive || (f && d.contains(f) && f.localName === "input"))) return; // never redraw under a finger
    const [title, body] = this["_s_" + this._sheet]();
    this._set(d, `<h2><span id="t">${title}</span><button data-a="close">Done</button></h2>${body}`);
  }
  _soonest() { return CARE.map(([k, n]) => ({ n, p: this.num(k), h: this.num(k + "_h") })).sort((a, b) => (a.h ?? 1e9) - (b.h ?? 1e9)); }
  _careRow({ n, p, h }) { return `<div class="row"><span>${n}</span>${h == null ? "–" : h <= 0 || (p != null && p <= 0) ? '<b class="warn">! Now</b>' : `in ${Math.round(h)} cleaning hours`}</div>`; }
  _s_how() {
    const m = this._modeNow(), live = !this.online, on = !m || m === "auto" ? null : this.sv("suction");
    return ["How to clean", `<div role="radiogroup" aria-labelledby="t">${MODES.map(([k, n]) => `<button class="row${this._want && this._want.mode === k ? " busy" : ""}" data-a="mode" data-v="${k}" role="radio" aria-checked="${m === k}"${live ? " disabled" : ""}><i class="rad"></i><span>${k === "auto" ? `${esc(this.robotName)} decides<small>CleanGenius</small>` : n}</span></button>`).join("")}</div>`
      + (m && m !== "auto" && m !== "mopping" ? `<h3 id="su">Suction</h3><div class="trio" role="radiogroup" aria-labelledby="su">${SUCTION.map(([k, n]) => `<button data-a="suction" data-v="${k}" role="radio" aria-checked="${on === k}"${this.ok("suction") ? "" : " disabled"}>${n}</button>`).join("")}</div>` : "")];
  }
  _s_dock() {
    const k = this._parts(), ph = this._ph, away = !this._home;
    const b = (key, label, off) => `<button data-a="press" data-v="${key}"${this._pend[key] ? ' class="busy"' : ""}${!this.online || away || off || !this.st(key) || this.sv(key) === "unavailable" ? " disabled" : ""}>${label}</button>`; // a button never pressed reads "unknown"
    return ["Dock", `<div class="trio">${b("btnWash", ph === "washing" ? "Pause wash" : ph === "wash_paused" ? "Resume wash" : "Wash mops")}${b("btnDry", ph === "drying" ? "Stop drying" : "Dry mops")}${b("btnEmpty", ph === "emptying" ? "Emptying" : "Empty bin", ph === "emptying")}</div>`
      + Object.keys(PARTS).map((p) => `<div class="row"><span>${PARTS[p][0]}</span>${isBad(k[p]) && !(p === "soap" && k[p] === "Off") ? `<b class="warn">! ${esc(k[p])}</b>` : esc(k[p])}</div>`).join("") + this._careRow(this._soonest()[0])];
  }
  _s_more() {
    const off = this.online ? "" : " disabled", list = this.attr("shortcuts", "shortcuts") || [], busy = this._live();
    const go = (v, n) => `<button class="row" data-a="sheet" data-v="${v}"><span>${n}</span>${CHEV}</button>`, name = esc(this.robotName);
    return ["More", list.map((s) => `<button class="row" data-a="run" data-v="${+s.id}"${off}><span>${esc(s.name || `Shortcut ${s.id}`)}</span></button>`).join("")
      + `<button class="row" data-a="area"${busy || !this._rooms.length ? " disabled" : off}><span>Clean an area</span></button><button class="row" data-a="find"${off}><span>${this._found ? `Listen for ${name}` : `Find ${name}`}</span></button>`
      + go("drive", `Drive ${name}`) + go("sound", "Sound and quiet hours") + go("care", "Parts and upkeep")
      + (/^(https?:\/\/|\/(?!\/))/.test(this._cfg.map_editor) ? `<button class="row" data-a="edit"><span>Edit map<small>Opens MOVA Local</small></span>${CHEV}</button>` : "")];
  }
  _s_care() { return ["Parts and upkeep", this._soonest().map((c) => this._careRow(c)).join("")]; }
  _s_sound() {
    const v = this.num("volume"), on = this.sv("dnd") === "on", t = (k, n) => `<label class="row"><span>${n}</span><input type="time" data-t="${k}" value="${this.ok(k) ? esc(this.sv(k)) : ""}"></label>`;
    return ["Sound and quiet hours", `<label class="row">Volume<input type="range" min="0" max="100" step="5" value="${v ?? 0}"${v == null ? " disabled" : ""}><output>${v == null ? "–" : Math.round(v)}</output></label><button class="row${this._pend.dnd ? " busy" : ""}" data-a="dnd" role="switch" aria-checked="${on}"${this.ok("dnd") ? "" : " disabled"}><span>Quiet hours</span><i class="sw"></i></button>${on ? t("dndStart", "From") + t("dndEnd", "Until") : ""}`];
  }
  _s_drive() {
    const why = !this.online ? "Can’t reach " + this.robotName : { washing: "Not while the mops are washing", drying: "Not while the mops are drying", error: `${this.robotName} needs help first` }[this._ph];
    return [`Drive ${esc(this.robotName)}`, (why ? `<p>${esc(why)}</p>` : "") + `<div class="pad">${Object.entries(PAD).map(([k, [n, d]]) => `<button class="${k}" data-d="${k}" aria-label="${n}"${why ? " disabled" : ""}>${stroke(d, 28)}</button>`).join("")}</div>`];
  }

  // ---------- driving: hold a button to move; letting go sends one stop ----------
  _bindDrive(d) {
    const pad = (ev) => { const b = ev.target.closest && ev.target.closest("[data-d]"); return b && !b.disabled ? b : null; };
    d.addEventListener("pointerdown", (ev) => { const b = pad(ev); if (!b || this._drive || ev.button) return; ev.preventDefault(); b.focus({ preventScroll: true }); b.setPointerCapture(ev.pointerId); this._driveStart(b, ev.pointerId); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((e) => d.addEventListener(e, (ev) => { if (this._drive && this._drive.id === ev.pointerId) this._driveEnd(); }));
    d.addEventListener("keydown", (ev) => { const b = pad(ev); if (b && (ev.key === " " || ev.key === "Enter")) { ev.preventDefault(); if (!ev.repeat && !this._drive) this._driveStart(b, "key"); } });
    d.addEventListener("keyup", () => { if (this._drive && this._drive.id === "key") this._driveEnd(); });
    d.addEventListener("focusout", () => { if (this._drive && this._drive.id === "key") this._driveEnd(); });
    d.addEventListener("contextmenu", (ev) => { if (pad(ev)) ev.preventDefault(); });
  }
  _step(rotation, velocity) { if (this._hass && this.online) this._send("vacuum", "send_command", { command: "remote_control_move_step", params: { rotation, velocity } }); }
  _driveStart(b, id) {
    const [, , rotation, velocity] = PAD[b.dataset.d], step = () => {
      if (["washing", "drying", "error", "unavailable"].includes(this._phase())) return this._driveEnd();
      this._step(rotation, velocity);
    };
    b.classList.add("held"); this._drive = { id, b, t: setInterval(step, 250) }; step();
  }
  _driveEnd() {
    const v = this._drive; if (!v) return;
    this._drive = null; clearInterval(v.t); v.b.classList.remove("held"); this._step(0, 0); this._drawSheet();
  }
}

if (!customElements.get("mova-dock-card")) {
  customElements.define("mova-dock-card", MovaDockCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "mova-dock-card", name: "MOVA dock card", description: "The dock and its tanks, the floor plan and one main button.", preview: false });
  console.info(`MOVA-DOCK-CARD ${VERSION}`);
}
