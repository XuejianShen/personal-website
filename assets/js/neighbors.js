/* Who are my neighbors? One piece of gas to move through a galaxy, with the pieces it pushes on in four methods.
   gas.webp is a picture of a simulated galaxy's gas, points.bin places about 1,300 pieces along it (uint16 pairs, x over the
   width and y over the height). Everything else is worked out here, in two dimensions and by each method's own rule:
   particles   two pieces are neighbors when one lies inside the other's cubic spline (as many neighbors as 64 in three dimensions)
   grid        squares split where the pieces are crowded, never by more than one step between neighbors; neighbors share an edge
   mesh        Voronoi cells; neighbors share an edge
   meshfree    every place is shared among the pieces around it (Hopkins 2015; as many as 32 in three dimensions)
   Without this script the figure is a plain picture. */
(function () {
	'use strict';
	const figure = document.querySelector('.near');
	if (!figure || !window.fetch) return;
	const zh = document.documentElement.lang.startsWith('zh');
	const reduce = matchMedia('(prefers-reduced-motion: reduce)');
	const stage = figure.querySelector('.pulls-stage');
	const canvas = figure.querySelector('canvas');
	const count = figure.querySelector('.pulls-count');
	const buttons = [...figure.querySelectorAll('[data-way]')];
	const screen = canvas.getContext('2d');
	let context = screen;                                  // where the drawing goes
	const TALL = 9 / 16;                                   // the stage, in units of its width
	const GOLD = '244, 190, 98';
	const MANY = { particles: 19.3, meshfree: 12.2 };      // neighbors in the plane: 64 and 32 in space, to the power 2/3 and rescaled
	let way = 'mesh', n = 0, px, py, ink, gas;             // the pieces, their colors, the picture
	let bins, NX, NY, BIN;                                 // pieces sorted into squares, for quick searches
	let cells, leaves, tree, reach = {}, inked = false;         // what each method needs
	let base = null, old = null, fade = 1;                 // the galaxy as the method sees it
	let bases = {}, jobs = {};                             // the same for every method, and the work still to do for it
	let view = { x: 0, y: 0, w: 1 }, k = 1;                // the part of the galaxy on show, and pixels per unit
	let at = { x: .4, y: .25 }, goal = null, clock = 0, last = 0;
	let visible = false, wanted = !reduce.matches, touched = false, frame = 0;
	let wide = 0, high = 0, scale = 1;
	let thin = 1, fat = 1;                                 // line widths: in the whole picture, and in the magnifying glass
	const X = x => (x - view.x) * k, Y = y => (y - view.y) * k;

	function sortPieces() {
		BIN = 1 / 40; NX = 40; NY = Math.ceil(TALL / BIN);
		bins = Array.from({ length: NX * NY }, () => []);
		for (let i = 0; i < n; i++) bins[Math.min(Math.floor(py[i] / BIN), NY - 1) * NX + Math.min(Math.floor(px[i] / BIN), NX - 1)].push(i);
	}
	function around(x, y, r) {
		const out = [];
		const s = r + slack, a = Math.max(Math.floor((x - s) / BIN), 0), b = Math.min(Math.floor((x + s) / BIN), NX - 1);
		const c = Math.max(Math.floor((y - s) / BIN), 0), d = Math.min(Math.floor((y + s) / BIN), NY - 1);
		for (let q = c; q <= d; q++) for (let p = a; p <= b; p++) for (const i of bins[q * NX + p]) if ((px[i] - x) ** 2 + (py[i] - y) ** 2 < r * r) out.push(i);
		return out;
	}

	/* The gas makes room for the piece: the others step back just enough to leave it one piece's share of space. */
	let moved = [], slack = 0, fresh = new Map(), span = 0;
	function settle() {                                    // everything back in its place
		for (const [i, u, v] of moved) { px[i] = u; py[i] = v; }
		moved = []; slack = 0; fresh.clear();
	}
	function makeRoom(x, y) {
		settle();
		span = reachAt(x, y, MANY.particles);
		if (way === 'grid') return;
		const room = span * span / MANY.particles, far = 1.5 * span;
		for (const i of around(x, y, far)) {
			const d = Math.max(Math.hypot(px[i] - x, py[i] - y), 1e-6), more = (Math.sqrt(d * d + room) - d) * (1 - (d / far) ** 2) ** 2;
			moved.push([i, px[i], py[i], (px[i] - x) / d * more, (py[i] - y) / d * more]);
		}
		for (const [i, u, v, a, b] of moved) { px[i] = Math.min(Math.max(u + a, .0005), .9995); py[i] = Math.min(Math.max(v + b, .0005), TALL - .0005); }
		slack = Math.sqrt(room);
		if (way === 'mesh') for (const i of around(x, y, 1.45 * far)) fresh.set(i, cut(cell(px[i], py[i], i), px[i], py[i], x, y, -2));
	}

	/* ---- moving mesh: a cell is cut out of the plane by the halfway line to each piece nearby ---- */
	function cut(shape, x, y, u, v, name) {
		const mx = (x + u) / 2, my = (y + v) / 2, dx = u - x, dy = v - y, out = [];
		for (let i = 0; i < shape.length; i++) {
			const a = shape[i], b = shape[(i + 1) % shape.length];           // each corner carries the name of the edge that leaves it
			const s = (a.x - mx) * dx + (a.y - my) * dy, t = (b.x - mx) * dx + (b.y - my) * dy;
			if (s <= 0) out.push(a);
			if (s <= 0 !== t <= 0) { const f = s / (s - t); out.push({ x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y), to: s <= 0 ? name : a.to }); }
		}
		return out;
	}
	function cell(x, y, self) {
		let shape = [{ x: 0, y: 0, to: -1 }, { x: 1, y: 0, to: -1 }, { x: 1, y: TALL, to: -1 }, { x: 0, y: TALL, to: -1 }];
		let done = 0;
		for (let r = BIN; r < 2; r *= 1.6) {
			const near = around(x, y, r).filter(i => i !== self).map(i => [(px[i] - x) ** 2 + (py[i] - y) ** 2, i]).filter(p => p[0] >= done).sort((a, b) => a[0] - b[0]);
			for (const [, i] of near) shape = cut(shape, x, y, px[i], py[i], i);
			done = r * r;
			if (r > 2 * Math.sqrt(Math.max(...shape.map(p => (p.x - x) ** 2 + (p.y - y) ** 2)))) break;
		}
		return shape;
	}
	const cellOf = i => fresh.get(i) || cells[i];
	const sides = shape => shape.map((a, i) => ({ a, b: shape[(i + 1) % shape.length], to: a.to })).filter(s => s.to >= 0 && Math.hypot(s.a.x - s.b.x, s.a.y - s.b.y) > 2e-4);

	/* ---- adaptive grid: 16 by 9 squares, split in four where three or more pieces share one ---- */
	const FINE = 512;                                      // the finest squares, per width
	function buildGrid() {
		const make = (x, y, s, list) => ({ x, y, s, list, kids: null });
		const split = c => {
			const h = c.s / 2;
			c.kids = [0, 1, 2, 3].map(q => make(c.x + (q & 1) * h, c.y + (q >> 1) * h, h, []));
			for (const i of c.list) c.kids[(px[i] * FINE >= c.x + h ? 1 : 0) + (py[i] * FINE >= c.y + h ? 2 : 0)].list.push(i);
		};
		tree = [];
		for (let q = 0; q < 9; q++) for (let p = 0; p < 16; p++) tree.push(make(p * 32, q * 32, 32, []));
		for (let i = 0; i < n; i++) tree[Math.min(Math.floor(py[i] * 16), 8) * 16 + Math.min(Math.floor(px[i] * 16), 15)].list.push(i);
		const grow = c => { if (c.list.length > 2 && c.s > 2) split(c); if (c.kids) c.kids.forEach(grow); };
		tree.forEach(grow);
		for (let again = true; again;) {                   // neighbors differ by one step at most, corners included
			again = false;
			for (const c of listLeaves()) for (const [u, v] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
				const o = leafAt(c.x + (u < 0 ? -1 : u ? c.s : c.s / 2), c.y + (v < 0 ? -1 : v ? c.s : c.s / 2));
				if (o && !o.kids && o.s > 2 * c.s) { split(o); again = true; }
			}
		}
		leaves = listLeaves();
	}
	function listLeaves() { const out = [], look = c => { if (c.kids) c.kids.forEach(look); else out.push(c); }; tree.forEach(look); return out; }
	function leafAt(x, y) {                                 // in units of the finest squares
		if (x < 0 || y < 0 || x >= FINE || y >= FINE * TALL) return null;
		let c = tree[Math.floor(y / 32) * 16 + Math.floor(x / 32)];
		while (c.kids) c = c.kids[(x >= c.x + c.s / 2 ? 1 : 0) + (y >= c.y + c.s / 2 ? 2 : 0)];
		return c;
	}
	function touching(c) {
		const out = [];
		for (const o of leaves) {
			const w = Math.min(o.x + o.s, c.x + c.s) - Math.max(o.x, c.x), h = Math.min(o.y + o.s, c.y + c.s) - Math.max(o.y, c.y);
			if (w === 0 && h > 0) { const x = o.x < c.x ? c.x : o.x, y = Math.max(o.y, c.y); out.push({ o, a: [x, y], b: [x, y + h] }); }
			if (h === 0 && w > 0) { const y = o.y < c.y ? c.y : o.y, x = Math.max(o.x, c.x); out.push({ o, a: [x, y], b: [x + w, y] }); }
		}
		return out;
	}

	/* ---- the two kinds of particles: the cubic spline, reaching as far as it takes to hold a set number of neighbors ---- */
	const spline = q => q >= 1 ? 0 : q < .5 ? 1 - 6 * q * q + 6 * q * q * q : 2 * (1 - q) ** 3;
	function reachAt(x, y, many, self = 0) {
		let lo = 0, hi = .012;
		const held = h => { let s = self; for (const i of around(x, y, h)) s += spline(Math.hypot(px[i] - x, py[i] - y) / h); return s * 40 / 7; };
		while (held(hi) < many && hi < .4) hi *= 1.4;
		for (let i = 0; i < 14; i++) { const h = (lo + hi) / 2; if (held(h) < many) lo = h; else hi = h; }
		return (lo + hi) / 2;
	}
	/* What one place knows about the pieces around it: their shares, their total, and the matrix that makes the faces exact. */
	function shares(x, y, h, dot) {
		const list = around(x, y, h).map(i => ({ i, x: px[i], y: py[i] }));
		if (dot && Math.hypot(dot.x - x, dot.y - y) < h) list.push({ i: -1, x: dot.x, y: dot.y });
		let sum = 0, a = 0, b = 0, c = 0;
		for (const p of list) { p.w = spline(Math.hypot(p.x - x, p.y - y) / h); sum += p.w; }
		for (const p of list) { p.w /= sum; const u = p.x - x, v = p.y - y; a += u * u * p.w; b += u * v * p.w; c += v * v * p.w; }
		const det = a * c - b * b;
		return { list, room: 7 * Math.PI * h * h / 40 / sum, m: [c / det, -b / det, a / det] };
	}
	function faces(x, y) {
		const h = reachAt(x, y, MANY.meshfree, 1), me = { x, y }, mine = shares(x, y, h, me), out = [];
		const near = new Set(mine.list.map(p => p.i));
		for (const i of around(x, y, 3.5 * h)) if (Math.hypot(px[i] - x, py[i] - y) < reach.meshfree[i]) near.add(i);
		near.delete(-1);
		for (const i of near) {
			const their = shares(px[i], py[i], reach.meshfree[i], me);
			const p = (mine.list.find(q => q.i === i) || { w: 0 }).w, q = (their.list.find(q => q.i === -1) || { w: 0 }).w;
			const u = px[i] - x, v = py[i] - y, [a, b, c] = mine.m, [d, e, f] = their.m;
			const ax = mine.room * p * (a * u + b * v) + their.room * q * (d * u + e * v), ay = mine.room * p * (b * u + c * v) + their.room * q * (e * u + f * v);
			out.push({ i, ax, ay, size: Math.hypot(ax, ay) });
		}
		const most = Math.max(...out.map(p => p.size));
		return { h, list: out.filter(p => p.size > .01 * most) };
	}

	/* ---- the galaxy as each method sees it ---- */
	const color = (c, a) => 'rgb(' + c.map(v => Math.round(v)).join(' ') + (a === undefined ? '' : ' / ' + a) + ')';
	function average(test, x0, y0, x1, y1) {                // of the picture, over a shape
		const W = gas.width, H = gas.height, s = [0, 0, 0]; let m = 0;
		for (let q = Math.max(Math.floor(y0 * W), 0); q < Math.min(y1 * W, H); q++) for (let p = Math.max(Math.floor(x0 * W), 0); p < Math.min(x1 * W, W); p++) {
			if (test && !test((p + .5) / W, (q + .5) / W)) continue;
			const o = (q * W + p) * 4; for (let c = 0; c < 3; c++) s[c] += gas.data[o + c]; m++;
		}
		return m ? s.map(v => v / m) : null;
	}
	const pixel = (x, y) => { const o = (Math.min(Math.floor(y * gas.width), gas.height - 1) * gas.width + Math.min(Math.floor(x * gas.width), gas.width - 1)) * 4; return [gas.data[o], gas.data[o + 1], gas.data[o + 2]]; };
	/* Long sums are done in short turns, so that the page never stands still for long: what the first view needs in quick
	   succession, the rest when the browser has time. now() does what is left of one at once. */
	function now(job) { let turn; do turn = job.next(); while (!turn.done); return turn.value; }
	const soon = f => setTimeout(f, 0), rest = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 150 }) : f => setTimeout(f, 8);
	const inTurns = (job, wait) => new Promise((yes, no) => wait(function turn() {
		try {
			settle();
			for (const end = performance.now() + 12; performance.now() < end;) { const { done, value } = job.next(); if (done) return yes(value); }
			wait(turn);
		} catch (error) { no(error); }
	}));
	function* prepare() {                                   // what the first view needs
		cells = []; ink = [];
		for (let i = 0; i < n; i++) {
			const shape = cells[i] = cell(px[i], py[i], i), xs = shape.map(p => p.x), ys = shape.map(p => p.y);
			const inside = (x, y) => shape.every((a, j) => { const b = shape[(j + 1) % shape.length]; return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0; });
			ink[i] = average(inside, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) || pixel(px[i], py[i]);
			if (i % 10 === 9) yield;
		}
		reach.particles = yield* reaches('particles');
	}
	function* reaches(name) {
		const out = new Float32Array(n);
		for (let i = 0; i < n; i++) { out[i] = reachAt(px[i], py[i], MANY[name]); if (i % 20 === 19) yield; }
		return out;
	}
	function* paintLeaves() {
		buildGrid(); yield;
		for (const [i, c] of leaves.entries()) {
			c.ink = average(null, c.x / FINE, c.y / FINE, (c.x + c.s) / FINE, (c.y + c.s) / FINE) || pixel((c.x + c.s / 2) / FINE, (c.y + c.s / 2) / FINE);
			if (i % 20 === 19) yield;
		}
		inked = true;
	}
	function outline(c, shape) { shape.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.y)) : c.moveTo(X(p.x), Y(p.y))); c.closePath(); }
	function trace(c, shape) { c.beginPath(); outline(c, shape); }

	/* A soft picture, in a rectangle: how far each piece's share of a place reaches. A dot takes part, in gold. */
	let hs = null;
	const sheet = document.createElement('canvas'), pen = sheet.getContext('2d', { willReadFrequently: true });
	function develop(picture) { sheet.width = picture.width; sheet.height = picture.height; pen.putImageData(picture, 0, 0); return sheet; }
	function* reachField() {                                // the reach at any place, from a coarse table
		const w = 97, h = 55, t = new Float32Array(w * h);
		for (let q = 0; q < h; q++) { for (let p = 0; p < w; p++) t[q * w + p] = reachAt(p / 96, q / 96, MANY.meshfree); yield; }
		return (x, y) => {
			const u = Math.min(Math.max(x * 96, 0), 95.999), v = Math.min(Math.max(y * 96, 0), 53.999), p = Math.floor(u), q = Math.floor(v), a = u - p, b = v - q, o = q * w + p;
			return (t[o] * (1 - a) + t[o + 1] * a) * (1 - b) + (t[o + w] * (1 - a) + t[o + w + 1] * a) * b;
		};
	}
	function* soft(x0, y0, step, w, h, dot) {
		const picture = new ImageData(w, h), mine = dot && pixel(dot.x, dot.y);
		for (let q = 0; q < h; q++, yield) for (let p = 0; p < w; p++) {
			const x = x0 + (p + .5) * step, y = y0 + (q + .5) * step, r = hs(x, y), o = (q * w + p) * 4;
			let own = dot ? spline(Math.hypot(dot.x - x, dot.y - y) / r) : 0;
			let sum = own, one = own, two = 0, a = 0, b = 0, c = 0;
			if (dot) { a = own * mine[0]; b = own * mine[1]; c = own * mine[2]; }
			const e = r + slack, p0 = Math.max(Math.floor((x - e) / BIN), 0), p1 = Math.min(Math.floor((x + e) / BIN), NX - 1), q1 = Math.min(Math.floor((y + e) / BIN), NY - 1);
			for (let v = Math.max(Math.floor((y - e) / BIN), 0); v <= q1; v++) for (let u = p0; u <= p1; u++) for (const i of bins[v * NX + u]) {
				const d = (px[i] - x) ** 2 + (py[i] - y) ** 2;
				if (d >= r * r) continue;
				const f = spline(Math.sqrt(d) / r), t = ink[i];
				sum += f; a += f * t[0]; b += f * t[1]; c += f * t[2];
				if (f > one) { two = one; one = f; } else if (f > two) two = f;
			}
			if (!sum) continue;
			const even = (one - two) / (one + two), line = 1 - .42 * Math.exp(-even * even * 55), g = Math.min(own / sum * 2.1, .95);     // darker where two pieces share a place evenly
			picture.data[o] = (a / sum * (1 - g) + 244 * g) * line; picture.data[o + 1] = (b / sum * (1 - g) + 190 * g) * line; picture.data[o + 2] = (c / sum * (1 - g) + 98 * g) * line; picture.data[o + 3] = 255;
		}
		return picture;
	}
	function* smooth(w, h) {
		const step = view.w / w, sum = new Float32Array(w * h), rgb = new Float32Array(w * h * 3), picture = new ImageData(w, h);
		for (let i = 0; i < n; i++) {
			if (i % 20 === 19) yield;
			const r = reach.particles[i], x = (px[i] - view.x) / step, y = (py[i] - view.y) / step, s = r / step, t = ink[i], m = 1 / (s * s);
			if (x + s < 0 || y + s < 0 || x - s > w || y - s > h) continue;
			for (let q = Math.max(Math.ceil(y - s), 0); q < Math.min(y + s, h); q++) for (let p = Math.max(Math.ceil(x - s), 0); p < Math.min(x + s, w); p++) {
				const d = (p + .5 - x) ** 2 + (q + .5 - y) ** 2, o = q * w + p; if (d >= s * s) continue;
				const f = m * spline(Math.sqrt(d) / s);
				const v = f * (Math.PI / MANY.particles) * r * r / (step * step); sum[o] += v; rgb[o * 3] += v * t[0]; rgb[o * 3 + 1] += v * t[1]; rgb[o * 3 + 2] += v * t[2];
			}
		}
		for (let o = 0; o < w * h; o++) { const s = sum[o] || 1; for (let c = 0; c < 3; c++) picture.data[o * 4 + c] = rgb[o * 3 + c] / s; picture.data[o * 4 + 3] = 255; }
		return picture;
	}
	const seen = (x, y, r) => X(x + r) > 0 && X(x - r) < wide && Y(y + r) > 0 && Y(y - r) < high;
	function dots(c, size, alpha) { c.fillStyle = 'rgba(235, 240, 255, ' + alpha + ')'; c.beginPath(); for (let i = 0; i < n; i++) if (seen(px[i], py[i], .005)) { c.moveTo(X(px[i]) + size, Y(py[i])); c.arc(X(px[i]), Y(py[i]), size, 0, 2 * Math.PI); } c.fill(); }
	const fineness = () => Math.min(Math.round(wide), 760), tallness = w => Math.max(Math.round(w * high / wide), 2);
	function paint(c, close, here, picture) {               // the galaxy in the current view; picture: a soft picture made before
		const thick = close ? 1.6 * fat : thin;
		c.lineWidth = thick;
		if (way === 'mesh') {
			const some = [];
			for (let i = 0; i < n; i++) if (seen(px[i], py[i], here ? .7 * reach.particles[i] : .06)) some.push(i);
			for (const i of some) { trace(c, cellOf(i)); c.fillStyle = color(ink[i]); c.fill(); if (!here) { c.strokeStyle = c.fillStyle; c.stroke(); } }
			c.strokeStyle = 'rgba(3, 5, 14, .85)'; c.beginPath();
			for (const i of some) outline(c, cellOf(i));
			c.stroke();
		}
		if (way === 'grid') {
			const some = leaves.filter(o => seen((o.x + o.s / 2) / FINE, (o.y + o.s / 2) / FINE, o.s / FINE)), box = o => [X(o.x / FINE), Y(o.y / FINE), o.s / FINE * k, o.s / FINE * k];
			for (const o of some) { c.fillStyle = color(o.ink); const [x, y, w, h] = box(o); c.fillRect(x - .3, y - .3, w + .6, h + .6); }
			c.strokeStyle = 'rgba(3, 5, 14, .85)'; c.beginPath();
			for (const o of some) c.rect(...box(o));
			c.stroke();
		}
		const w = Math.max(here ? Math.round(way === 'particles' ? Math.min(wide / 2, 60) : Math.min(close ? wide / 2 : wide, 120)) : fineness(), 2), h = tallness(w);
		if (way === 'particles') {
			c.drawImage(develop(picture || now(smooth(w, h))), 0, 0, wide, high);
			if (!close) { c.strokeStyle = 'rgba(235, 240, 255, .16)'; for (let i = 0; i < n; i += 23) { if (!seen(px[i], py[i], reach.particles[i])) continue; c.beginPath(); c.arc(X(px[i]), Y(py[i]), reach.particles[i] * k, 0, 2 * Math.PI); c.stroke(); } }
			dots(c, close ? 2.6 * fat : 1.5 * thick, .8);
		}
		if (way === 'meshfree') { c.drawImage(develop(picture || now(soft(view.x, view.y, view.w / w, w, h, here && at))), 0, 0, wide, high); dots(c, close ? 2.2 * fat : 1.2 * thick, close ? .7 : .45); }
	}
	function* build(name, into) {                           // the whole galaxy as one method sees it, kept until the size changes
		if (name === 'grid' && !inked) yield* paintLeaves();
		if (name === 'meshfree') { reach.meshfree = reach.meshfree || (yield* reaches(name)); hs = hs || (yield* reachField()); }
		const w = Math.max(fineness(), 2), h = tallness(w), picture = name === 'particles' ? yield* smooth(w, h) : name === 'meshfree' ? yield* soft(view.x, view.y, view.w / w, w, h) : null;
		const out = document.createElement('canvas'), was = way; out.width = canvas.width; out.height = canvas.height;
		const c = out.getContext('2d'); c.setTransform(scale, 0, 0, scale, 0, 0); way = name; paint(c, false, false, picture); way = was;
		into[name] = out;
	}
	function baseOf(name) { settle(); if (!bases[name]) now(jobs[name]); return bases[name]; }
	function* others(mine) { for (const name in mine) if (mine === jobs && !bases[name]) yield* mine[name]; }

	/* A magnifying glass: the surroundings of the piece, drawn again at a larger size in the corner away from it. */
	/* A round window on the piece's surroundings. It is drawn as a square out of sight and cut round in one go: a round edge
	   around every small cell would be far too slow without a graphics chip. */
	const panes = [0, 1].map(() => document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
	function through(cx, cy, R, zoom, close) {
		const was = [view, k, wide, high];
		const pane = panes[close ? 0 : 1], side = Math.ceil(2 * R * scale / 32) * 32;
		if (pane.canvas.width < side || pane.canvas.width > 2 * side) pane.canvas.width = pane.canvas.height = side;
		context = pane; context.setTransform(scale, 0, 0, scale, 0, 0);
		view = { x: at.x - R / zoom, y: at.y - R / zoom, w: 2 * R / zoom }; k = zoom; wide = high = 2 * R;
		context.fillStyle = '#040815'; context.fillRect(0, 0, wide, high);
		paint(context, close, true);
		const number = show[way](at.x, at.y, close); piece(close ? 7 * fat : 4 * Math.max(thin, .8));
		[view, k, wide, high] = was; context = screen;
		context.save(); context.beginPath(); context.arc(cx, cy, R, 0, 2 * Math.PI); context.clip();
		context.drawImage(pane.canvas, 0, 0, 2 * R * scale, 2 * R * scale, cx - R, cy - R, 2 * R, 2 * R); context.restore();
		return number;
	}
	let corner = 1, slide = 1;
	function magnify(step) {
		const R = Math.min(high * .33, 200); fat = Math.max(Math.min(R / 190, 1), .5);
		const gap = Math.max(wide * .018, 8);
		const u = X(at.x) / wide, v = Y(at.y) / high;
		if (corner > 0 ? u > .6 && v < .85 : u < .4 && v < .85) corner = -corner;
		slide += (corner - slide) * (1 - Math.exp(-step * 8)); if (Math.abs(corner - slide) < .002) slide = corner;
		const cx = wide / 2 + slide * (wide / 2 - R - gap), cy = R + gap, zoom = R / (1.32 * span), small = R / zoom * k, ox = X(at.x), oy = Y(at.y);
		const d = Math.hypot(cx - ox, cy - oy), lean = Math.atan2(cy - oy, cx - ox), open = Math.acos(Math.max(Math.min((small - R) / d, 1), -1));
		context.strokeStyle = 'rgba(255, 255, 255, .5)'; context.lineWidth = 1;
		if (d > R + small) for (const side of [-1, 1]) { const q = lean + side * open; context.beginPath(); context.moveTo(ox + small * Math.cos(q), oy + small * Math.sin(q)); context.lineTo(cx + R * Math.cos(q), cy + R * Math.sin(q)); context.stroke(); }
		context.beginPath(); context.arc(ox, oy, small, 0, 2 * Math.PI); context.stroke();
		const number = through(cx, cy, R, zoom, true);
		context.beginPath(); context.arc(cx, cy, R, 0, 2 * Math.PI); context.lineWidth = 2; context.strokeStyle = 'rgba(255, 255, 255, .85)'; context.stroke();
		return number;
	}
	function piece(size) { context.fillStyle = '#fff'; context.strokeStyle = '#040815'; context.lineWidth = size * .45; context.beginPath(); context.arc(X(at.x), Y(at.y), size, 0, 2 * Math.PI); context.stroke(); context.fill(); }
	function size() {
		const box = stage.getBoundingClientRect();
		scale = Math.min(window.devicePixelRatio || 1, 2);
		wide = box.width; high = box.height;
		view.w = wide < 700 ? .56 : 1; view.x = (1 - view.w) / 2; view.y = (TALL - TALL * view.w) / 2; k = wide / view.w;
		canvas.width = Math.round(wide * scale); canvas.height = Math.round(high * scale);
		thin = Math.max(Math.min(wide / 1200, 1.2), .6);
		if (!wide) return;
		bases = {}; jobs = {}; for (const name of ['mesh', 'particles', 'grid', 'meshfree']) jobs[name] = build(name, bases);
		old = null; fade = 1; base = baseOf(way);
		inTurns(others(jobs), rest).catch(error => console.warn('neighbors', error));
	}

	/* ---- the piece of gas and its neighbors ---- */
	const wash = 'rgba(252, 212, 138, .66)', rim = 'rgba(96, 58, 6, .85)';
	function bar(ax, ay, bx, by, width) { context.beginPath(); context.moveTo(X(ax), Y(ay)); context.lineTo(X(bx), Y(by)); context.lineWidth = width; context.strokeStyle = 'rgb(255, 226, 160)'; context.stroke(); }
	const show = {
		mesh(x, y, close) {
			const own = cell(x, y, -1), list = sides(own);
			for (const s of list) { trace(context, cellOf(s.to)); context.fillStyle = wash; context.fill(); context.strokeStyle = rim; context.lineWidth = 1; context.stroke(); }
			trace(context, own); context.fillStyle = 'rgba(236, 160, 44, .95)'; context.fill();
			for (const s of list) bar(s.a.x, s.a.y, s.b.x, s.b.y, close ? 5 * fat : 2.5 * thin);
			return new Set(list.map(s => s.to)).size;
		},
		grid(x, y, close) {
			const c = leafAt(Math.min(x * FINE, FINE - .01), Math.min(y * FINE, FINE * TALL - .01)), list = touching(c), box = o => [X(o.x / FINE), Y(o.y / FINE), o.s / FINE * k, o.s / FINE * k];
			context.fillStyle = wash; context.strokeStyle = rim; context.lineWidth = 1;
			for (const t of list) { context.fillRect(...box(t.o)); context.strokeRect(...box(t.o)); }
			context.fillStyle = 'rgba(236, 160, 44, .95)'; context.fillRect(...box(c));
			for (const t of list) bar(t.a[0] / FINE, t.a[1] / FINE, t.b[0] / FINE, t.b[1] / FINE, close ? 5 * fat : 2.5 * thin);
			return list.length;
		},
		particles(x, y, close) {
			const h = reachAt(x, y, MANY.particles, 1), list = [], far = 3.5 * h;
			for (const i of around(x, y, far)) { const d = Math.hypot(px[i] - x, py[i] - y); if (d < h || d < reach.particles[i]) list.push([i, d]); }
			const glow = context.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), h * k);
			for (let q = 0; q <= 10; q++) glow.addColorStop(q / 10, 'rgba(' + GOLD + ', ' + (.8 * spline(q / 10)).toFixed(3) + ')');
			context.fillStyle = glow; context.beginPath(); context.arc(X(x), Y(y), h * k, 0, 2 * Math.PI); context.fill();
			context.strokeStyle = 'rgba(' + GOLD + ', .95)'; context.lineWidth = 1.6; context.stroke();
			for (const [i, d] of list) {
				if (d >= h) { context.beginPath(); context.arc(X(px[i]), Y(py[i]), reach.particles[i] * k, 0, 2 * Math.PI); context.strokeStyle = 'rgba(' + GOLD + ', .3)'; context.lineWidth = 1; context.stroke(); }
				context.beginPath(); context.moveTo(X(x), Y(y)); context.lineTo(X(px[i]), Y(py[i])); context.strokeStyle = 'rgba(255, 226, 160, ' + (.25 + .6 * Math.max(spline(d / h), spline(d / reach.particles[i]))) + ')'; context.lineWidth = close ? 2.2 * fat : 1; context.stroke();
			}
			context.fillStyle = 'rgb(255, 226, 160)'; for (const [i] of list) { context.beginPath(); context.arc(X(px[i]), Y(py[i]), close ? 5 * fat : 2.4 * thin, 0, 2 * Math.PI); context.fill(); }
			return list.length;
		},
		meshfree(x, y, close) {
			const { list } = faces(x, y);
			for (const f of list) {
				const mx = (x + px[f.i]) / 2, my = (y + py[f.i]) / 2, u = -f.ay / 2, v = f.ax / 2;
				bar(mx - u, my - v, mx + u, my + v, close ? 5 * fat : 2 * thin);
			}
			context.fillStyle = 'rgb(255, 226, 160)'; for (const f of list) { context.beginPath(); context.arc(X(px[f.i]), Y(py[f.i]), close ? 4.5 * fat : 2 * thin, 0, 2 * Math.PI); context.fill(); }
			return list.length;
		}
	};
	function draw(step) {
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.globalAlpha = 1;
		fade = Math.min(fade + step, 1);
		if (old && fade < 1) { context.drawImage(old, 0, 0); context.globalAlpha = fade; }
		context.drawImage(base, 0, 0);
		context.globalAlpha = 1;
		context.setTransform(scale, 0, 0, scale, 0, 0);
		makeRoom(at.x, at.y);
		through(X(at.x), Y(at.y), 2.1 * span * k, k, false);
		const number = magnify(step / 3);
		const text = zh ? '这团气体推挤 <strong>' + number + '</strong> 个邻居' : 'This piece pushes on <strong>' + number + '</strong> neighbors';
		if (count.innerHTML !== text) count.innerHTML = text;
	}
	function tick(time) {
		frame = 0;
		const step = Math.min((time - last) / 1000, .05);
		last = time;
		if (goal) {
			const ease = 1 - Math.exp(-step * 14);
			at = { x: at.x + (goal.x - at.x) * ease, y: at.y + (goal.y - at.y) * ease };
		} else if (wanted) {
			clock += step;
			const x = .5 + .3 * view.w * Math.sin(clock * .11 - .7), y = TALL / 2 + .17 * view.w * Math.sin(clock * .17 + .4), ease = 1 - Math.exp(-step * 2.5);
			at = { x: at.x + (x - at.x) * ease, y: at.y + (y - at.y) * ease };
		}
		draw(step * 3);
		const moving = goal ? Math.hypot(goal.x - at.x, goal.y - at.y) > 1e-4 : wanted;
		if (visible && !document.hidden && (moving || fade < 1 || slide !== corner)) frame = requestAnimationFrame(tick);
	}
	function wake() { if (!base || !wide || frame) return; last = performance.now(); frame = requestAnimationFrame(tick); }

	function mark() { buttons.forEach(button => button.setAttribute('aria-pressed', button.dataset.way === way)); figure.dataset.now = way; }
	function choose(next) {
		way = next; mark();
		old = base; base = baseOf(way); fade = reduce.matches ? 1 : 0;
		wake();
	}
	const inside = (x, y) => ({ x: Math.min(Math.max(x, view.x + .004), view.x + view.w - .004), y: Math.min(Math.max(y, view.y + .004), view.y + TALL * view.w - .004) });
	function point(event) {
		const box = stage.getBoundingClientRect();
		goal = inside(view.x + (event.clientX - box.left) / box.width * view.w, view.y + (event.clientY - box.top) / box.width * view.w);
		touched = true; update(); wake();
	}
	const toggle = document.createElement('button');
	function update() {
		const running = wanted && !touched;
		toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (running ? 'M9 5v14m6-14v14' : 'M7 4L19 12 7 20Z') + '"/></svg>';
		toggle.setAttribute('aria-label', running ? (zh ? '停止移动' : 'Stop the moving piece') : (zh ? '让它自己移动' : 'Let the piece move by itself'));
	}
	async function start([points, image]) {
		const raw = new Uint16Array(points);
		n = raw.length / 2; px = new Float64Array(n); py = new Float64Array(n);
		for (let i = 0; i < n; i++) { px[i] = (raw[2 * i] + .5) / 65536; py[i] = (raw[2 * i + 1] + .5) / 65536 * TALL; }
		const c = document.createElement('canvas'); c.width = 960; c.height = 540;
		const d = c.getContext('2d'); d.drawImage(image, 0, 0, 960, 540); gas = d.getImageData(0, 0, 960, 540);
		sortPieces(); await inTurns(prepare(), soon); size();
		toggle.type = 'button'; toggle.className = 'film-toggle';
		toggle.addEventListener('click', () => { const running = wanted && !touched; wanted = !running; touched = running; goal = null; update(); wake(); });
		stage.append(toggle); update();
		buttons.forEach(button => { button.disabled = false; button.addEventListener('click', () => choose(button.dataset.way)); });
		canvas.addEventListener('pointermove', point); canvas.addEventListener('pointerdown', point);
		canvas.addEventListener('keydown', event => {
			const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
			if (!move) return;
			event.preventDefault();
			const from = goal || at; goal = inside(from.x + move[0] * .015 * view.w, from.y + move[1] * .015 * view.w);
			touched = true; update(); wake();
		});
		let width = wide;
		new ResizeObserver(() => { if (Math.abs(stage.clientWidth - width) < 1) return; width = stage.clientWidth; size(); at = inside(at.x, at.y); if (!frame) draw(1); }).observe(stage);
		new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; if (visible) wake(); }, { threshold: .1 }).observe(stage);
		document.addEventListener('visibilitychange', wake);
		figure.classList.add('is-ready');
		at = inside(at.x, at.y); mark(); draw(1); wake();
	}
	const picture = src => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = src; });
	const watcher = new IntersectionObserver(entries => {
		if (!entries.some(entry => entry.isIntersecting)) return;
		watcher.disconnect();
		const from = stage.dataset.src + '/';
		Promise.all([fetch(from + 'points.bin').then(a => { if (!a.ok) throw new Error(a.status); return a.arrayBuffer(); }), picture(from + 'gas.webp')]).then(start).catch(error => console.warn('neighbors', error));
	}, { rootMargin: '2400px' });
	watcher.observe(stage);
}());
