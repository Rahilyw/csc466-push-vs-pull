// Build the final presentation: docs/presentations/final-presentation.pptx
//
//   npm install pptxgenjs@3.12.0          (once, anywhere on NODE_PATH)
//   python experiments/plot.py            (charts, drawn at slide size)
//   python docs/presentations/make_figures.py
//   node docs/presentations/build_deck.js
//
// Speaker notes come from final-presentation-script.md, so edit the script and rebuild.
// Fonts: Bahnschrift ships with Windows 10 and later. Present from a Windows machine,
// or use the PDF export, which embeds the fonts.
"use strict";
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const JSZip = require(require.resolve("jszip", { paths: [require.resolve("pptxgenjs")] }));

const HERE = __dirname;
const ROOT = path.resolve(HERE, "..", "..");
const FIG = (n) => path.join(HERE, "figures", n);
const PLOT = (n) => path.join(ROOT, "results", "plots", n);
const OUT = path.join(HERE, "final-presentation.pptx");

// ---------- Theme ----------
const THEME = {
	name: "Push vs Pull",
	colors: {
		dk1: "16181D", lt1: "F5F6F8", dk2: "1A1D24", lt2: "E8EBF0",
		accent1: "1D4ED8", // push
		accent2: "C2410C", // pull
		accent3: "5B6270", // muted text
		accent4: "E1E8F8", // push tint
		accent5: "F8E6DC", // pull tint
		accent6: "DADDE3", // rules
		hlink: "1D4ED8", folHlink: "1D4ED8",
	},
};
const HEX = THEME.colors;
// On the dark slides the semantic colours are lightened to keep contrast.
const DARK = { text: "F1F2F4", soft: "C9CED8", muted: "9AA1AE", push: "8FB0FF", pull: "FF9F6B", line: "434957" };
const HEAD = "Bahnschrift SemiBold";
const BODY = "Bahnschrift";
const LIGHT = "Bahnschrift Light";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 in
pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };
pres.title = "Push vs Pull: Keeping P2P Data Synchronized";
pres.subject = "CSC 466 final presentation";
const M = 0.6;          // side margin
const CW = 12.13;       // content width

// Non-breaking space between a number and its unit, so "100 ms" never splits.
const nb = (s) => s.replace(/(\d) (?=(ms|s|KB|MB|min|h|peers|hops|seeds|runs)\b)/g, "$1 ");

// ---------- Layouts ----------
function footer(label, color) {
	return { text: { text: label, options: { x: M, y: 7.0, w: 7, h: 0.3, fontFace: BODY, fontSize: 11, color, margin: 0, valign: "middle" } } };
}
function titlePh(color) {
	return { placeholder: { options: { name: "title", type: "title", x: M, y: 0.42, w: CW, h: 0.8, fontFace: HEAD, fontSize: 32, color, align: "left", valign: "middle", margin: 0 }, text: "" } };
}
const slideNo = (color) => ({ x: 11.73, y: 7.0, w: 1.0, h: 0.3, fontFace: BODY, fontSize: 11, color, align: "right" });
pres.defineSlideMaster({ title: "CONTENT", background: { color: HEX.lt1 }, objects: [footer("Push vs Pull · CSC 466", HEX.accent3), titlePh(HEX.dk1)], slideNumber: slideNo(HEX.accent3) });
pres.defineSlideMaster({ title: "DARK", background: { color: HEX.dk2 }, objects: [footer("Push vs Pull · CSC 466", DARK.muted), titlePh(DARK.text)], slideNumber: slideNo(DARK.muted) });
pres.defineSlideMaster({ title: "COVER", background: { color: HEX.dk2 }, objects: [] });
pres.defineSlideMaster({ title: "BACKUP", background: { color: HEX.lt1 }, objects: [footer("Backup · for questions only", HEX.accent3), titlePh(HEX.dk1)], slideNumber: slideNo(HEX.accent3) });

// ---------- Helpers ----------
let section = "";
function setSection(title) {
	section = title;
	pres.addSection({ title });
}
function slide(master, title) {
	const s = pres.addSlide({ masterName: master, sectionTitle: section });
	if (title) s.addText(nb(title), { placeholder: "title" });
	return s;
}
function T(s, content, o) {
	const runs = typeof content === "string" ? nb(content)
		: content.map((r) => ({ text: nb(r.text), options: r.options || {} }));
	s.addText(runs, Object.assign({ isTextBox: true, margin: 0, fontFace: BODY, fontSize: 18, color: HEX.dk1, valign: "top" }, o));
}
const run = (text, options) => ({ text, options });
function line(s, a, b, color, width, extra = {}) {
	const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
	const flipH = (b[0] < a[0]) !== (b[1] < a[1]);
	s.addShape(pres.shapes.LINE, { x, y, w: Math.max(Math.abs(b[0] - a[0]), 0.001), h: Math.max(Math.abs(b[1] - a[1]), 0.001), flipH, line: Object.assign({ color, width }, extra) });
}
function rule(s, y, color = HEX.accent6, x = M, w = CW) {
	line(s, [x, y], [x + w, y], color, 1);
}
function ringPoints(cx, cy, r, n = 8) {
	return [...Array(n)].map((_, k) => [cx + r * Math.sin((2 * Math.PI * k) / n), cy - r * Math.cos((2 * Math.PI * k) / n)]);
}
function caption(s, text, x, y, w, color = HEX.accent3) {
	T(s, text, { x, y, w, h: 0.28, fontSize: 12, color });
}

