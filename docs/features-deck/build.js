// Kanthast deck: one studio, three audiences. Build:
//   NODE_PATH=<node_modules with pptxgenjs> node build.js && python3 anim.py
//   MUTE=1 node build.js && DECK=Kanthast-Features-Muted.pptx python3 anim.py   (lesson and viva sound off)
// School demos were recorded from the School app on a throwaway database with demo students.
// Professional screens are drawn from slide shapes; the Corporate sample is a coded animation.
const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");

const A = (f) => path.join(__dirname, "assets", f);
const V = (f) => path.join(__dirname, "media", f);
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(f).toString("base64");
const MUTE = process.env.MUTE === "1";

const W = 13.333, H = 7.5, FONT = "Montserrat";
const INK = "0B1233", SLATE = "4A5577", MUTED = "8D97B5", LINE = "E2E6F2", WHITE = "FFFFFF", SOFT = "C8D0EA", NIGHT = "0A0D26", PANEL = "151B47";
const BLUE = "1D4ED8", MARIGOLD = "F2A007", GREEN = "0E9F76";
const P = {
  sc: { name: "School", c: MARIGOLD, ink: "8A4B05", tint: "FFF4DC", light: "FFC94D", on: INK, g: ["8A5A06", "2A1E14"] },
  pr: { name: "Professional", c: "12A386", ink: "0B6B58", tint: "E3F8F1", light: "6BE3C6", on: WHITE, g: ["0B7564", "0B2A3A"] },
  co: { name: "Corporate", c: "EF5B6E", ink: "A02745", tint: "FDECEF", light: "FF9AA8", on: WHITE, g: ["A3304C", "2A1530"] },
  bl: { name: "Kanthast", c: BLUE, ink: BLUE, tint: "E8EEFD", light: "8FB0FF", on: WHITE },
};
const KEYS = ["sc", "pr", "co"];
const TOTAL = 17;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };
pres.title = "Kanthast";
pres.author = "Aconic Technologies";
pres.company = "Aconic Technologies";

// ───── layouts: soft gradient backgrounds, a deck progress track in the footer
const title = (color) => ({ placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.9, w: 12.13, h: 0.8, fontFace: FONT, fontSize: 28, bold: true, color, align: "left", valign: "middle", margin: 0 }, text: "" } });
const foot = (aconic, ratio, color, track) => [
  { image: { path: A("logo.png"), x: 0.6, y: 7.05, w: 0.22, h: 0.22 } },
  { text: { text: "kanthast.com", options: { x: 0.9, y: 7.03, w: 2, h: 0.26, fontFace: FONT, fontSize: 9, color, margin: 0, valign: "middle" } } },
  { rect: { x: 5.2, y: 7.14, w: 2.93, h: 0.04, fill: { color: track } } },
  { text: { text: "A product of", options: { x: 9.5, y: 7.03, w: 1.9, h: 0.26, fontFace: FONT, fontSize: 9, color, align: "right", margin: 0, valign: "middle" } } },
  { image: { path: A(aconic), x: 12.73 - 0.22 * ratio, y: 7.05, w: 0.22 * ratio, h: 0.22 } },
];
pres.defineSlideMaster({ title: "LIGHT", background: { path: A("bg-light.jpg") }, objects: [title(INK), ...foot("aconic-light.png", 640 / 169, SLATE, LINE)] });
pres.defineSlideMaster({ title: "DARK", background: { path: A("bg-dark.jpg") }, objects: [title(WHITE), ...foot("aconic-dark.png", 1290 / 265, MUTED, "2A3266")] });
pres.defineSlideMaster({ title: "STAGE", background: { color: NIGHT }, objects: [] });

// ───── slide + animation bookkeeping (see anim.py)
const spec = [];
let s, cur, group, n;
function slide(master, section, tr, notes) {
  s = pres.addSlide({ masterName: master, sectionTitle: section });
  cur = { tr, steps: [], loops: [], grad: {}, video: null };
  spec.push(cur); group = null; n = 0;
  s.addNotes(notes);
  // the deck's own playhead: one knob that travels along the footer track from slide to slide
  if (master !== "STAGE") { still(); dot(5.2 + 2.93 * (spec.length - 1) / (TOTAL - 1), 7.16, 0.16, master === "DARK" ? MARIGOLD : BLUE, { name: "!!prog", line: WHITE, lw: 1.5 }); }
}
const anim = (fx, at, dur = 600) => { group = { fx, at, dur, names: [] }; cur.steps.push(group); };
const still = () => { group = null; };
function nm(fixed) {
  const name = fixed || `o${spec.length}-${++n}`;
  if (group) group.names.push(name);
  return name;
}
function box(x, y, w, h, o = {}) {
  const name = nm(o.name);
  const opt = { objectName: name, x, y, w, h, fill: o.fill ? { color: o.fill, transparency: o.alpha || 0 } : { color: WHITE, transparency: 100 } };
  if (o.line) opt.line = { color: o.line, width: o.lw || 0.75, transparency: o.lineAlpha || 0 };
  if (o.rotate) opt.rotate = o.rotate;
  let type = o.type || "rect";
  if (o.r !== undefined) { type = "roundRect"; opt.rectRadius = o.r; }
  if (o.shadow) opt.shadow = { type: "outer", color: "1A2050", opacity: 0.14, blur: 22, offset: 6, angle: 90 };
  s.addShape(type, opt);
  if (o.grad) cur.grad[name] = o.grad;
  return name;
}
const dot = (cx, cy, d, color, o = {}) => box(cx - d / 2, cy - d / 2, d, d, { type: "ellipse", fill: color, ...o });
function tx(text, x, y, w, h, o = {}) {
  const { name, size = 13, color = SLATE, ...rest } = o;
  const objectName = nm(name);
  s.addText(text, { objectName, x, y, w, h, fontFace: FONT, fontSize: size, color, margin: 0, isTextBox: true, valign: "top", ...rest });
  return objectName;
}
const img = (file, x, y, w, h, alt, o = {}) => s.addImage({ objectName: nm(o.name), path: A(file), x, y, w, h, altText: alt });
function packet(x, y, dx, dy, color, at, dur = 3200, d = 0.15, name) {
  anim("fade", at, 200);
  const nmd = dot(x, y, d, color, { line: WHITE, lw: 1.5, name });
  still();
  cur.loops.push({ name: nmd, kind: "path", path: `M 0 0 L ${(dx / W).toFixed(4)} ${(dy / H).toFixed(4)} E`, at: at + 200, dur });
}
function orbit(cx, cy, r, d, color, dur, at, deg) {
  const t = deg * Math.PI / 180, k = 0.5523;
  const rot = (x, y) => [r * (x * Math.cos(t) - y * Math.sin(t)), r * (x * Math.sin(t) + y * Math.cos(t))];
  const [sx, sy] = rot(1, 0);
  anim("fade", at, 400);
  const name = dot(cx + sx, cy + sy, d, color);
  still();
  const f = ([x, y]) => { const [px, py] = rot(x, y); return `${((px - sx) / W).toFixed(4)} ${((py - sy) / H).toFixed(4)}`; };
  const q = [[[1, k], [k, 1], [0, 1]], [[-k, 1], [-1, k], [-1, 0]], [[-1, -k], [-k, -1], [0, -1]], [[k, -1], [1, -k], [1, 0]]];
  cur.loops.push({ name, kind: "orbit", path: "M 0 0 " + q.map((c) => "C " + c.map(f).join(" ")).join(" ") + " E", at: at + 100, dur });
}
function video(file, x, y, w, h, at, loop, mute = true) {
  s.addMedia({ type: "video", path: V(file + ".mp4"), cover: b64(V(file + ".jpg"), "image/jpeg"), x, y, w, h });
  cur.video = { at, loop, mute };
}

