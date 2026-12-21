// Build easy-to-read script documents from final-presentation-script.md:
//   docs/presentations/reading-script/push-vs-pull-script.docx      (everyone)
//   docs/presentations/reading-script/<speaker>.docx                 (one per speaker)
//
//   npm install docx@8.5.0        (once, anywhere on NODE_PATH)
//   node docs/presentations/build_reading_script.js
//
// Landscape pages with large type, one slide per page, so a speaker can read from a
// laptop screen. Edit the script, then rebuild; the deck's speaker notes come from the
// same file (build_deck.js).
"use strict";
const fs = require("fs");
const path = require("path");
const {
	Document, Packer, Paragraph, TextRun, Footer, Tab, PageNumber, HeadingLevel, AlignmentType,
	ShadingType, TabStopType, PageOrientation, Table, TableRow, TableCell, WidthType, BorderStyle,
} = require("docx");

const HERE = __dirname;
const OUT = path.join(HERE, "reading-script");
const SRC = fs.readFileSync(path.join(HERE, "final-presentation-script.md"), "utf8");

// ---------- layout ----------
const FONT = "Arial";
const MARGIN = 1008;                 // 0.7 in
const TEXT_W = 15840 - 2 * MARGIN;   // landscape Letter text width, in DXA
const SPEAKERS = {
	Rahil: { fill: "E3F1E8", ink: "1F6B45", file: "rahil" },
	Hamzah: { fill: "ECE7F7", ink: "5B3EA8", file: "hamzah" },
	Adi: { fill: "F7EEDC", ink: "8A5A00", file: "adi" },
	Prabhnoor: { fill: "E3EDF6", ink: "1E5A8A", file: "prabhnoor" },
};
const GREY = "6B7280", INK = "16181D", FLEX_FILL = "EDEEF1", CLICK = "C2410C";
const pt = (n) => n * 2;             // docx sizes are half-points