// Speaker notes: one block per "## Slide N" heading of the script.
function scriptNotes() {
	const src = fs.readFileSync(path.join(HERE, "final-presentation-script.md"), "utf8");
	const parts = src.split(/^## Slide (\d+) — .*$/m);
	const notes = {};
	for (let k = 1; k < parts.length; k += 2) {
		const paras = parts[k + 1].trim().split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").replace(/\*\*/g, "").trim()).filter(Boolean);
		notes[Number(parts[k])] = paras.map((p) => (p.startsWith("> ⏱ ") ? `[${p.slice(4)}]` : p)).join("\n\n");
	}
	return notes;
}
const NOTES = scriptNotes();
const mains = [];
function main(master, title) {
	const s = slide(master, title);
	mains.push(s);
	s.addNotes(NOTES[mains.length] || "");
	return s;
}

// =====================================================================
setSection("Rahil · the problem (0:00 → 4:00)");

// 1 · Cover
{
	const s = main("COVER");
	T(s, "CSC 466 · University of Victoria · Fall 2026", { x: M, y: 1.5, w: 7.5, h: 0.4, fontSize: 15, color: DARK.muted });
	T(s, "Push vs Pull", { x: M, y: 2.0, w: 7.8, h: 1.25, fontFace: HEAD, fontSize: 66, color: DARK.text });
	T(s, "Keeping peer-to-peer data synchronized", { x: M, y: 3.25, w: 7.8, h: 0.7, fontFace: LIGHT, fontSize: 28, color: DARK.soft });
	T(s, "Rahil Wijeyesekera · Hamzah Banday · Adithyakrishna Arunkumar · Prabhnoor Singh", { x: M, y: 6.0, w: 8.0, h: 0.4, fontSize: 15, color: DARK.muted });
	// Motif: one write at the top; push has reached the left side, pull is still waiting on the right.
	const pts = ringPoints(10.65, 3.7, 1.8);
	pts.forEach((p, k) => line(s, p, pts[(k + 1) % 8], DARK.line, 2.5));
	pts.forEach((p, k) => {
		const style = k === 0 ? { fill: DARK.text, line: DARK.text }
			: k >= 5 ? { fill: HEX.accent1, line: DARK.push }
			: k === 4 ? { fill: HEX.dk2, line: DARK.muted }
			: { fill: HEX.dk2, line: DARK.pull };
		s.addShape(pres.shapes.OVAL, { x: p[0] - 0.33, y: p[1] - 0.33, w: 0.66, h: 0.66, fill: { color: style.fill }, line: { color: style.line, width: 2.25 } });
	});
	T(s, "push", { x: pts[5][0] - 0.7, y: pts[5][1] + 0.45, w: 1.4, h: 0.4, fontSize: 16, color: DARK.push, align: "center" });
	T(s, "pull", { x: pts[3][0] - 0.7, y: pts[3][1] + 0.45, w: 1.4, h: 0.4, fontSize: 16, color: DARK.pull, align: "center" });
}

// 2 · The problem
{
	const s = main("CONTENT", "One change, eight copies: how fast, and at what cost?");
	T(s, "A shared task list lives on 8 peers. You tick a box on one of them.", { x: M, y: 1.45, w: 5.6, h: 0.9, fontSize: 20, color: HEX.accent3 });
	const pts = ringPoints(3.35, 4.45, 1.6);
	pts.forEach((p, k) => line(s, p, pts[(k + 1) % 8], HEX.accent6, 2));
	pts.forEach((p, k) => {
		const ticked = k === 0;
		s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: p[0] - 0.34, y: p[1] - 0.27, w: 0.68, h: 0.54, rectRadius: 0.08, fill: { color: ticked ? HEX.dk1 : "FFFFFF" }, line: { color: ticked ? HEX.dk1 : HEX.accent3, width: 1.5 } });
		if (ticked) T(s, "✓", { x: p[0] - 0.34, y: p[1] - 0.27, w: 0.68, h: 0.54, fontSize: 20, color: "FFFFFF", align: "center", valign: "middle" });
	});
	T(s, "8 full copies, 1 change", { x: 1.85, y: 4.25, w: 3.0, h: 0.4, fontSize: 15, color: HEX.accent3, align: "center" });
	const rows = [
		["Speed", "How long until every copy shows the change?"],
		["Cost", "How many messages and bytes does that take?"],
		["Silence", "What does staying in sync cost when nothing changes?"],
	];
	rows.forEach(([h, q], i) => {
		const y = 2.0 + i * 1.6;
		T(s, h, { x: 7.0, y, w: 5.7, h: 0.6, fontFace: HEAD, fontSize: 30 });
		T(s, q, { x: 7.0, y: y + 0.62, w: 5.7, h: 0.7, fontSize: 19, color: HEX.accent3 });
		if (i) rule(s, y - 0.25, HEX.accent6, 7.0, 5.73);
	});
}

// 3 · The answer up front
{
	const s = main("CONTENT", "The answer up front");
	T(s, [run("p95 latency", { fontFace: HEAD }), run(": the time by which 95% of updates had reached a peer. It is the tail users notice.")],
		{ x: M, y: 1.38, w: CW, h: 0.4, fontSize: 17, color: HEX.accent3 });
	const rows = [
		[[run("4× to 43×", { color: HEX.accent2 })], "how much longer pull’s p95 latency was than push’s, with 100 ms of delay and 8 peers"],
		[[run("0", { color: HEX.accent1 }), run(" vs ", { color: HEX.accent3, fontFace: LIGHT }), run("64", { color: HEX.accent2 })], "messages per second while nothing changes: push vs pull polling every 0.5 s"],
		[[run("2", { color: HEX.accent2 }), run(" of 12", { color: HEX.dk1 })], "eight-peer settings where pull sent fewer messages than push, and it still sent more bytes in both"],
	];
	rows.forEach(([num, text], i) => {
		const y = 2.05 + i * 1.6;
		if (i) rule(s, y - 0.12);
		T(s, num, { x: M, y, w: 4.4, h: 1.3, fontFace: HEAD, fontSize: 56, valign: "middle" });
		T(s, text, { x: 5.25, y, w: 7.4, h: 1.3, fontSize: 21, valign: "middle" });
	});
}

// =====================================================================
setSection("Hamzah · system and results (4:00 → 22:00)");