// ───── shared pieces
// eyebrow as a pill, with four step bars for the product sections; the lit bar is one shape that morphs along
function eyebrow(label, k, dark, step) {
  const p = P[k], w = 0.4 + label.length * 0.108;
  still(); anim("fade", 100, 500);
  box(0.6, 0.4, w, 0.34, { r: 0.17, fill: dark ? p.c : p.tint, alpha: dark ? 75 : 0 });
  tx(label, 0.6, 0.4, w, 0.34, { size: 10, bold: true, color: dark ? p.light : p.ink, align: "center", valign: "middle", charSpacing: 1 });
  still();
  if (step) {
    [0, 1, 2, 3].forEach((j) => box(0.6 + w + 0.22 + j * 0.34, 0.54, 0.26, 0.06, { r: 0.03, fill: dark ? "2A3266" : LINE }));
    box(0.6 + w + 0.22 + (step - 1) * 0.34, 0.54, 0.26, 0.06, { name: "!!step", r: 0.03, fill: p.c });
  }
}
const head = (label, k, heading, dark, step) => { eyebrow(label, k, dark, step); s.addText(heading, { placeholder: "title" }); };
// School · Professional · Corporate switcher; the lit segment slides between sections
function seg(active, dark) {
  still();
  box(8.53, 0.37, 4.2, 0.44, { r: 0.22, fill: dark ? "151B47" : WHITE, line: dark ? "2A3266" : LINE, shadow: !dark });
  if (active) box(8.57 + KEYS.indexOf(active) * 1.373, 0.41, 1.32, 0.36, { name: "!!seg", r: 0.18, fill: P[active].c });
  KEYS.forEach((k, i) => tx(P[k].name, 8.57 + i * 1.373, 0.41, 1.32, 0.36, { size: 10.5, bold: true, align: "center", valign: "middle", color: k === active ? P[k].on : dark ? "AAB3D6" : SLATE }));
}
// a lesson player: frame, picture, and a playhead that runs along the bar
function player(x, y, w, file, o = {}) {
  const vw = w - 0.24, vh = vw * 9 / 16;
  still(); anim("zoom", o.at || 500, 900);
  box(x, y, w, vh + 0.78, { r: 0.12, fill: PANEL, line: "2E3775", lw: 1, shadow: true });
  if (file) video(file, x + 0.12, y + 0.12, vw, vh, (o.at || 500) + 300, true, o.mute !== false);
  else o.draw(x + 0.12, y + 0.12, vw, vh);
  const by = y + vh + 0.42;
  still(); anim("fade", (o.at || 500) + 400, 500);
  box(x + 0.22, by - 0.1, 0.17, 0.2, { type: "triangle", fill: WHITE, rotate: 90 });
  box(x + 0.6, by - 0.025, w - 1.75, 0.05, { r: 0.02, fill: "2E3775" });
  tx(o.time || "", x + w - 1.05, by - 0.14, 0.85, 0.28, { size: 9, color: SOFT, align: "right", valign: "middle" });
  still();
  packet(x + 0.6, by, w - 1.75, 0, o.color || MARIGOLD, (o.at || 500) + 600, o.dur || 20000, 0.16);
}
// a white stage card with a framed demo inside
function stage(x, y, w, file, ratio, o = {}) {
  still(); anim("zoom", 400, 800);
  box(x, y, w, w / ratio + 0.3, { r: 0.18, fill: WHITE, shadow: true });
  video(file, x + 0.15, y + 0.15, w - 0.3, (w - 0.3) / ratio, 700, true, o.mute !== false);
}
// chapter list beside a demo; a knob walks the line while the demo plays
function chapters(x, y, items, color, dur, h = 1.15) {
  still(); anim("wipeDown", 600, 1200); box(x + 0.11, y + 0.15, 0.03, h * (items.length - 1), { fill: color, alpha: 50 });
  items.forEach(([at, t, d], i) => {
    const cy = y + i * h;
    anim("fly", at, 600);
    dot(x + 0.125, cy + 0.15, 0.24, color, { line: WHITE, lw: 2 });
    tx(t, x + 0.45, cy, 4.3, 0.32, { size: 14, bold: true, color: INK, valign: "middle" });
    tx(d, x + 0.45, cy + 0.36, 4.3, 0.6, { size: 11 });
  });
  packet(x + 0.125, y + 0.15, 0, h * (items.length - 1), WHITE, 1200, dur, 0.14);
}
function featureRows(x, y, k, rows, at = 700, gap = 0.78, w = 5.1) {
  rows.forEach(([t, d], i) => {
    anim("fly", at + i * 160, 500);
    box(x, y + i * gap, 0.44, 0.44, { r: 0.12, fill: P[k].tint });
    dot(x + 0.22, y + i * gap + 0.22, 0.14, P[k].c);
    tx(t, x + 0.62, y + i * gap - 0.02, w, 0.28, { size: 13.5, bold: true, color: INK, valign: "middle" });
    tx(d, x + 0.62, y + i * gap + 0.26, w, 0.3, { size: 11 });
  });
}
function chips(list, x, y, color, o = {}) {
  let cx = x;
  list.forEach((t, i) => {
    const w = 0.4 + t.length * 0.085;
    anim("rise", (o.at || 1800) + i * 120, 400);
    box(cx, y, w, 0.36, { r: 0.18, fill: o.fill || WHITE, alpha: o.alpha, line: color, lineAlpha: o.lineAlpha ?? 40 });
    tx(t, cx, y, w, 0.36, { size: 10.5, bold: true, color: o.text || color, align: "center", valign: "middle" });
    cx += w + 0.12;
  });
}
function pipeline(steps, k, y, x0, x1, at, dark) {
  const p = P[k], gap = (x1 - x0) / (steps.length - 1), cw = gap - 0.16;
  anim("wipe", at, 1500); box(x0, y - 0.02, x1 - x0, 0.04, { fill: p.c, alpha: 45 });
  packet(x0, y, x1 - x0, 0, p.c, at + 2000, 4500);
  steps.forEach(([t, d], i) => {
    const x = x0 + i * gap, t0 = at + 150 + i * (1300 / steps.length);
    anim("zoom", t0, 450); dot(x, y, 0.56, p.c, { line: WHITE, lw: 2 });
    tx(String(i + 1), x - 0.28, y - 0.28, 0.56, 0.56, { size: 15, bold: true, color: p.on, align: "center", valign: "middle" });
    anim("rise", t0 + 150, 600);
    tx(t, x - cw / 2, y + 0.45, cw, 0.6, { size: 13.5, bold: true, color: dark ? WHITE : INK, align: "center", valign: "middle" });
    tx(d, x - cw / 2, y + 1.08, cw, 0.8, { size: 11, color: dark ? SOFT : SLATE, align: "center" });
  });
}
// product heroes: the family card grows into the full slide (Morph), media on the right
function hero(k, section, tagline, body, facts, notes, media) {
  slide("STAGE", section, "morph", notes);
  const p = P[k];
  still();
  box(0, 0, W, H, { name: `!!card-${k}`, r: 0.001, fill: p.g[1], grad: { angle: 30, stops: [[0, p.g[0]], [50, p.g[1]], [100, NIGHT]] } });
  seg(k, true);
  eyebrow(`KANTHAST ${p.name.toUpperCase()}`, k, true, 1);
  still();
  tx(p.name, 0.55, 1.05, 6, 1.1, { name: `!!lbl-${k}`, size: 54, bold: true, color: WHITE, valign: "middle" });
  anim("rise", 600, 700); tx(tagline, 0.6, 2.25, 5.5, 0.9, { size: 21, bold: true, color: p.light });
  anim("fade", 900, 700); tx(body, 0.6, 3.25, 5.2, 1.3, { size: 13.5, color: "D6DCF0" });
  facts.forEach(([v, l], i) => {
    const x = 0.6 + (i % 2) * 2.7, y = 4.85 + Math.floor(i / 2) * 1.0;
    anim("rise", 1300 + i * 180, 600);
    tx(v, x, y, 2.6, 0.45, { size: 22, bold: true, color: WHITE, valign: "middle" });
    tx(l, x, y + 0.45, 2.6, 0.45, { size: 10.5, color: SOFT });
  });
  still();
  s.addImage({ path: A("wordmark-white.png"), x: 0.6, y: 6.85, w: 0.22 * 1960 / 378, h: 0.22, altText: "Kanthast" });
  media();
}