// Curly quotes and apostrophes read better at a glance.
function typo(s) {
	return s.replace(/(^|[\s(\[])"/g, "$1“").replace(/"/g, "”").replace(/'/g, "’");
}

// ---------- parse the script ----------
function parse() {
	const parts = SRC.split(/^## Slide (\d+) — (.+)$/m);
	const slides = [];
	for (let k = 1; k < parts.length; k += 3) {
		const n = Number(parts[k]), title = parts[k + 1].trim();
		const blocks = parts[k + 2].trim().split(/\n\s*\n/).map((b) => b.replace(/\s+/g, " ").trim()).filter(Boolean);
		const cue = blocks.shift();
		const m = cue.match(/⏱ \*\*(\w+)\*\* · ([\d:]+)(?: · ([\d:]+) without \[FLEX\])? · next slide at \*\*([\d:]+)\*\*/);
		if (!m) throw new Error(`slide ${n}: no timing cue`);
		const paras = [];
		for (const b of blocks) {
			const i = b.indexOf("**[FLEX]**");
			if (i < 0) { paras.push({ flex: false, text: b }); continue; }
			const before = b.slice(0, i).trim(), after = b.slice(i + 10).trim();
			if (before) paras.push({ flex: false, text: before });
			paras.push({ flex: true, text: after });
		}
		slides.push({ n, title, speaker: m[1], budget: m[2], core: m[3], at: m[4], paras });
	}
	return slides;
}

// ---------- building blocks ----------
function spoken(text, color = INK) {
	// Split out stage directions: [→ click N: …] and [→ …]
	return text.split(/(\[→ [^\]]*\])/).filter(Boolean).map((piece) => {
		const cue = piece.match(/^\[→ (.*)\]$/);
		if (!cue) return new TextRun({ text: typo(piece), color, font: FONT, size: pt(20) });
		const click = cue[1].match(/^click (\d+): (.*)$/);
		if (click) {
			return new TextRun({ text: ` CLICK ${click[1]} · ${click[2]} `, bold: true, color: "FFFFFF", font: FONT, size: pt(16),
				shading: { type: ShadingType.CLEAR, color: "auto", fill: CLICK } });
		}
		return new TextRun({ text: `▸ ${typo(cue[1])} `, italics: true, color: GREY, font: FONT, size: pt(15) });
	});
}
function para(p) {
	const base = { spacing: { line: 348, after: pt(6) * 10 } };
	if (!p.flex) return new Paragraph({ ...base, children: spoken(p.text) });
	return new Paragraph({
		...base,
		shading: { type: ShadingType.CLEAR, color: "auto", fill: FLEX_FILL },
		children: [new TextRun({ text: "FLEX · skip if behind   ", bold: true, color: GREY, font: FONT, size: pt(13) }), ...spoken(p.text, "3F444D")],
	});
}
function slideBand(s, first) {
	const sp = SPEAKERS[s.speaker];
	const shade = { type: ShadingType.CLEAR, color: "auto", fill: sp.fill };
	const time = `${s.speaker}  ·  ${s.budget}${s.core ? ` (${s.core} without FLEX)` : ""}  ·  move on at ${s.at}`;
	return [
		new Paragraph({
			heading: HeadingLevel.HEADING_2, shading: shade, keepNext: true, keepLines: true,
			spacing: { before: first ? 0 : 480, after: 0 },
			children: [
				new TextRun({ text: `Slide ${s.n}   `, bold: true, color: sp.ink, font: FONT, size: pt(18) }),
				new TextRun({ text: typo(s.title), bold: true, color: INK, font: FONT, size: pt(22) }),
			],
		}),
		new Paragraph({
			shading: shade, keepNext: true, spacing: { before: 0, after: 200 },
			children: [new TextRun({ text: time, bold: true, color: sp.ink, font: FONT, size: pt(15) })],
		}),
	];
}
function note(text, opts = {}) {
	return new Paragraph({ spacing: { before: pt(6) * 10, after: 0 }, children: [new TextRun({ text, font: FONT, size: pt(16), bold: true, color: GREY, ...opts })] });
}
function line(text, size = 16, opts = {}) {
	return new Paragraph({ spacing: { after: pt(4) * 10, line: 300 }, children: [new TextRun({ text, font: FONT, size: pt(size), color: INK, ...opts })] });
}
function table(rows, widths, { head = true, size = 15, fills = [], pad = 60 } = {}) {
	const border = { style: BorderStyle.SINGLE, size: 4, color: "D5D8DE" };
	const borders = { top: border, bottom: border, left: border, right: border };
	return new Table({
		width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
		columnWidths: widths,
		rows: rows.map((r, i) => new TableRow({
			children: r.map((c, j) => new TableCell({
				width: { size: widths[j], type: WidthType.DXA },
				borders,
				shading: fills[i] ? { type: ShadingType.CLEAR, color: "auto", fill: fills[i] } : (head && i === 0 ? { type: ShadingType.CLEAR, color: "auto", fill: "F1F2F4" } : undefined),
				margins: { top: pad, bottom: pad, left: 120, right: 120 },
				children: [new Paragraph({ alignment: j === 0 ? AlignmentType.LEFT : AlignmentType.LEFT, children: [new TextRun({ text: c, font: FONT, size: pt(size), bold: head && i === 0, color: INK })] })],
			})),
		})),
	});
}
function legend() {
	return [
		note("How to read this", { color: INK, size: pt(18) }),
		new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: "Big black text is what you say. ", font: FONT, size: pt(16), color: INK }),
			new TextRun({ text: "▸ Grey italics ", italics: true, font: FONT, size: pt(16), color: GREY }),
			new TextRun({ text: "tell you where to point; don’t read them out.", font: FONT, size: pt(16), color: INK })] }),
		new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: " CLICK 1 · … ", bold: true, color: "FFFFFF", font: FONT, size: pt(15), shading: { type: ShadingType.CLEAR, color: "auto", fill: CLICK } }),
			new TextRun({ text: "  means press next at that moment (slide 4 builds in three clicks).", font: FONT, size: pt(16), color: INK })] }),
		new Paragraph({ spacing: { after: 120 }, shading: { type: ShadingType.CLEAR, color: "auto", fill: FLEX_FILL }, children: [
			new TextRun({ text: "FLEX · skip if behind   ", bold: true, color: GREY, font: FONT, size: pt(13) }),
			new TextRun({ text: "Shaded paragraphs are Hamzah’s buffer: say them if on time, skip them if the clock is behind.", font: FONT, size: pt(16), color: "3F444D" })] }),
		new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: "The coloured bar on each page shows who speaks, how long the slide gets, and the clock time to move to the next slide.", font: FONT, size: pt(16), color: INK })] }),
	];
}

// ---------- documents ----------
const slides = parse();
const groups = Object.keys(SPEAKERS).map((name) => {
	const own = slides.filter((s) => s.speaker === name);
	const first = own[0], last = own[own.length - 1];
	const prevAt = first.n === 1 ? "0:00" : slides[first.n - 2].at;
	return { name, own, range: `${first.n}–${last.n}`, from: prevAt, to: last.at };
});
const nextSpeaker = (g) => groups[groups.indexOf(g) + 1];