// 4 · Two strategies, built in three clicks
{
	const s = main("CONTENT", "Same ring, two ways to spread a change");
	const alt = [
		"Two 8-peer rings, push in blue and pull in orange; P0 has just written a new version.",
		"Push: every peer has the write after 4 hops, each one message delay. Pull: nobody has it yet; the write waits for the next poll.",
		"Pull: every peer polls both neighbours on a timer; after one poll P1 and P7 have the write.",
		"Pull: every peer has the write after 4 polls, each up to one interval plus a round trip.",
	];
	for (let k = 0; k < 4; k++) {
		s.addImage({ path: FIG(`strategies-step${k}.png`), x: M, y: 1.45, w: 12.1, h: 5.3, altText: alt[k], objectName: `build${k}` });
	}
}

// 5 · Research question and hypotheses
{
	const s = main("CONTENT", "What we set out to test");
	T(s, [run("How does each approach trade "), run("update speed", { fontFace: HEAD }), run(" for "), run("communication overhead", { fontFace: HEAD }), run(" as conditions change?")],
		{ x: M, y: 1.4, w: 11.5, h: 1.0, fontSize: 26 });
	T(s, "Four conditions", { x: M, y: 2.6, w: 2.2, h: 0.5, fontSize: 15, color: HEX.accent3, valign: "middle" });
	["Update rate", "Pull interval", "Network delay", "Ring size"].forEach((t, i) => {
		const x = 2.75 + i * 2.5;
		s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.6, w: 2.3, h: 0.5, rectRadius: 0.25, fill: { color: HEX.lt2 }, line: { color: HEX.lt2 } });
		T(s, t, { x, y: 2.6, w: 2.3, h: 0.5, fontSize: 16, align: "center", valign: "middle" });
	});
	const hs = [["H1", HEX.accent1, "Push spreads changes sooner"], ["H2", HEX.accent2, "Shorter pull intervals cut waiting but cost more requests"], ["H3", HEX.accent2, "Pull pays for polling even when idle"]];
	hs.forEach(([h, color, t], i) => {
		const y = 3.55 + i * 0.82;
		T(s, h, { x: M, y, w: 0.9, h: 0.6, fontFace: HEAD, fontSize: 24, color, valign: "middle" });
		T(s, t, { x: 1.6, y, w: 10.5, h: 0.6, fontSize: 22, valign: "middle" });
	});
	rule(s, 6.15);
	T(s, [run("Builds on Demers et al., "), run("Epidemic Algorithms for Replicated Database Maintenance", { italic: true }), run(", PODC 1987. Our contribution is a reproducible testbed and measurements, not a new protocol.")],
		{ x: M, y: 6.27, w: CW, h: 0.55, fontSize: 13, color: HEX.accent3 });
}

// 6 · What we built
{
	const s = main("CONTENT", "What we built: 8 processes, one TCP ring");
	s.addImage({ path: FIG("architecture.png"), x: M, y: 1.45, w: 7.4, h: 5.3, altText: "A controller process above a ring of 8 peer processes connected by TCP; every message is a 4-byte length prefix followed by JSON." });
	const notes = [
		["Real processes, real sockets", "Each peer is its own OS process and talks only to its two neighbours, over TCP."],
		["One writer per key", "Versions only increase, so there are no conflicting edits to resolve."],
		["The controller never relays", "It starts runs, schedules writes and collects logs. All sync traffic is peer to peer."],
		["One host, one clock", "Every timestamp comes from the same clock, so latency has no clock skew."],
	];
	notes.forEach(([h, b], i) => {
		const y = 1.55 + i * 1.3;
		T(s, h, { x: 8.45, y, w: 4.28, h: 0.4, fontFace: HEAD, fontSize: 19 });
		T(s, b, { x: 8.45, y: y + 0.42, w: 4.28, h: 0.8, fontSize: 15, color: HEX.accent3 });
	});
}

// 7 · Message flows
{
	const s = main("CONTENT", "Push forwards once; pull asks in one round trip");
	s.addImage({ path: FIG("message-flows.png"), x: M, y: 1.4, w: 12.1, h: 4.6, altText: "Push: P0 sends version 3 to P1, P1 forwards it to both neighbours, P0 drops the duplicate. Pull: P1 sends its versions, P0 replies with newer records, then after one interval the reply is empty." });
	const cols = [
		[run("Push: ", { fontFace: HEAD, color: HEX.accent1 }), run("2 messages per peer per update")],
		[run("Pull: ", { fontFace: HEAD, color: HEX.accent2 }), run("4 messages per peer per poll, even when the reply is empty")],
		[run("Design change: ", { fontFace: HEAD }), run("pull went from two round trips (proposal) to one")],
	];
	cols.forEach((c, i) => T(s, c, { x: M + i * 4.15, y: 6.15, w: 3.85, h: 0.7, fontSize: 16 }));
}

// 8 · Experiment design
{
	const s = main("CONTENT", "160 runs, matched seeds, fixed windows");
	const B = (i) => [{ type: "none" }, { type: "none" }, { pt: 1, color: HEX.accent6 }, { type: "none" }];
	const head = (t) => ({ text: t, options: { fontFace: HEAD, fontSize: 14, color: HEX.accent3, border: B() } });
	const cell = (t, bold) => ({ text: nb(t), options: { fontFace: bold ? HEAD : BODY, border: B() } });
	const rows = [
		[head("Parameter"), head("Values tested")],
		[cell("Update rate", 1), cell("1 per 5 s · 1 per s")],
		[cell("Pull interval", 1), cell("0.5 s · 2 s · 5 s")],
		[cell("Added one-way delay", 1), cell("0 ms · 100 ms")],
		[cell("Ring size", 1), cell("8 peers; 4 and 16 for scaling")],
		[cell("Seeds", 1), cell("5 per setting, replayed by both modes")],
	];
	s.addTable(rows, { x: M, y: 1.45, w: 7.5, colW: [2.55, 4.95], rowH: 0.42, fontFace: BODY, fontSize: 16, color: HEX.dk1, valign: "middle", margin: [0, 0.08, 0, 0] });
	T(s, "160 runs", { x: 8.7, y: 1.45, w: 4.0, h: 0.8, fontFace: HEAD, fontSize: 44 });
	T(s, "8 batches of 20, one batch at a time", { x: 8.7, y: 2.25, w: 4.0, h: 0.4, fontSize: 16, color: HEX.accent3 });
	T(s, "4 h 40 min", { x: 8.7, y: 2.85, w: 4.0, h: 0.6, fontFace: HEAD, fontSize: 32 });
	T(s, "of observation", { x: 8.7, y: 3.45, w: 4.0, h: 0.4, fontSize: 16, color: HEX.accent3 });
	s.addImage({ path: FIG("run-timeline.png"), x: M, y: 4.62, w: 12.1, h: 1.9, altText: "One run: 60 s of writes, 25 s of settling, then 20 s idle where idle traffic is measured." });
	caption(s, "Every run lasts exactly 105 s, however fast it converges, so traffic counts compare fairly.", M, 6.6, CW);
}