// ═════ slides
["Kanthast", "School", "Professional", "Corporate", "Close"].forEach((t) => pres.addSection({ title: t }));

// 1 cover
slide("STAGE", "Kanthast", "fade", "Kanthast makes short animated videos that explain hard ideas, with an AI tutor beside them. Three audiences: students in school, candidates for professional exams, and companies training their people. A product of Aconic Technologies.");
s.addImage({ path: A("bg-dark.jpg"), x: 0, y: 0, w: W, h: H, altText: "" });
anim("fade", 200, 800); img("wordmark-white.png", 0.7, 0.62, 0.34 * 1960 / 378, 0.34, "Kanthast");
anim("rise", 700, 900);
tx([{ text: "Hard ideas,", options: { breakLine: true } }, { text: "animated until", options: { breakLine: true } }, { text: "they click.", options: { color: MARIGOLD } }], 0.66, 1.55, 5.6, 2.6, { size: 44, color: WHITE, bold: true, lineSpacingMultiple: 0.95 });
anim("fade", 1600, 700);
tx("Short animated videos with an AI tutor beside them, for school, for professional exams and for companies.", 0.72, 4.3, 5.1, 0.9, { size: 14.5, color: SOFT });
KEYS.forEach((k, i) => {
  anim("rise", 2200 + i * 180, 500);
  const x = 0.72 + i * 1.78;
  box(x, 5.45, 1.62, 0.42, { r: 0.21, fill: P[k].c, alpha: 80, line: P[k].light, lineAlpha: 30 });
  dot(x + 0.24, 5.66, 0.12, P[k].light);
  tx(P[k].name, x + 0.38, 5.45, 1.2, 0.42, { size: 11, bold: true, color: WHITE, valign: "middle" });
});
player(6.2, 1.2, 6.53, "cover", { at: 400, dur: 15000, time: "Class VIII Maths" });
anim("fade", 2800, 600);
tx("A product of", 0.72, 6.62, 1.25, 0.3, { size: 10, color: MUTED, valign: "middle" });
img("aconic-dark.png", 1.98, 6.62, 0.3 * 1290 / 265, 0.3, "Aconic Technologies");