function slidePages(g, firstBreak) {
	const out = [];
	g.own.forEach((s, i) => {
		if (i === 0) out.push(new Paragraph({
			heading: HeadingLevel.HEADING_1, pageBreakBefore: firstBreak, spacing: { after: pt(8) * 10 }, keepNext: true,
			children: [new TextRun({ text: `${g.name}  ·  slides ${g.range}  ·  ${g.from} → ${g.to}`, bold: true, color: SPEAKERS[g.name].ink, font: FONT, size: pt(26) })],
		}));
		out.push(...slideBand(s, i === 0), ...s.paras.map(para));
		if (i === g.own.length - 1) {
			const nx = nextSpeaker(g);
			out.push(nx ? note(`→ Hand over to ${nx.name} at ${s.at}.`) : note("→ 30:00. Stop and take questions. Backup slides 21–24 answer the likely ones."));
		}
	});
	return out;
}

function documentFor(children) {
	return new Document({
		creator: "CSC 466 push vs pull team",
		title: "Push vs Pull reading script",
		styles: {
			default: {
				document: { run: { font: FONT, size: pt(20) } },
				heading1: { run: { font: FONT, size: pt(26), bold: true }, paragraph: { spacing: { before: 0, after: 160 }, keepNext: true } },
				heading2: { run: { font: FONT, size: pt(22), bold: true }, paragraph: { spacing: { before: 0, after: 200 }, keepNext: true } },
			},
		},
		sections: [{
			properties: { page: { size: { width: 12240, height: 15840, orientation: PageOrientation.LANDSCAPE }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } } },
			footers: { default: new Footer({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: TEXT_W }],
				children: [new TextRun({ text: "Push vs Pull · reading script", font: FONT, size: pt(11), color: GREY }), new TextRun({ children: [new Tab(), "page ", PageNumber.CURRENT], font: FONT, size: pt(11), color: GREY })] })] }) },
			children,
		}],
	});
}

function cover(title, subtitle) {
	return [
		new Paragraph({ heading: HeadingLevel.TITLE, spacing: { after: 80 }, children: [new TextRun({ text: title, bold: true, font: FONT, size: pt(36), color: INK })] }),
		new Paragraph({ spacing: { after: 280 }, children: [new TextRun({ text: subtitle, font: FONT, size: pt(18), color: GREY })] }),
	];
}

async function write(name, doc) {
	fs.mkdirSync(OUT, { recursive: true });
	fs.writeFileSync(path.join(OUT, name), await Packer.toBuffer(doc));
	console.log(`wrote reading-script/${name}`);
}

(async () => {
	// Everyone: cover, speaker split, checkpoints, then every slide.
	const speakerRows = [["Speaker", "Slides", "Time", "Clock"], ...groups.map((g) => [g.name === "Hamzah" ? "Hamzah (lead)" : g.name, g.range,
		g.name === "Hamzah" ? "18:00 (about 15:25 without FLEX)" : "4:00", `${g.from} → ${g.to}`])];
	const checkRows = [["Slide", "Speaker", "Time", "Move on at", "If Hamzah cuts every FLEX"]];
	let flexClock = 0;
	const sec = (t) => { const [m, s] = t.split(":").map(Number); return m * 60 + s; };
	const clock = (v) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
	slides.forEach((s) => { flexClock += sec(s.core || s.budget); checkRows.push([`${s.n}  ${typo(s.title)}`, s.speaker, s.budget, s.at, clock(flexClock)]); });
	const all = [
		...cover("Push vs Pull: reading script", "CSC 466 final presentation · 30 minutes · 20 slides · four speakers"),
		table(speakerRows, [3400, 1800, 4800, 3824], { size: 16, fills: [null, ...groups.map((g) => SPEAKERS[g.name].fill)] }),
		...legend(),
		new Paragraph({ pageBreakBefore: true, heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: "Rehearsal checkpoints", bold: true, font: FONT, size: pt(24), color: INK })] }),
		line("Start a stopwatch at 0:00. At each handover the next speaker checks the clock. More than 20 seconds behind: Hamzah skips FLEX paragraphs until it catches up.", 14, { color: GREY }),
		table(checkRows, [6200, 1900, 1300, 1900, 2524], { size: 12, pad: 25, fills: [null, ...slides.map((s) => SPEAKERS[s.speaker].fill)] }),
		...groups.flatMap((g) => slidePages(g, true)),
	];
	await write("push-vs-pull-script.docx", documentFor(all));

	// One per speaker: a short cover, then only their slides.
	for (const g of groups) {
		const prev = groups[groups.indexOf(g) - 1];
		const children = [
			...cover(`${g.name}: your part`, `Push vs Pull · slides ${g.range} · you speak from ${g.from} to ${g.to}`),
			line(prev ? `You take over from ${prev.name} at ${g.from}.` : "You open the talk at 0:00.", 18),
			line(nextSpeaker(g) ? `You hand over to ${nextSpeaker(g).name} at ${g.to}.` : "You close the talk at 30:00 and open questions.", 18),
			...legend(),
			...slidePages(g, true),
		];
		await write(`${SPEAKERS[g.name].file}.docx`, documentFor(children));
	}
})();