// 9 · Verification
{
	const s = main("CONTENT", "We only trust numbers we can recompute");
	const stats = [
		["160 / 160", "runs converged: 0 timeouts, errors, crashes or unfinished runs"],
		["58,560", "propagation samples expected, and every one present"],
		["84", "automated tests: framing, push, pull, multi-process runner, metrics"],
	];
	stats.forEach(([n, t], i) => {
		const x = M + i * 4.15;
		T(s, n, { x, y: 1.45, w: 3.9, h: 0.85, fontFace: HEAD, fontSize: 44 });
		T(s, t, { x, y: 2.3, w: 3.7, h: 0.8, fontSize: 16, color: HEX.accent3 });
	});
	T(s, "How every result in this talk was produced", { x: M, y: 3.75, w: 8, h: 0.4, fontSize: 15, color: HEX.accent3 });
	const steps = [
		"A manifest of every planned run is written before the batch starts",
		"Each run writes raw CSV logs",
		"Every metric is recomputed from the raw logs",
		"The summary refuses to report an incomplete batch",
	];
	steps.forEach((t, i) => {
		const x = M + i * 3.17;
		s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 4.25, w: 2.62, h: 1.55, rectRadius: 0.1, fill: { color: HEX.lt2 }, line: { color: HEX.lt2 } });
		T(s, [run(`${i + 1}  `, { fontFace: HEAD, color: HEX.accent3 }), run(t)], { x: x + 0.18, y: 4.4, w: 2.3, h: 1.3, fontSize: 16 });
		if (i < 3) line(s, [x + 2.68, 5.02], [x + 3.11, 5.02], HEX.accent3, 1.75, { endArrowType: "triangle" });
	});
}

// 10 · Latency vs interval
{
	const s = main("CONTENT", "Pull’s latency is set by its timer");
	T(s, [run("Pull p95 at 100 ms delay: "), run("1.8 s → 7.2 s → 17.3 s", { fontFace: HEAD, color: HEX.accent2 }), run(". Push: "), run("0.41 s", { fontFace: HEAD, color: HEX.accent1 }), run(".")],
		{ x: M, y: 1.3, w: CW, h: 0.45, fontSize: 20 });
	s.addImage({ path: PLOT("latency-by-interval-8peers-rate1.png"), x: M, y: 1.8, w: 12.1, h: 4.9, altText: "Bar chart of pull p95 latency at 0.5, 2 and 5 s intervals: 1.1, 4.6 and 12.0 s with no delay; 1.8, 7.2 and 17.3 s with 100 ms. Push stays at or below 0.41 s." });
	caption(s, "8 peers · 1 update/s · error bars: sample SD across 5 seeds · push with no added delay is under 0.01 s", M, 6.72, CW);
}

// 11 · Trade-off
{
	const s = main("CONTENT", "Every pull interval buys latency with messages");
	T(s, [run("Polling 10× as often costs 10× the messages and buys a tail about 9× shorter.")],
		{ x: M, y: 1.3, w: CW, h: 0.45, fontSize: 20 });
	s.addImage({ path: PLOT("tradeoff-8peers-100ms.png"), x: M, y: 1.8, w: 12.1, h: 4.9, altText: "p95 latency against messages per run, log scale, for 1 update every 5 s and 1 update per second. Pull's three intervals form a curve from 672 messages and 15 to 17 s down to 6,720 messages and under 2 s. Push sits at the bottom left." });
	caption(s, "8 peers · 100 ms added one-way delay · means of 5 matched seeds", M, 6.72, CW);
}

// 12 · Messages vs bytes (chart in the right 60%)
{
	const s = main("CONTENT", "Fewer messages isn’t fewer bytes");
	T(s, "At a 5 s interval, pull finally sent fewer messages than push.", { x: M, y: 1.5, w: 3.85, h: 0.95, fontSize: 19 });
	const B = [{ type: "none" }, { type: "none" }, { pt: 1, color: HEX.accent6 }, { type: "none" }];
	const c = (t, o = {}) => ({ text: nb(t), options: Object.assign({ border: B }, o) });
	const rows = [
		[c(""), c("Push", { fontFace: HEAD, color: HEX.accent1, align: "right" }), c("Pull 5 s", { fontFace: HEAD, color: HEX.accent2, align: "right" })],
		[c("Messages"), c("960", { align: "right" }), c("672", { align: "right", fontFace: HEAD })],
		[c("Kilobytes"), c("91", { align: "right", fontFace: HEAD }), c("96", { align: "right" })],
		[c("p95"), c("0.41 s", { align: "right", fontFace: HEAD }), c("17.3 s", { align: "right" })],
	];
	s.addTable(rows, { x: M, y: 2.55, w: 3.85, colW: [1.45, 1.1, 1.3], rowH: 0.45, fontFace: BODY, fontSize: 18, color: HEX.dk1, valign: "middle", margin: [0, 0.05, 0, 0] });
	T(s, "A pull message averaged 143 bytes against push’s 95: every request carries a version for each key.", { x: M, y: 4.55, w: 3.85, h: 1.3, fontSize: 16, color: HEX.accent3 });
	caption(s, "8 peers · 1 update/s · 100 ms delay · TCP/IP headers excluded", M, 6.45, 3.9);
	s.addImage({ path: PLOT("traffic-8peers-rate1-100ms.png"), x: 4.73, y: 1.45, w: 8.0, h: 5.3, altText: "Messages per run: push 960; pull 6,720, 1,696 and 672 at 0.5, 2 and 5 s. Kilobytes per run: push 91; pull 769, 212 and 96." });
}