// 2 what Kanthast is
slide("LIGHT", "Kanthast", "fade", "This is the idea behind every Kanthast video, whatever the audience. One idea, a few minutes, characters talking it through, the idea drawn as it is said. The stills are from a real Class VIII Maths lesson.");
head("WHAT KANTHAST IS", "bl", "Hard ideas become short animated stories");
anim("fade", 400); tx("Every video teaches one idea in a few minutes. Characters talk it through, the idea is drawn as it is said, and an AI tutor is there for the questions after.", 0.6, 1.72, 11.6, 0.6, { size: 13.5 });
[["still-hook.jpg", "A hook", "A surprising start that makes you want the answer."],
  ["still-idea.jpg", "The idea, drawn", "Built up on screen, one step at a time."],
  ["still-tip.jpg", "The tip", "The mistake to avoid, or the point that scores."],
  ["still-recap.jpg", "The recap", "Three things to remember, on screen."]].forEach(([f, t, d], i) => {
  const x = 0.6 + i * 3.08;
  anim("rise", 600 + i * 220, 700);
  box(x - 0.06, 2.55, 2.96, 1.73, { r: 0.12, fill: WHITE, shadow: true });
  img(f, x, 2.61, 2.84, 1.6, t);
  anim("fade", 1500 + i * 220, 500);
  tx(t, x, 4.72, 2.84, 0.32, { size: 15, bold: true, color: INK });
  tx(d, x, 5.08, 2.8, 0.6, { size: 11.5 });
});
anim("wipe", 1200, 1400); box(0.6, 4.45, 12.13, 0.05, { r: 0.02, fill: LINE });
[0, 1, 2, 3].forEach((i) => { anim("zoom", 1500 + i * 220, 300); dot(0.6 + i * 3.08 + 1.42, 4.475, 0.16, [MARIGOLD, BLUE, "12A386", "EF5B6E"][i]); });
packet(0.6, 4.475, 12.13, 0, BLUE, 2400, 7000, 0.2);
anim("fade", 2600); tx("2 to 5 minutes a video. One idea in each.", 0.6, 6.05, 9, 0.4, { size: 14, bold: true, color: BLUE });

// 3 the studio
slide("DARK", "Kanthast", "fade", "Every video is made in our own studio, by our own pipeline. The numbers are the School lesson scripts and the Professional course map.");
head("HOW WE MAKE IT", "sc", "Our own studio, from script to screen", true);
pipeline([["Script", "One idea, written against the syllabus."], ["Voices", "Designed voices for every character."], ["Animation", "Each scene drawn and timed to the voice."], ["Review", "Every label and number checked."], ["Publish", "Encrypted, streamed, ready to watch."]], "sc", 2.45, 1.75, 11.58, 500, true);
[["5,511", "Animated scenes scripted for School"], ["923", "School lessons, one idea in each"], ["917", "Professional lectures in the course map"]].forEach(([v, l], i) => {
  const x = 0.6 + i * 4.11;
  anim("rise", 2400 + i * 220, 700);
  box(x, 4.95, 3.9, 1.5, { r: 0.16, fill: "151B47", line: "2A3266" });
  tx(v, x + 0.32, 5.1, 3.3, 0.7, { size: 30, bold: true, color: MARIGOLD, valign: "middle" });
  tx(l, x + 0.32, 5.82, 3.4, 0.45, { size: 11.5, color: SOFT });
});

// 4 three audiences
slide("LIGHT", "Kanthast", "fade", "One studio, three audiences. Each product gets four slides: what it is, how people learn, how they practise, and what makes it stick.");
head("THREE PRODUCTS", "bl", "One studio, three audiences");
seg(null);
[["sc", "CLASSES VIII TO X · NCERT", "Every chapter, drawn out step by step.", ["Animated lessons", "Mock tests and Q&A", "Voice practice with AI"]],
  ["pr", "NEET PG · INI CET · USMLE", "Hard exams, explained in motion.", ["Animated lectures", "Question bank and mocks", "AI tutor and analytics"]],
  ["co", "TEAMS AND COMPANIES", "Training your people actually remember.", ["Policies like POSH and safety", "Values and culture", "Training and certification"]]].forEach(([k, aud, line, pts], i) => {
  const x = 0.6 + i * 4.11, p = P[k];
  still();
  box(x, 1.95, 3.9, 4.7, { name: `!!card-${k}`, r: 0.2, fill: p.g[1], grad: { angle: 60, stops: [[0, p.g[0]], [70, p.g[1]], [100, NIGHT]] } });
  tx(p.name, x + 0.35, 2.25, 3.3, 0.6, { name: `!!lbl-${k}`, size: 28, bold: true, color: WHITE, valign: "middle" });
  anim("fade", 600 + i * 250, 600);
  tx(aud, x + 0.35, 2.9, 3.3, 0.3, { size: 10, bold: true, color: p.light, charSpacing: 1 });
  anim("rise", 900 + i * 250, 700);
  tx(line, x + 0.35, 3.35, 3.2, 0.85, { size: 16, bold: true, color: WHITE });
  pts.forEach((t, j) => {
    dot(x + 0.45, 4.62 + j * 0.48, 0.12, p.light);
    tx(t, x + 0.65, 4.47 + j * 0.48, 3.0, 0.3, { size: 12, color: "E6EAF7", valign: "middle" });
  });
});

// ───── School
hero("sc", "School", "Every chapter, drawn out step by step.",
  "NCERT chapters for Classes VIII to X, taught in short animated lessons by Neo the owl and Zippy the spark.",
  [["Classes VIII–X", "On the new NCERT books"], ["176", "Chapters, 7 subjects"], ["923", "Lessons, one idea each"], ["2–3.5 min", "Per lesson"]],
  "Let this play: it is one complete idea from a Class VIII Maths lesson. Zippy hears that folding paper 46 times reaches the Moon, and Neo works it out fold by fold. It plays with sound unless this is the muted copy; hover over the video for its volume control.",
  () => {
    player(6.2, 1.25, 6.53, "lesson", { at: 400, dur: 73000, time: "1:13", mute: MUTE });
    anim("fade", 2000, 600);
    tx(MUTE ? "One complete idea in 73 seconds: why 46 folds of paper would pass the Moon." : "One complete idea in 73 seconds: why 46 folds of paper would pass the Moon. Plays with sound.", 6.2, 5.75, 6.5, 0.5, { size: 11, color: SOFT });
  });