// =====================================================================
setSection("Adi · the model (22:00 → 26:00)");

// 13 · The model
{
	const s = main("CONTENT", "Two formulas predict every message count");
	T(s, "Push", { x: M, y: 1.5, w: 3.85, h: 0.35, fontFace: HEAD, fontSize: 17, color: HEX.accent1 });
	T(s, "2 × peers × updates", { x: M, y: 1.85, w: 3.95, h: 0.55, fontSize: 27 });
	T(s, "Pull", { x: M, y: 2.6, w: 3.85, h: 0.35, fontFace: HEAD, fontSize: 17, color: HEX.accent2 });
	T(s, "4 × peers × polls", { x: M, y: 2.95, w: 3.95, h: 0.55, fontSize: 27 });
	rule(s, 3.8, HEX.accent6, M, 3.85);
	T(s, "Break-even in our 105 s runs", { x: M, y: 3.95, w: 3.85, h: 0.35, fontSize: 15, color: HEX.accent3 });
	T(s, [run("≈ 3.5 s", { fontFace: HEAD }), run(" at 1 update/s", { breakLine: true }), run("≈ 17.5 s", { fontFace: HEAD }), run(" at 1 per 5 s")], { x: M, y: 4.35, w: 3.85, h: 0.85, fontSize: 20, paraSpaceAfter: 4 });
	T(s, "If writes never paused: 2 ÷ update rate", { x: M, y: 5.4, w: 3.85, h: 0.6, fontSize: 15, color: HEX.accent3 });
	caption(s, "Lines: model · dots: measured means · 8 peers, 100 ms", M, 6.45, 3.95);
	s.addImage({ path: PLOT("crossover-model-8peers.png"), x: 4.73, y: 1.45, w: 8.0, h: 5.3, altText: "Messages per run against pull interval, log scale. The model lines pass through every measured point. Break-even is about 3.5 s at 1 update per second and 17.5 s at 1 update every 5 s." });
}

// 14 · Idle traffic (chart left, numbers right)
{
	const s = main("CONTENT", "Silence is free for push, not for pull");
	s.addImage({ path: PLOT("idle-traffic.png"), x: M, y: 1.45, w: 8.0, h: 5.3, altText: "Idle messages per second for pull: 64 at 8 peers and 0.5 s, 16 at 2 s, 6.4 at 5 s, 32 at 4 peers and 128 at 16 peers. Push sent 0 in every run." });
	const x = 8.95, w = 3.78;
	T(s, "0", { x, y: 1.45, w, h: 0.95, fontFace: HEAD, fontSize: 60, color: HEX.accent1 });
	T(s, "push messages per second while idle, in every run", { x, y: 2.4, w, h: 0.75, fontSize: 16 });
	T(s, "64/s", { x, y: 3.35, w, h: 0.95, fontFace: HEAD, fontSize: 60, color: HEX.accent2 });
	T(s, "pull at 8 peers and 0.5 s: about 5.5 million messages and 675 MB a day", { x, y: 4.3, w, h: 1.0, fontSize: 16 });
	T(s, [run("128/s", { fontFace: HEAD, color: HEX.accent2 }), run(" at 16 peers")], { x, y: 5.5, w, h: 0.45, fontSize: 20 });
	caption(s, "Last 20 s of each run, with no writes", x, 6.45, w);
}

// 15 · Scaling
{
	const s = main("CONTENT", "Bigger rings stretch both tails");
	T(s, [run("Push", { fontFace: HEAD, color: HEX.accent1 }), run(" p95 ≈ hops × 100 ms. "), run("Pull", { fontFace: HEAD, color: HEX.accent2 }), run(" stays 3.7× to 4.6× higher at every ring size.")],
		{ x: M, y: 1.3, w: CW, h: 0.45, fontSize: 20 });
	s.addImage({ path: PLOT("scaling-p95-100ms.png"), x: M, y: 1.8, w: 12.1, h: 4.9, altText: "p95 latency at 4, 8 and 16 peers: push 203, 406 and 814 ms; pull 760, 1,758 and 3,730 ms." });
	caption(s, "1 update/s · 0.5 s pull interval · 100 ms delay · traffic doubles with the ring for both", M, 6.72, CW);
}

// =====================================================================
setSection("Prabhnoor · what it means (26:00 → 30:00)");