slide("LIGHT", "School", "morph", "One app on a laptop and a phone. The laptop shows a lesson playing; the phone shows the same student's dashboard. Everything the student does is saved to the account.");
head("SCHOOL · LEARN", "sc", "Learn on any screen, pick up anywhere", false, 2);
seg("sc");
stage(0.6, 1.9, 5.9, "devices", 1600 / 1300);
featureRows(6.95, 1.95, "sc", [["Resume to the second", "On any device, where you left off."], ["Your speed", "From 0.75× to 2×."], ["A concept check", "One question just before the lesson ends."], ["Notes for every lesson", "Key points and an exam tip."], ["Every chapter in the library", "With what is next and what is watched."], ["Protected video", "Encrypted, with the student's name on screen."]]);

slide("LIGHT", "School", "morph", "A mock test in exam mode, results at the end, then straight to the AI tutor about the question that was missed. Recorded from the School app with a demo student.");
head("SCHOOL · PRACTISE", "sc", "Test yourself, then ask about what you missed", false, 3);
seg("sc");
stage(0.6, 1.9, 6.9, "testask-mac", 1.5);
chapters(7.95, 2.0, [[1200, "Mock test", "Exam mode: answers shown only at the end."], [9000, "Score and review", "Every question marked right or wrong."], [16000, "Ask AI", "About the exact question that was missed."], [24000, "A clear answer", "At the student's class level."]], MARIGOLD, 52000);
chips(["Mock tests", "Flashcards", "Class Q&A"], 7.95, 6.45, P.sc.ink, { fill: P.sc.tint, lineAlpha: 100, at: 2600 });

slide("LIGHT", "School", "morph", "Voice practice. Elena, an AI examiner, asks a board-style question out loud. The student answers out loud; Elena hears it, marks it against a rubric and replies. In this recording the student's answer is spoken by a demo voice. Plays with sound unless this is the muted copy.");
head("SCHOOL · SPEAK", "sc", "Say the answer out loud. Elena marks it.", false, 4);
seg("sc");
stage(0.6, 1.9, 6.9, "viva-mac", 1.5, { mute: MUTE });
chapters(7.95, 2.0, [[1200, "Elena asks", "A board-style question, spoken aloud."], [12000, "The student answers", "Out loud, in their own words."], [30000, "Marked and explained", "Scored against a rubric, with feedback."]], MARIGOLD, 51000, 1.2);
[["9", "Day streak"], ["#2", "In the class"], ["100%", "Last answer"]].forEach(([v, l], i) => {
  const x = 7.95 + i * 1.6;
  anim("rise", 2600 + i * 150, 500);
  box(x, 5.65, 1.48, 1.05, { r: 0.14, fill: WHITE, shadow: true });
  tx(v, x, 5.75, 1.48, 0.5, { size: 20, bold: true, color: P.sc.ink, align: "center", valign: "middle" });
  tx(l, x, 6.25, 1.48, 0.3, { size: 10, align: "center" });
});

// ───── Professional
hero("pr", "Professional", "Hard exams, explained in motion.",
  "Animated lectures for NEET PG, INI CET and USMLE, mapped subject by subject, with an AI tutor and exam-style practice.",
  [["917", "Lectures"], ["88", "Chapters"], ["5", "Subjects"], ["4 exams", "NEET PG, INI CET, USMLE, NEET UG"]],
  "Kanthast Professional uses the same studio and the same app engine as School, built around professional entrance exams.",
  () => {
    player(6.2, 1.25, 6.53, null, {
      at: 400, dur: 16000, time: "4:12", color: P.pr.light,
      draw: (x, y, w, h) => {
        box(x, y, w, h, { fill: "0B2A3A", grad: { angle: 135, stops: [[0, "0B7564"], [100, "1A1F5C"]] } });
        tx("CHAPTER 4 · LECTURE 12", x + 0.35, y + 0.3, 4, 0.3, { size: 10, bold: true, color: P.pr.light, charSpacing: 2 });
        tx("Enzyme kinetics, step by step", x + 0.35, y + 0.62, 5, 0.45, { size: 18, bold: true, color: WHITE });
        dot(x + w / 2, y + h / 2 + 0.25, 0.9, WHITE, { alpha: 85 }); dot(x + w / 2, y + h / 2 + 0.25, 0.62, P.pr.c);
        box(x + w / 2 - 0.08, y + h / 2 + 0.25 - 0.14, 0.24, 0.28, { type: "triangle", fill: WHITE, rotate: 90 });
        orbit(x + w / 2, y + h / 2 + 0.25, 0.7, 0.12, P.pr.light, 6000, 1400, -90);
        ["Resume at 2:41", "Concept check at 3:58"].forEach((t, i) => {
          anim("rise", 1600 + i * 300, 500);
          box(x + w - 2.35, y + h - 0.95 + i * 0.42, 2.15, 0.34, { r: 0.17, fill: WHITE, alpha: 85 });
          tx(t, x + w - 2.35, y + h - 0.95 + i * 0.42, 2.15, 0.34, { size: 9.5, bold: true, color: WHITE, align: "center", valign: "middle" });
        });
      },
    });
    chips(["NEET PG", "INI CET", "USMLE", "NEET UG"], 6.2, 5.8, P.pr.light, { fill: NIGHT, alpha: 40, text: WHITE, at: 2200 });
  });

slide("LIGHT", "Professional", "morph", "The course map: lectures per subject. The player has the same features students rely on in School.");
head("PROFESSIONAL · LEARN", "pr", "Every subject mapped, every lecture saved", false, 2);
seg("pr");
anim("zoom", 500, 900);
s.addChart(pres.charts.BAR, [{ name: "Lectures", labels: ["Pharmacology", "Biochemistry", "Microbiology", "Neuroanatomy", "Immunology"], values: [334, 204, 200, 91, 88] }], {
  objectName: nm(), x: 0.45, y: 1.85, w: 6.2, h: 3.9, barDir: "bar", chartColors: [P.pr.c], showValue: true, dataLabelPosition: "outEnd", dataLabelColor: INK, dataLabelFontSize: 12, dataLabelFontBold: true,
  catAxisLabelColor: INK, catAxisLabelFontSize: 12, catAxisLabelFontFace: FONT, valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" }, catAxisLineShow: false,
  showLegend: false, showTitle: false, barGapWidthPct: 55, dataLabelFontFace: FONT, catAxisOrientation: "maxMin", altText: "Lectures per subject: Pharmacology 334, Biochemistry 204, Microbiology 200, Neuroanatomy 91, Immunology 88",
});
anim("fade", 1200); tx("Lectures per subject · 88 chapters in all", 0.6, 5.8, 6, 0.3, { size: 11, color: MUTED });
featureRows(6.95, 1.95, "pr", [["Resume to the second", "Every lecture keeps your place."], ["Your speed", "From 0.75× to 2×."], ["Concept checks", "A question just before a lecture ends."], ["Notes and summaries", "The key points of every lecture."], ["An image bank", "Every diagram, ready to revise."], ["Any device", "Laptop, tablet or phone."]]);

slide("LIGHT", "Professional", "morph", "Practice built like the real exams: a question bank, timed mock tests in the exam pattern, spoken answers marked by AI, and flashcards.");
head("PROFESSIONAL · PRACTISE", "pr", "Practice that feels like exam day", false, 3);
seg("pr");
still(); anim("zoom", 400, 800);
box(0.6, 1.9, 6.6, 4.75, { r: 0.18, fill: WHITE, shadow: true });
box(0.6, 1.9, 6.6, 0.7, { r: 0.18, fill: P.pr.c });
box(0.6, 2.3, 6.6, 0.3, { fill: P.pr.c });
tx("Mock test · NEET PG pattern", 0.9, 1.9, 4, 0.7, { size: 13, bold: true, color: WHITE, valign: "middle" });
tx("Q 12 of 200", 5.2, 1.9, 1.75, 0.7, { size: 12, bold: true, color: WHITE, align: "right", valign: "middle" });
dot(6.35, 3.25, 0.9, WHITE, { line: P.pr.c, lw: 3 });
tx("2:14", 5.9, 3.05, 0.9, 0.4, { size: 13, bold: true, color: INK, align: "center", valign: "middle" });
still(); orbit(6.35, 3.25, 0.45, 0.13, P.pr.c, 4000, 1200, -90);
anim("fade", 900, 600);
tx("Which change in Vmax and Km shows competitive inhibition?", 0.95, 2.85, 4.7, 0.8, { size: 14, bold: true, color: INK });
[["Vmax falls, Km unchanged", false], ["Vmax unchanged, Km rises", true], ["Both fall", false], ["Both rise", false]].forEach(([t, on], i) => {
  anim("rise", 1300 + i * 200, 500);
  box(0.95, 3.85 + i * 0.6, 5.9, 0.48, { r: 0.12, fill: on ? P.pr.tint : WHITE, line: on ? P.pr.c : LINE, lw: on ? 1.5 : 0.75 });
  tx(`${"ABCD"[i]}   ${t}`, 1.15, 3.85 + i * 0.6, 5.5, 0.48, { size: 12, bold: on, color: on ? P.pr.ink : INK, valign: "middle" });
});
[["Question bank", "Questions by subject and chapter."], ["Timed mock tests", "The real exam pattern, with a full review."], ["Spoken answers", "Answer out loud; AI marks it and follows up."], ["Flashcards", "Hard cards come back sooner."]].forEach(([t, d], i) => {
  const x = 7.55 + (i % 2) * 2.62, y = 1.9 + Math.floor(i / 2) * 2.0;
  anim("rise", 2000 + i * 180, 600);
  box(x, y, 2.5, 1.82, { r: 0.16, fill: P.pr.tint });
  dot(x + 0.42, y + 0.42, 0.36, P.pr.c);
  tx(String(i + 1), x + 0.24, y + 0.24, 0.36, 0.36, { size: 11.5, bold: true, color: WHITE, align: "center", valign: "middle" });
  tx(t, x + 0.25, y + 0.75, 2.1, 0.35, { size: 13.5, bold: true, color: INK });
  tx(d, x + 0.25, y + 1.1, 2.1, 0.65, { size: 10.5 });
});