// 16 · Decision table
{
	const s = main("CONTENT", "When would you choose each?");
	const B = [{ type: "none" }, { type: "none" }, { pt: 1, color: HEX.accent6 }, { type: "none" }];
	const head = (t) => ({ text: t, options: { fontFace: HEAD, fontSize: 15, color: HEX.accent3, border: B } });
	const c = (t) => ({ text: nb(t), options: { border: B } });
	const pick = (t, fill, color) => ({ text: t, options: { border: B, fill: { color: fill }, color, fontFace: HEAD, align: "center" } });
	const rows = [
		[head("If your system…"), head("Prefer"), head("Because")],
		[c("Updates rarely or sits idle"), pick("Push", HEX.accent4, HEX.accent1), c("It sends nothing when nothing changes")],
		[c("Needs changes everywhere fast"), pick("Push", HEX.accent4, HEX.accent1), c("Its p95 is about hops × network delay")],
		[c("Can tolerate seconds of staleness and must cap message count"), pick("Long-interval pull", HEX.accent5, HEX.accent2), c("Fewer messages, but more bytes and a long tail")],
		[c("Has peers that drop out and return"), pick("Push + occasional pull", HEX.lt2, HEX.dk1), c("The pull lets a returning peer catch up (not tested here)")],
	];
	s.addTable(rows, { x: M, y: 1.45, w: CW, colW: [4.6, 2.9, 4.63], rowH: [0.45, 0.8, 0.8, 0.8, 0.8], fontFace: BODY, fontSize: 18, color: HEX.dk1, valign: "middle", margin: [0, 0.12, 0, 0] });
	// Real systems that make each choice.
	T(s, "Where you’ve seen this", { x: M, y: 5.35, w: CW, h: 0.35, fontSize: 15, color: HEX.accent3 });
	const seen = [
		["Phone notifications", HEX.accent1, "Push over one shared connection, so the radio can sleep instead of every app polling"],
		["Bitcoin", HEX.dk1, "A hybrid: nodes push a new transaction’s ID; peers missing it pull the full transaction"],
		["Amazon Dynamo", HEX.dk1, "Replicas compare hash trees in the background and copy what’s missing: the occasional catch-up"],
	];
	seen.forEach(([name, color, text], i) => {
		T(s, [run(name, { fontFace: HEAD, fontSize: 18, color, breakLine: true }), run(text, { fontSize: 15, color: HEX.accent3 })],
			{ x: M + i * 4.15, y: 5.75, w: 3.85, h: 1.1, paraSpaceAfter: 2 });
	});
}

// 17 · Limits
{
	const s = main("CONTENT", "What our results don’t show");
	const limits = [
		"One host over TCP loopback, with delay added in our own messaging layer: no loss, jitter or bandwidth limits",
		"A stable ring: no crashes, disconnects or rejoins",
		"Regular writes and regular polls can line up, adding variance at 0 ms delay",
		"Five seeds per setting: we report means ± SD, not confidence intervals",
		"Byte counts exclude TCP/IP headers, which would add most to pull’s many small messages",
	];
	limits.forEach((t, i) => {
		const y = 1.5 + i * 0.84;
		T(s, `0${i + 1}`, { x: M, y, w: 0.8, h: 0.62, fontFace: HEAD, fontSize: 22, color: HEX.accent3, valign: "middle" });
		T(s, t, { x: 1.5, y, w: 11.2, h: 0.62, fontSize: 19, valign: "middle" });
	});
	rule(s, 5.85);
	T(s, "None of these change the direction of the results; they limit how far the exact numbers carry to a real network.", { x: M, y: 5.98, w: CW, h: 0.7, fontFace: HEAD, fontSize: 19 });
}

// 18 · Lessons and next steps
{
	const s = main("CONTENT", "What we learned, and what’s next");
	T(s, "Lessons", { x: M, y: 1.4, w: 5.7, h: 0.4, fontSize: 15, color: HEX.accent3 });
	T(s, "Next", { x: 6.9, y: 1.4, w: 5.8, h: 0.4, fontSize: 15, color: HEX.accent3 });
	const lessons = [
		["Verify before you measure", "Manifests and audits caught gaps before they reached a chart."],
		["Write down the model", "Two formulas turned a surprise into a prediction."],
		["Small details decide trust", "Matched seeds, fixed windows and one clock make the comparisons fair."],
	];
	const next = [
		["Peer outages and recovery", "Where pull should earn its keep."],
		["A push + periodic pull hybrid", "Push for speed; a slow pull so returning peers catch up."],
		["Real machines, real network", "Loss, jitter and bandwidth limits we could not model on one host."],
	];
	[[lessons, M, 5.8], [next, 6.9, 5.8]].forEach(([items, x, w]) => items.forEach(([h, b], i) => {
		const y = 1.85 + i * 1.15;
		T(s, [run(`${i + 1}  `, { color: HEX.accent3 }), run(h)], { x, y, w, h: 0.42, fontFace: HEAD, fontSize: 20 });
		T(s, b, { x: x + 0.33, y: y + 0.43, w: w - 0.33, h: 0.6, fontSize: 15, color: HEX.accent3 });
	}));
	s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M, y: 5.45, w: CW, h: 1.2, rectRadius: 0.1, fill: { color: HEX.lt2 }, line: { color: HEX.lt2 } });
	T(s, [run("The hybrid, from our model (an estimate, not a measurement): ", { fontFace: HEAD }),
		run("a pull every 30 s on top of push adds 112 messages per run, 12% more than push’s 960 at 1 update/s, and about 1 idle message per second instead of pull’s 64.")],
		{ x: M + 0.25, y: 5.6, w: CW - 0.5, h: 0.95, fontSize: 17, valign: "middle" });
}

// 19 · Takeaways
{
	const s = main("DARK", "Three takeaways");
	const P = (t) => run(t, { color: DARK.push, fontFace: HEAD });
	const Q = (t) => run(t, { color: DARK.pull, fontFace: HEAD });
	const items = [
		[P("Push"), run(" had the lower p95 in all 12 eight-peer settings, and is silent when idle")],
		[Q("Pull"), run(" is tunable, but its latency follows its timer and its polling never stops")],
		[run("The update rate decides: the rarer the updates, the more clearly "), P("push"), run(" wins")],
	];
	items.forEach((r, i) => {
		const y = 1.45 + i * 1.12;
		T(s, String(i + 1), { x: M, y, w: 0.8, h: 1.0, fontFace: HEAD, fontSize: 44, color: DARK.muted, valign: "middle" });
		T(s, r, { x: 1.55, y, w: 11.1, h: 1.0, fontSize: 25, color: DARK.text, valign: "middle" });
	});
	// Verdicts for the hypotheses set up on slide 5.
	const V = (h, color) => run(h, { fontFace: HEAD, color });
	T(s, [V("H1 ✓", DARK.push), run("   ·   "), V("H2 ✓", DARK.pull), run(" with a twist: fewer messages, never fewer bytes"), run("   ·   "), V("H3 ✓", DARK.pull)],
		{ x: M, y: 4.95, w: CW, h: 0.5, fontSize: 21, color: DARK.soft, valign: "middle" });
	rule(s, 5.75, DARK.line);
	T(s, [run("For that ticked box on the task list: "), P("push it.")], { x: M, y: 5.95, w: CW, h: 0.6, fontSize: 24, color: DARK.soft });
}