slide("LIGHT", "Professional", "morph", "The AI tutor answers in the context of the exam, and the analytics show accuracy by subject so the next week of study goes where it matters. The numbers here are a sample.");
head("PROFESSIONAL · ASK AND TRACK", "pr", "An AI tutor, and a clear view of progress", false, 4);
seg("pr");
still(); anim("zoom", 400, 800);
box(0.6, 1.9, 6.0, 4.75, { r: 0.18, fill: WHITE, shadow: true });
dot(1.0, 2.3, 0.4, P.pr.c); tx("AI", 0.8, 2.1, 0.4, 0.4, { size: 10, bold: true, color: WHITE, align: "center", valign: "middle" });
tx("Kanthast AI tutor", 1.35, 2.1, 3, 0.4, { size: 13, bold: true, color: INK, valign: "middle" });
anim("fly", 900, 600);
box(2.3, 2.75, 4.05, 0.8, { r: 0.16, fill: P.pr.c });
tx("Why does a competitive inhibitor raise Km but not Vmax?", 2.5, 2.75, 3.7, 0.8, { size: 12, color: WHITE, valign: "middle" });
anim("fly", 2000, 600);
box(0.85, 3.75, 5.0, 2.65, { r: 0.16, fill: "F3F5FB" });
tx([{ text: "It competes for the same active site.", options: { bold: true, breakLine: true } }, { text: "More substrate is needed to reach half the top speed, so Km rises. Flood the enzyme with substrate and it still reaches the same top speed, so Vmax stays the same.", options: { breakLine: true } }, { text: "Want a quick question on this?", options: { color: P.pr.ink, bold: true } }], 1.05, 3.9, 4.6, 2.4, { size: 11.5, color: INK, paraSpaceAfter: 6 });
anim("zoom", 1200, 900);
s.addChart(pres.charts.BAR, [{ name: "Accuracy %", labels: ["Pharma", "Biochem", "Micro", "Neuro", "Immuno"], values: [78, 84, 69, 72, 88] }], {
  objectName: nm(), x: 6.85, y: 1.8, w: 5.95, h: 3.45, barDir: "col", chartColors: [P.pr.c], showValue: true, dataLabelPosition: "outEnd", dataLabelColor: INK, dataLabelFontSize: 11, dataLabelFontBold: true,
  catAxisLabelColor: SLATE, catAxisLabelFontSize: 10, catAxisLabelFontFace: FONT, valAxisHidden: true, valAxisMaxVal: 100, valAxisMinVal: 0, valGridLine: { style: "none" }, catGridLine: { style: "none" },
  showLegend: false, showTitle: true, title: "Accuracy by subject (%)", titleFontSize: 12, titleColor: INK, titleFontFace: FONT, barGapWidthPct: 45, dataLabelFontFace: FONT, altText: "Sample accuracy by subject",
});
[["12", "Day streak"], ["9", "Mock tests taken"], ["Top 15%", "In the batch"]].forEach(([v, l], i) => {
  const x = 6.95 + i * 1.95;
  anim("rise", 2200 + i * 150, 500);
  box(x, 5.5, 1.8, 1.15, { r: 0.14, fill: WHITE, shadow: true });
  tx(v, x, 5.6, 1.8, 0.55, { size: 19, bold: true, color: P.pr.ink, align: "center", valign: "middle" });
  tx(l, x, 6.15, 1.8, 0.3, { size: 10, align: "center" });
});

// ───── Corporate
hero("co", "Corporate", "Training your people actually remember.",
  "Short animated videos for your policies, your values and your trainings, made to order for your company.",
  [["2–5 min", "Per module"], ["Quiz", "After every video"], ["Certificate", "On completion"], ["Your brand", "Colours, characters, voice"]],
  "Kanthast Corporate applies the same studio to company training. The sample on the right shows the four kinds of module: a POSH scenario, safety, values, and a quiz with a certificate.",
  () => { player(6.2, 1.25, 6.53, "corporate", { at: 400, dur: 20000, time: "Sample", color: P.co.light }); });

slide("LIGHT", "Corporate", "morph", "Policies are taught as short stories: a real moment at work, the rule that applies, then a quick check.");
head("CORPORATE · POLICIES", "co", "Policies as stories, not slides", false, 2);
seg("co");
[["heart", "POSH", "Respect at work, what counts as harassment, and how to report it."], ["triangle", "Safety guidelines", "Safety gear, fire exits and reporting hazards on site."], ["flowChartDocument", "Code of conduct", "How we work with each other, customers and partners."], ["hexagon", "Data and IT security", "Passwords, phishing and handling customer data."], ["noSmoking", "Anti-bribery", "Gifts, conflicts of interest and fair dealing."]].forEach(([shape, t, d], i) => {
  const x = 0.6 + i * 2.46;
  anim("rise", 500 + i * 180, 600);
  box(x, 1.95, 2.3, 2.95, { r: 0.18, fill: WHITE, shadow: true });
  box(x + 0.3, 2.25, 0.7, 0.7, { r: 0.18, fill: P.co.tint });
  box(x + 0.45, 2.4, 0.4, 0.4, { type: shape, fill: P.co.c });
  tx(t, x + 0.3, 3.15, 1.85, 0.55, { size: 14, bold: true, color: INK, valign: "middle" });
  tx(d, x + 0.3, 3.75, 1.85, 1.05, { size: 10.5 });
});
anim("fade", 1600); tx("EVERY MODULE", 0.6, 5.3, 3, 0.3, { size: 10, bold: true, color: P.co.ink, charSpacing: 2 });
[["A real moment", "A situation people recognise."], ["The rule", "What the policy says, in plain words."], ["A quick check", "Questions, and a record of who passed."]].forEach(([t, d], i) => {
  const x = 0.6 + i * 4.11;
  anim("fly", 1900 + i * 250, 500);
  dot(x + 0.2, 5.95, 0.4, P.co.c);
  tx(String(i + 1), x, 5.75, 0.4, 0.4, { size: 12, bold: true, color: WHITE, align: "center", valign: "middle" });
  tx(t, x + 0.55, 5.72, 3.3, 0.3, { size: 13.5, bold: true, color: INK });
  tx(d, x + 0.55, 6.02, 3.3, 0.3, { size: 11 });
});
packet(0.8, 5.95, 8.22, 0, P.co.c, 2800, 5000, 0.14);

slide("DARK", "Corporate", "morph", "Values only land when people see them in a real moment. Each value gets its own short story; we make them for whatever values your company holds.");
head("CORPORATE · VALUES", "co", "Your values, shown in real moments", true, 3);
seg("co", true);
[["Integrity", "Doing the right thing when no one is watching.", "A buyer is offered a gift during a tender.", ["1D4ED8", "0E2A7A"]],
  ["Authenticity", "Saying what you mean, being who you are.", "A new hire owns up to a mistake on a client call.", ["EF5B6E", "8C1D33"]],
  ["Accountability", "Owning the outcome, and the fix.", "A missed deadline, and what the team does next.", [GREEN, "085C45"]]].forEach(([t, d, story, g], i) => {
  const x = 0.6 + i * 4.11;
  anim("rise", 500 + i * 250, 700);
  box(x, 1.95, 3.9, 3.85, { r: 0.2, fill: g[0], grad: { angle: 135, stops: [[0, g[0]], [100, g[1]]] } });
  tx(t, x + 0.35, 2.25, 3.3, 0.55, { size: 24, bold: true, color: WHITE, valign: "middle" });
  tx(d, x + 0.35, 2.9, 3.2, 0.75, { size: 13, color: "EEF1FA" });
  box(x + 0.35, 4.0, 3.2, 1.45, { r: 0.14, fill: WHITE, alpha: 85 });
  tx("THE STORY", x + 0.55, 4.12, 2.5, 0.28, { size: 9, bold: true, color: "EEF1FA", charSpacing: 2 });
  tx(story, x + 0.55, 4.42, 2.85, 0.9, { size: 12, color: WHITE });
});
anim("fade", 1800); tx("Also: Respect · Ownership · Customer first · Inclusion · whatever your values are, in your words.", 0.6, 6.15, 12.13, 0.4, { size: 13, color: SOFT });