// 20 · Thank you
{
	const s = main("COVER");
	T(s, "Thank you.", { x: M, y: 1.55, w: 8.3, h: 1.05, fontFace: HEAD, fontSize: 60, color: DARK.text });
	T(s, "Questions?", { x: M, y: 2.6, w: 8.3, h: 1.05, fontFace: LIGHT, fontSize: 60, color: DARK.soft });
	T(s, [run("github.com/Rahilyw/csc466-push-vs-pull", { hyperlink: { url: "https://github.com/Rahilyw/csc466-push-vs-pull" }, color: DARK.text })], { x: M, y: 4.3, w: 8.3, h: 0.5, fontSize: 26, color: DARK.text });
	T(s, "Code, raw data and every result in this talk", { x: M, y: 4.85, w: 8.3, h: 0.4, fontSize: 17, color: DARK.muted });
	T(s, "Rahil Wijeyesekera · Hamzah Banday · Adithyakrishna Arunkumar · Prabhnoor Singh", { x: M, y: 6.3, w: 8.6, h: 0.4, fontSize: 15, color: DARK.muted });
	s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.45, y: 1.55, w: 3.28, h: 3.28, rectRadius: 0.12, fill: { color: "FFFFFF" }, line: { color: "FFFFFF" } });
	s.addImage({ path: FIG("repo-qr.png"), x: 9.6, y: 1.7, w: 2.98, h: 2.98, altText: "QR code linking to github.com/Rahilyw/csc466-push-vs-pull" });
	T(s, "Scan for the repository", { x: 9.45, y: 5.0, w: 3.28, h: 0.4, fontSize: 15, color: DARK.muted, align: "center" });
}

// =====================================================================
setSection("Backup · for questions only");
const DATA = JSON.parse(fs.readFileSync(path.join(HERE, "backup-data.json"), "utf8"));
const fmt = (v) => Math.round(v).toLocaleString("en-US");
const rateLabel = (r) => (r === 1 ? "1 per s" : "1 per 5 s");
function backupTable(s, header, rows, colW) {
	const B = [{ type: "none" }, { type: "none" }, { pt: 0.75, color: HEX.accent6 }, { type: "none" }];
	const head = header.map((t, i) => ({ text: t, options: { fontFace: HEAD, fontSize: 13, color: HEX.accent3, border: B, align: i < 3 ? "left" : "right", valign: "bottom" } }));
	const body = rows.map((r) => r.map((cell, i) => {
		const o = typeof cell === "object" ? cell : { text: cell };
		return { text: nb(o.text), options: Object.assign({ border: B, align: i < 3 ? "left" : "right" }, o.options || {}) };
	}));
	s.addTable([head, ...body], { x: M, y: 1.4, w: CW, colW, rowH: [0.55, ...body.map(() => 0.355)], fontFace: BODY, fontSize: 14, color: HEX.dk1, valign: "middle", margin: [0, 0.06, 0, 0.06] });
}

// 21 · Latency table
{
	const s = slide("BACKUP", "Latency in all 12 eight-peer settings");
	s.addNotes("Backup. Show only if asked for exact latency numbers or the 0 ms results.");
	const rows = DATA.map((d) => [rateLabel(d.rate), `${d.interval} s`, `${d.delay} ms`, fmt(d.push_med), fmt(d.pull_med), fmt(d.push_p95), fmt(d.pull_p95), d.delay ? `${(d.pull_p95 / d.push_p95).toFixed(d.pull_p95 / d.push_p95 >= 10 ? 0 : 1)}×` : "–"]);
	backupTable(s, ["Updates", "Pull interval", "Delay", "Push median (ms)", "Pull median (ms)", "Push p95 (ms)", "Pull p95 (ms)", "Pull ÷ push p95"], rows, [1.45, 1.35, 1.0, 1.7, 1.7, 1.55, 1.55, 1.83]);
	caption(s, "Means of 5 seeds; each run’s median and p95 cover every update × peer sample. Ratios at 100 ms only: at 0 ms push takes a few ms, so ratios mean little.", M, 6.25, CW);
}

// 22 · Traffic table
{
	const s = slide("BACKUP", "Traffic in all 12 eight-peer settings");
	s.addNotes("Backup. Show only if asked for exact message, byte or idle-traffic numbers.");
	const rows = DATA.map((d) => {
		const fewer = d.pull_msgs < d.push_msgs;
		return [rateLabel(d.rate), `${d.interval} s`, `${d.delay} ms`, fmt(d.push_msgs),
			{ text: fmt(d.pull_msgs), options: fewer ? { fontFace: HEAD, color: HEX.accent2 } : {} },
			(d.push_bytes / 1000).toFixed(1), (d.pull_bytes / 1000).toFixed(1), d.pull_idle.toFixed(1)];
	});
	backupTable(s, ["Updates", "Pull interval", "Delay", "Push messages", "Pull messages", "Push KB", "Pull KB", "Pull idle msg/s"], rows, [1.45, 1.35, 1.0, 1.7, 1.7, 1.55, 1.55, 1.83]);
	caption(s, "Per 105 s run, means of 5 seeds. Orange: the two settings where pull sent fewer messages. Push sent 0 idle messages in every run. TCP/IP headers excluded.", M, 6.25, CW);
}