slide("LIGHT", "Corporate", "morph", "Beyond policies and values: onboarding, product and process training, skills, and certification. Anything else a company asks for is made to order.");
head("CORPORATE · MADE TO ORDER", "co", "Any training, made for your company", false, 4);
seg("co");
[["Onboarding", "Day one, explained: tools, teams and how things work."], ["Product and process", "What you sell and how it is done, step by step."], ["Skills", "Communication, feedback, leadership and more."], ["Certification", "A quiz after every video and a certificate on passing."]].forEach(([t, d], i) => {
  const x = 0.6 + (i % 2) * 3.05, y = 1.9 + Math.floor(i / 2) * 1.85;
  anim("rise", 500 + i * 180, 600);
  box(x, y, 2.9, 1.65, { r: 0.16, fill: WHITE, shadow: true });
  box(x + 0.28, y + 0.28, 0.42, 0.42, { r: 0.12, fill: P.co.tint }); dot(x + 0.49, y + 0.49, 0.14, P.co.c);
  tx(t, x + 0.85, y + 0.25, 1.95, 0.48, { size: 13.5, bold: true, color: INK, valign: "middle" });
  tx(d, x + 0.28, y + 0.85, 2.45, 0.7, { size: 10.5 });
});
anim("rise", 1400, 700);
box(6.95, 1.9, 5.78, 3.5, { r: 0.18, fill: P.co.tint });
tx("ON REQUEST", 7.25, 2.12, 3, 0.3, { size: 10, bold: true, color: P.co.ink, charSpacing: 2 });
tx("Tell us the topic. We script, animate, voice and deliver it in your brand.", 7.25, 2.45, 5.2, 0.7, { size: 14, bold: true, color: INK });
[["Your brief", 3.45], ["Script", 3.85], ["Animate", 4.25], ["Your review", 4.65], ["Launch", 5.05]].forEach(([t, y], i) => {
  anim("fly", 1800 + i * 200, 450);
  dot(7.45, y + 0.02, 0.26, P.co.c);
  tx(t, 7.75, y - 0.13, 3, 0.3, { size: 12, bold: true, color: INK, valign: "middle" });
});
still(); packet(7.45, 3.47, 0, 1.6, WHITE, 2900, 4500, 0.12);
img("badge-crown.png", 10.75, 3.35, 1.55, 1.55, "Certificate badge");
anim("fade", 2600); tx("Delivered as video files for any learning system, with the quiz and certificate.", 6.95, 5.6, 5.78, 0.6, { size: 12, color: SLATE });

// ───── close
slide("STAGE", "Close", "fade", "Close by inviting a first video: a lesson for a student, a lecture for an exam candidate, or a module for a company.");
s.addImage({ path: A("bg-dark.jpg"), x: 0, y: 0, w: W, h: H, altText: "" });
still();
s.addImage({ path: A("wordmark-white.png"), x: (W - 3.2) / 2, y: 0.75, w: 3.2, h: 3.2 * 378 / 1960, altText: "Kanthast" });
anim("rise", 500, 900);
tx([{ text: "Hard ideas, animated until " }, { text: "they click.", options: { color: MARIGOLD } }], 0.6, 1.8, 12.13, 1.0, { size: 42, bold: true, color: WHITE, align: "center", valign: "middle" });
anim("wipe", 1100, 900); box((W - 4) / 2, 3.12, 4, 0.05, { r: 0.02, fill: "2A3266" });
packet((W - 4) / 2, 3.145, 4, 0, MARIGOLD, 1300, 5000, 0.2);
anim("zoom", 1500, 600);
box((W - 3.6) / 2, 3.6, 3.6, 0.7, { r: 0.35, fill: MARIGOLD }); tx("Let's make your first video", (W - 3.6) / 2, 3.6, 3.6, 0.7, { size: 16, bold: true, color: INK, align: "center", valign: "middle" });
anim("fade", 1900); tx("kanthast.com", 0.6, 4.5, 12.13, 0.4, { size: 16, color: SOFT, align: "center" });
KEYS.forEach((k, i) => {
  const x = (W - 7.2) / 2 + i * 2.45;
  anim("rise", 2200 + i * 150, 500);
  box(x, 5.25, 2.3, 0.52, { r: 0.26, fill: P[k].c, alpha: 75, line: P[k].light, lineAlpha: 30 });
  tx(P[k].name, x, 5.25, 2.3, 0.52, { size: 13, bold: true, color: WHITE, align: "center", valign: "middle" });
});
anim("fade", 2700);
tx("A product of", (W - 3.6) / 2, 6.3, 1.45, 0.3, { size: 10, color: MUTED, align: "right", valign: "middle" });
img("aconic-dark.png", (W - 3.6) / 2 + 1.55, 6.3, 0.3 * 1290 / 265, 0.3, "Aconic Technologies");
tx("NCERT, NEET PG, INI CET and USMLE belong to their owners. Kanthast is not affiliated with them.", 0.6, 6.9, 12.13, 0.3, { size: 8.5, color: MUTED, align: "center" });

(async () => {
  if (spec.length !== TOTAL) throw new Error(`TOTAL is ${TOTAL} but the deck has ${spec.length} slides`);
  await pres.writeFile({ fileName: path.join(__dirname, "raw.pptx") });
  fs.writeFileSync(path.join(__dirname, "spec.json"), JSON.stringify(spec));
  console.log("slides:", spec.length);
})();