// 23 · Method details
{
	const s = slide("BACKUP", "How we measured");
	s.addNotes("Backup. Show if asked how p95 is computed, how delay is added, or why a ring.");
	const blocks = [
		["p95 latency", "One sample per update per peer: the time from the write until that peer accepted it. Each run’s p95 is the 95th percentile of its samples, with linear interpolation. We report the mean over 5 seeds, ± sample SD."],
		["Added delay", "Each sender sleeps 100 ms before writing every frame, including empty pull replies. So every message in both modes arrives 100 ms late, one way. There is no loss, jitter or bandwidth limit."],
		["Why a ring", "It is the simplest connected topology, and the farthest peer is exactly n/2 hops away, so hop counts are easy to predict. It is the worst case for hop count, which makes the differences easy to see."],
	];
	blocks.forEach(([h, b], i) => {
		const x = M + i * 4.15;
		T(s, h, { x, y: 1.5, w: 3.85, h: 0.45, fontFace: HEAD, fontSize: 22 });
		T(s, b, { x, y: 2.05, w: 3.85, h: 3.6, fontSize: 17, color: HEX.dk1, lineSpacingMultiple: 1.1 });
	});
}

// 24 · Variance at 0 ms
{
	const s = slide("BACKUP", "Why the 0 ms results vary between seeds");
	s.addNotes("Backup. Show if asked about the wide error bars at 0 ms on slide 10.");
	T(s, "Writes and polls both run on fixed timers. With no added delay, the offset between them is set when a run starts and holds for the whole run, so a seed is consistently lucky or unlucky. This is our explanation; we did not test it separately.",
		{ x: M, y: 1.5, w: 5.2, h: 3.0, fontSize: 18 });
	const pick = (rate, iv) => DATA.filter((d) => d.rate === rate && d.interval === iv);
	const sd = (d) => `${(d.pull_med / 1000).toFixed(2)} ± ${(d.pull_med_sd / 1000).toFixed(2)} s`;
	const rows = [[0.2, 5], [0.2, 2], [1, 5], [1, 2]].map(([r, iv]) => {
		const [a, b] = pick(r, iv);
		return [`${rateLabel(r)}, pull every ${iv} s`, sd(a), sd(b)];
	});
	const B = [{ type: "none" }, { type: "none" }, { pt: 0.75, color: HEX.accent6 }, { type: "none" }];
	const head = ["Setting (8 peers)", "Pull median, 0 ms", "Pull median, 100 ms"].map((t, i) => ({ text: t, options: { fontFace: HEAD, fontSize: 14, color: HEX.accent3, border: B, align: i ? "right" : "left" } }));
	const body = rows.map((r) => r.map((t, i) => ({ text: nb(t), options: { border: B, align: i ? "right" : "left" } })));
	s.addTable([head, ...body], { x: 6.3, y: 1.5, w: 6.43, colW: [2.63, 1.9, 1.9], rowH: 0.5, fontFace: BODY, fontSize: 16, color: HEX.dk1, valign: "middle", margin: [0, 0.06, 0, 0.06] });
	caption(s, "Mean ± SD of each run’s median across 5 seeds.", 6.3, 4.2, 6.43);
}

// ---------- Write, then theme, slide-4 build, and checks ----------
function fadeOnClick(spids) {
	let id = 3;
	const steps = spids.map((spid) => {
		const [a, b, c, d, e] = [id++, id++, id++, id++, id++];
		const tgt = `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;
		return `<p:par><p:cTn id="${a}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst>`
			+ `<p:par><p:cTn id="${b}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>`
			+ `<p:par><p:cTn id="${c}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="clickEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>`
			+ `<p:set><p:cBhvr><p:cTn id="${d}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${tgt}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`
			+ `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${e}" dur="250"/>${tgt}</p:cBhvr></p:animEffect>`
			+ `</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
	}).join("");
	return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>`
		+ `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${steps}</p:childTnLst></p:cTn>`
		+ `<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>`
		+ `<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>`
		+ `</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;
}

async function finish() {
	const zip = await JSZip.loadAsync(fs.readFileSync(OUT));
	// Theme colours (pptxgenjs writes Office's palette; replace it with ours).
	const themePart = "ppt/theme/theme1.xml";
	const scheme = `<a:clrScheme name="${THEME.name}">` + Object.entries(THEME.colors).map(([k, v]) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join("") + "</a:clrScheme>";
	const theme = (await zip.file(themePart).async("string")).replace(/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/, () => scheme)
		.replace(/(<a:(?:theme|fontScheme)\b[^>]*?\bname=")[^"]*"/g, (_, h) => `${h}${THEME.name}"`);
	if (!theme.includes(scheme)) throw new Error("theme colour scheme not found");
	zip.file(themePart, theme);
	// Slide 4: steps 1-3 fade in on click.
	const s4 = "ppt/slides/slide4.xml";
	let xml = await zip.file(s4).async("string");
	const spids = [1, 2, 3].map((n) => {
		const m = xml.match(new RegExp(`<p:cNvPr id="(\\d+)" name="build${n}"`));
		if (!m) throw new Error(`slide 4 has no shape named build${n}`);
		return m[1];
	});
	if ((xml.match(/<\/p:clrMapOvr>/g) || []).length !== 1) throw new Error("unexpected slide 4 structure");
	zip.file(s4, xml.replace("</p:clrMapOvr>", `</p:clrMapOvr>${fadeOnClick(spids)}`));
	// Every colour must be six hex digits.
	for (const name of Object.keys(zip.files)) {
		if (zip.files[name].dir) { delete zip.files[name]; continue; }
		if (!name.endsWith(".xml")) continue;
		const bad = (await zip.file(name).async("string")).match(/<a:srgbClr val="((?![0-9A-Fa-f]{6}")[^"]*)"/);
		if (bad) throw new Error(`${name}: colour ${bad[1]} is not hex`);
	}
	fs.writeFileSync(OUT, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

pres.writeFile({ fileName: OUT }).then(finish).then(() => console.log(`wrote ${OUT}: ${mains.length} main slides + 4 backup`));
