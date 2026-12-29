/* Grow a universe: a small, flat universe simulated in the browser, with ingredients to change.
   The same file runs twice. In the background (a worker) it is the simulation: 512 x 256 pieces of matter in a box 160 x 80 megaparsecs
   wide that repeats at its edges, pulled together by gravity on a grid of the same size (particle-mesh: Klypin and Shandarin 1983, Hockney
   and Eastwood 1988), from redshift 49 to an age of 13.8 billion years. On the page it draws the matter as one sheet that is stretched and
   folded (Abel, Hahn and Kaehler 2012; Shandarin, Habib and Heitmann 2012), so thin threads stay sharp.
   Units: a = 1 is today's size of space in our Universe, the densities are omega = Omega h^2, times are in 1 / (100 km/s/Mpc), lengths in cells.
   Values: Planck 2018 results VI, Table 2, last column; neutrino masses are left out. ripples.json holds the strength and growth rate of the
   ripples at redshift 49 for every position of the dark matter slider (CAMB; made by universe_table.py). The first ripples are the same for all.
   The figure is flat, so its ripples get the same strength per size as those in space: k^2 P2(k) / 2 pi = k^3 P3(k) / 2 pi^2.
   Fast dark matter: the fit of Bode et al. (2001) and Viel et al. (2005) for thermal relics, from about 580 eV (first step) to 33 eV (last);
   its remaining motion after redshift 49 is not followed.
   Checked: with faint ripples the growth agrees with the linear equation to about 1%; four times the steps give the same universe; a separate
   program on a finer grid gives the same web down to about twice the grid size.
   Without this script, a worker or WebGL 2 the figure is a plain picture. */
(function () {
	'use strict';
	const NX = 512, NY = 256, N = NX * NY, WIDE = 160, STEPS = 220, START = .02, AGE = 13.8;
	const BARYONS = .02242, DARK = .11933, LAMBDA = .31537, LIGHT = 4.18e-5, GYR = 9.7779;       // GYR: 1 / (100 km/s/Mpc) in billion years

	/* ================= the simulation ================= */
	if (typeof document === 'undefined') {
		let table, run = null;
		const power = n => {                                   // a fast Fourier transform for rows of n numbers
			const flip = new Uint32Array(n), c = new Float64Array(n / 2), s = new Float64Array(n / 2), bits = Math.log2(n);
			for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); flip[i] = r; }
			for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(2 * Math.PI * i / n); s[i] = Math.sin(2 * Math.PI * i / n); }
			return (re, im, from, sign) => {
				for (let i = 0; i < n; i++) { const j = flip[i]; if (j > i) { const a = from + i, b = from + j; let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t; } }
				for (let half = 1; half < n; half *= 2) {
					const skip = n / (2 * half);
					for (let i = from; i < from + n; i += 2 * half) for (let j = 0, q = 0; j < half; j++, q += skip) {
						const a = i + j, b = a + half, wr = c[q], wi = sign * s[q], xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
						re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
					}
				}
			};
		};
		const alongX = power(NX), alongY = power(NY), re = new Float64Array(N), im = new Float64Array(N), tr = new Float64Array(N), ti = new Float64Array(N);
		const kx = new Float64Array(NX), ky = new Float64Array(NY);
		for (let i = 0; i < NX; i++) kx[i] = 2 * Math.PI * (i < NX / 2 ? i : i - NX) / NX;
		for (let j = 0; j < NY; j++) ky[j] = 2 * Math.PI * (j < NY / 2 ? j : j - NY) / NY;
		function forward() {                                    // re, im (rows along x) -> tr, ti (rows along ky, one for each kx)
			for (let j = 0; j < NY; j++) alongX(re, im, j * NX, -1);
			for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { tr[i * NY + j] = re[j * NX + i]; ti[i * NY + j] = im[j * NX + i]; }
			for (let i = 0; i < NX; i++) alongY(tr, ti, i * NY, -1);
		}
		function back() {
			for (let i = 0; i < NX; i++) alongY(tr, ti, i * NY, 1);
			for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { re[j * NX + i] = tr[i * NY + j] / N; im[j * NX + i] = ti[i * NY + j] / N; }
			for (let j = 0; j < NY; j++) alongX(re, im, j * NX, 1);
		}
		function vector(weight) {                               // tr, ti hold d(k); leaves the field i k d / k^2 in re (x) and im (y)
			for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
				const o = i * NY + j, k2 = kx[i] ** 2 + ky[j] ** 2;
				if (!k2 || i === NX / 2 || j === NY / 2) { tr[o] = ti[o] = 0; continue; }
				const c = weight(Math.sqrt(k2)) / k2, a = tr[o], b = ti[o];
				tr[o] = c * (-b * kx[i] - a * ky[j]); ti[o] = c * (a * kx[i] - b * ky[j]);
			}
			back();
		}
		const matter = r => BARYONS + r.dark * DARK, speed = (r, a) => Math.sqrt(matter(r) / a ** 3 + r.energy * LAMBDA + LIGHT / a ** 4);
		function add(f, a, b, n = 8) { const h = (b - a) / n; let s = f(a) + f(b); for (let i = 1; i < n; i++) s += (i & 1 ? 4 : 2) * f(a + i * h); return s * h / 3; }
		function ripple(r) {                                    // strength and growth rate at k (1/Mpc)
			const t = table.table[table.amount.indexOf(r.dark)], cut = r.dark ? r.warmth : 0;
			const read = (which, k) => { const u = Math.min(Math.max((Math.log(k) - table.k0) / table.dk, 0), 46.999), i = Math.floor(u); return t[which][i] * (1 - u + i) + t[which][i + 1] * (u - i); };
			return { size: k => Math.exp(read(0, k) / 2) * (cut ? (1 + (.13 * cut * k) ** 2.24) ** -4.46 : 1), rate: k => read(1, k) };
		}
		function begin(r) {
			let s = r.seed * 2654435761 >>> 0;
			const chance = () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
			for (let i = 0; i < N; i++) { re[i] = Math.sqrt(-2 * Math.log(1 - chance())) * Math.cos(2 * Math.PI * chance()); im[i] = 0; }
			forward();
			const law = ripple(r), cell = WIDE / NX;
			for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {      // k^2 P2 / 2 pi = the strength per size of the real ripples
				const o = i * NY + j, k = Math.hypot(kx[i], ky[j]), c = k ? law.size(k / cell) * Math.sqrt(2 * Math.PI) / k : 0;
				tr[o] *= c; ti[o] *= c;
			}
			const dr = tr.slice(), di = ti.slice(), x = new Float32Array(2 * N), p = new Float32Array(2 * N);
			vector(() => 1);
			for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const o = j * NX + i; x[2 * o] = i + .5 + re[o]; x[2 * o + 1] = j + .5 + im[o]; }
			tr.set(dr); ti.set(di); vector(k => law.rate(k / cell));
			const v = START * START * speed(r, START);
			for (let o = 0; o < N; o++) { p[2 * o] = v * re[o]; p[2 * o + 1] = v * im[o]; }
			// (the half: pieces that hardly move should not start on the grid points, or they leave faint lines)
			// steps of equal length in the square root of the size of space, up to the age of today
			const old = a => GYR * add(l => 1 / speed(r, Math.exp(l)), Math.log(1e-5), Math.log(a), 400);
			let lo = .1, hi = 1; while (old(hi) < AGE) hi *= 1.5; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (old(m) < AGE) lo = m; else hi = m; }
			run = { r, x, p, old, end: hi, step: 0, job: r.job }; pull();
		}
		const sizeAt = i => (Math.sqrt(START) + (Math.sqrt(run.end) - Math.sqrt(START)) * i / STEPS) ** 2;
		function pull() {                                       // gravity: every piece shares its mass among the four nearest grid points
			const { x } = run; re.fill(-1); im.fill(0);
			for (let o = 0; o < 2 * N; o += 2) {
				const u = x[o], v = x[o + 1], i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = i & NX - 1, b = i + 1 & NX - 1, c = (j & NY - 1) * NX, d = (j + 1 & NY - 1) * NX;
				re[c + a] += (1 - f) * (1 - g); re[c + b] += f * (1 - g); re[d + a] += (1 - f) * g; re[d + b] += f * g;
			}
			forward(); vector(k => Math.exp(-.18 * k * k));
		}
		function kick(w) {
			const { x, p } = run;
			for (let o = 0; o < 2 * N; o += 2) {
				const u = x[o], v = x[o + 1], i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = i & NX - 1, b = i + 1 & NX - 1, c = (j & NY - 1) * NX, d = (j + 1 & NY - 1) * NX;
				const A = (1 - f) * (1 - g), B = f * (1 - g), C = (1 - f) * g, D = f * g;
				p[o] += w * (A * re[c + a] + B * re[c + b] + C * re[d + a] + D * re[d + b]); p[o + 1] += w * (A * im[c + a] + B * im[c + b] + C * im[d + a] + D * im[d + b]);
			}
		}
		function advance() {
			const { r, x, p } = run, a = sizeAt(run.step), b = sizeAt(run.step + 1), m = (a + b) / 2, g = 1.5 * matter(r);
			kick(g * add(u => 1 / (u * u * speed(r, u)), a, m));
			const w = add(u => 1 / (u ** 3 * speed(r, u)), a, b); for (let o = 0; o < 2 * N; o++) x[o] += w * p[o];
			pull(); kick(g * add(u => 1 / (u * u * speed(r, u)), m, b)); run.step++;
		}
		function send(space) { const out = space && space.byteLength === 8 * N ? new Float32Array(space) : new Float32Array(2 * N); out.set(run.x); const a = sizeAt(run.step); postMessage({ job: run.job, step: run.step, a, age: run.old(a), x: out }, [out.buffer]); }
		onmessage = ({ data }) => {
			if (data.table) { table = data.table; return; }
			if (data.grow) { begin(data.grow); if (data.quiet) while (run.step < STEPS) advance(); send(); return; }
			if (!run || data.job !== run.job || run.step >= STEPS) return;
			advance(); send(data.space);
		};
		return;
	}

	/* ================= the page ================= */
	const figure = document.querySelector('.grow');
	if (!figure || !window.fetch || !window.Worker) return;
	const self = document.currentScript.src, zh = document.documentElement.lang.startsWith('zh'), reduce = matchMedia('(prefers-reduced-motion: reduce)');
	const stage = figure.querySelector('.pulls-stage'), canvas = figure.querySelector('canvas'), count = figure.querySelector('.pulls-count');
	const dials = [...figure.querySelectorAll('input[type=range]')], again = figure.querySelector('[data-do=ripples]'), ours = figure.querySelector('[data-do=ours]');
	const LONG = 9;                                         // seconds for the whole story
	let gl, sheet, tone, maps, target, buffer, worker, job = 0, seed = 7, queue = [], now = 0, last = 0, frame = 0, visible = false, held = [-1, -1], age = 0, done = false, ready = false;
	let wide = 0, high = 0, scale = 1, fine = 1, kept = null, waiting = 0, asked = null, helper = null, ripples = null;

	const VERTEX = `#version 300 es
	precision highp float; precision highp int; uniform highp sampler2D A, B; uniform float part; uniform vec4 view; uniform ivec4 range; flat out float mass;
	const ivec2 SIZE = ivec2(${NX}, ${NY});
	vec2 at(ivec2 q) { ivec2 w = (q % SIZE + SIZE) % SIZE; return mix(texelFetch(A, w, 0).xy, texelFetch(B, w, 0).xy, part) + vec2(q - w); }
	void main() {
		int t = gl_VertexID / 3, c = gl_VertexID % 3, square = t / 2; ivec2 o = range.xy + ivec2(square % range.z, square / range.z);
		bool odd = ((o.x + o.y) & 1) == 1, second = (t & 1) == 1; ivec2 a, b, d;
		if (odd) { a = second ? ivec2(1, 1) : ivec2(0, 0); b = ivec2(1, 0); d = ivec2(0, 1); } else { a = second ? ivec2(0, 1) : ivec2(1, 0); b = ivec2(0, 0); d = ivec2(1, 1); }
		vec2 p = at(o + a), q = at(o + b), r = at(o + d), u = q - p, v = r - p;
		mass = 1. / max(abs(u.x * v.y - u.y * v.x), 2e-3);
		vec2 s = c == 0 ? p : c == 1 ? q : r;
		gl_Position = vec4((s.x - view.x) / view.z * 2. - 1., 1. - (s.y - view.y) / view.w * 2., 0., 1.);
	}`;
	const SHARE = `#version 300 es
	precision highp float; flat in float mass; out vec4 o; void main() { o = vec4(min(mass, 400.), 0., 0., 1.); }`;
	const FULL = `#version 300 es
	void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
	const COLOR = `#version 300 es
	precision highp float; uniform highp sampler2D M; uniform int fine; out vec4 o;
	vec3 ink(float m) {
		float t = clamp((log(m + .02) / log(10.) + .85) / 2.85, 0., 1.);
		vec3 c = vec3(5., 9., 24.) + vec3(250., 238., 224.) * vec3(pow(t, 2.7), pow(t, 1.9), pow(t, 1.12));
		return mix(c, vec3(255., 226., 170.), .75 * smoothstep(.7, .95, t));
	}
	void main() {
		vec3 c = vec3(0.); ivec2 q = ivec2(gl_FragCoord.xy) * fine;
		for (int j = 0; j < fine; j++) for (int i = 0; i < fine; i++) c += ink(texelFetch(M, q + ivec2(i, j), 0).r);
		o = vec4(min(c / float(fine * fine), 255.) / 255., 1.);
	}`;
	function program(a, b) {
		const p = gl.createProgram();
		[[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]].forEach(([kind, text]) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
		gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
		const at = {}; return { p, u: name => at[name] || (at[name] = gl.getUniformLocation(p, name)) };
	}
	function setUp() {
		gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
		if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return false;
		sheet = program(VERTEX, SHARE); tone = program(FULL, COLOR);
		const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(q => gl.texParameteri(gl.TEXTURE_2D, ...q)); return t; };
		maps = [texture(), texture()]; for (const m of maps) { gl.bindTexture(gl.TEXTURE_2D, m); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, NX, NY); }
		target = texture(); buffer = gl.createFramebuffer(); gl.bindVertexArray(gl.createVertexArray()); return true;
	}
	function size() {
		const box = stage.getBoundingClientRect(); if (!box.width) return;
		scale = Math.min(window.devicePixelRatio || 1, 2); wide = Math.min(Math.round(box.width * scale), 2200); high = Math.round(wide * box.height / box.width);
		canvas.width = wide; canvas.height = high; fine = scale < 1.5 ? 2 : 1;
		gl.bindTexture(gl.TEXTURE_2D, target); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, wide * fine, high * fine, 0, gl.RED, gl.HALF_FLOAT, null);
		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
	}
	function upload(slot, item) { if (held[slot] === item) return; gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, maps[slot]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NY, gl.RG, gl.FLOAT, item.x); held[slot] = item; }
	function draw(part) {
		const w = NY * wide / high > NX ? NX : NY * wide / high, h = w * high / wide, x = (NX - w) / 2, y = (NY - h) / 2, M = 34;
		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.viewport(0, 0, wide * fine, high * fine); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
		gl.useProgram(sheet.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1i(sheet.u('A'), 0); gl.uniform1i(sheet.u('B'), 1); gl.uniform1f(sheet.u('part'), part); gl.uniform4f(sheet.u('view'), x, y, w, h);
		const i0 = Math.floor(x) - M, j0 = Math.floor(y) - M, ni = Math.ceil(w) + 2 * M, nj = Math.ceil(h) + 2 * M; gl.uniform4i(sheet.u('range'), i0, j0, ni, nj); gl.drawArrays(gl.TRIANGLES, 0, 6 * ni * nj);
		gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, wide, high); gl.useProgram(tone.p); gl.uniform1i(tone.u('fine'), fine); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, target); gl.uniform1i(tone.u('M'), 2); gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	/* ---- growing ---- */
	const recipe = () => { const v = name => +figure.querySelector(`input[data-dial=${name}]`).value; return { dark: Math.round(v('dark') * 20) / 20, energy: v('energy') < 1 ? v('energy') : 1 + (v('energy') - 1) * 9, warmth: v('warmth') }; };
	const same = r => r.dark === 1 && r.energy === 1 && r.warmth === 0;
	function grow() {
		job++; queue = []; held = [-1, -1]; now = 0; done = false; waiting = 0; figure.dataset.state = 'growing';
		worker.postMessage({ grow: { ...recipe(), seed, job }, quiet: reduce.matches }); if (!reduce.matches) for (let i = 0; i < 6; i++) ask();
		if (kept !== seed && !same(recipe()) && asked !== seed) { asked = seed; helper = helper || aide(); helper.postMessage({ grow: { dark: 1, energy: 1, warmth: 0, seed, job: seed }, quiet: true }); }
		show(); wake();
	}
	function ask(space) { waiting++; worker.postMessage({ job, space }, space ? [space] : []); }
	function heard({ data }) {
		if (data.job !== job) return;
		waiting--; queue.push(data); if (queue.length === 1 || !frame) wake();
	}
	function tick(time) {
		frame = 0; const step = Math.min((time - last) / 1000, .1); last = time;
		if (queue.length > 1 || queue.length === 1 && queue[0].step === STEPS) {
			const top = queue[queue.length - 1].step; now = queue[0].step === STEPS ? STEPS : Math.min(now + step * STEPS / LONG, top);
			while (queue.length > 1 && queue[1].step <= now && queue[0].step < STEPS) { if (queue.length === 2 && queue[1].step === STEPS && now < STEPS) break; const used = queue.shift(); if (top + waiting < STEPS) ask(used.x.buffer); }
			const a = queue[0], b = queue[1] || a, part = b === a ? 0 : Math.min(Math.max(now - a.step, 0), 1);
			if (held[1] === a) { maps.reverse(); held.reverse(); }
			place(a, b);
			draw(part); figure.classList.add('is-ready'); age = a.age + (b.age - a.age) * part; say();
			if (now >= STEPS) finish();
		}
		if (visible && !document.hidden && !done) frame = requestAnimationFrame(tick);
	}
	function say() {
		const t = age < 1 ? Math.round(age * 100) * 10 : age.toFixed(1);
		const text = zh ? '大爆炸后 <strong>' + (age < 1 ? (age * 10).toFixed(1) : Math.round(age * 10)) + '</strong> 亿年' : '<strong>' + t + '</strong> ' + (age < 1 ? 'million' : 'billion') + ' years after the Big Bang';
		if (count.innerHTML !== text) count.innerHTML = text;
	}
	function finish() { done = true; figure.dataset.state = 'grown'; if (same(recipe())) keep(); show(); }
	/* Our own recipe, kept in a corner to compare with */
	const corner = document.createElement('div'); corner.className = 'grow-ours'; corner.hidden = true; const small = document.createElement('canvas'), name = document.createElement('span'); name.textContent = zh ? '我们的配方，今天' : 'Our recipe, today'; corner.append(small, name);
	function keep() { small.width = Math.min(wide, 640); small.height = Math.round(small.width * high / wide); const c = small.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(canvas, 0, 0, small.width, small.height); kept = seed; }
	function aide() {                                       // a second worker grows our own recipe out of sight, if the visitor did not wait for it
		const w = new Worker(self); w.postMessage({ table: ripples });
		w.onmessage = ({ data }) => { if (data.job !== seed || kept === seed) return; held = [-1, -1]; place(data, data); draw(0); keep(); held = [-1, -1]; if (queue.length) { place(queue[0], queue[1] || queue[0]); draw(0); } show(); };
		return w;
	}
	function place(a, b) { [a, b].forEach((item, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, maps[i]); upload(i, item); }); }
	function show() { corner.hidden = kept !== seed || same(recipe()); }
	function wake() { if (!ready || frame || done) return; last = performance.now(); frame = requestAnimationFrame(tick); }

	/* ---- the dials ---- */
	function words(input) {
		const v = +input.value, kind = input.dataset.dial;
		if (kind === 'warmth') return v === 0 ? (zh ? '冷' : 'cold') : v < 8 ? (zh ? '温' : 'warm') : (zh ? '热' : 'hot');
		const x = kind === 'energy' && v > 1 ? 1 + (v - 1) * 9 : v; if (x === 0) return zh ? '没有' : 'none'; if (x === 1) return zh ? '和我们的一样' : 'same as ours';
		return (x < 1 ? x.toFixed(2).replace(/0$/, '') : x.toFixed(1).replace(/\.0$/, '')) + (zh ? ' 倍' : ' times ours');
	}
	function label(input) { const o = figure.querySelector(`output[data-for=${input.dataset.dial}]`); if (o) o.textContent = words(input); input.setAttribute('aria-valuetext', words(input)); input.style.setProperty('--f', (input.value - input.min) / (input.max - input.min)); }
	function pick(input) { for (const d of dials) d.closest('section').classList.toggle('is-on', d === input); }
	function idle() { const [dark, warmth] = ['dark', 'warmth'].map(k => figure.querySelector(`input[data-dial=${k}]`)); warmth.disabled = +dark.value === 0; }   // no dark matter, no speed
	const toggle = document.createElement('button');
	function start(table) {
		if (!setUp()) return;
		ripples = table;
		worker = new Worker(self); worker.onmessage = heard; worker.postMessage({ table }); ready = true; size();
		toggle.type = 'button'; toggle.className = 'film-toggle'; toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1M7 3v4.2h4.2"/></svg>'; toggle.setAttribute('aria-label', zh ? '再长一次' : 'Grow it again'); toggle.addEventListener('click', grow);
		stage.append(toggle, corner);
		let wait = 0;
		for (const d of dials) { d.disabled = false; label(d); d.addEventListener('focus', () => pick(d)); d.addEventListener('input', () => { label(d); pick(d); idle(); show(); clearTimeout(wait); wait = setTimeout(grow, 120); }); }
		again.disabled = ours.disabled = false;
		again.addEventListener('click', () => { seed++; corner.hidden = true; grow(); });
		ours.addEventListener('click', () => { for (const d of dials) { d.value = d.dataset.ours; label(d); } idle(); show(); grow(); });
		pick(dials[0]);
		let width = stage.clientWidth;
		new ResizeObserver(() => { if (Math.abs(stage.clientWidth - width) < 1) return; width = stage.clientWidth; size(); if (done) { place(queue[0], queue[0]); draw(0); } }).observe(stage);
		new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; if (visible) wake(); }, { threshold: .1 }).observe(stage);
		document.addEventListener('visibilitychange', wake);
		canvas.addEventListener('webglcontextlost', () => { ready = false; figure.classList.remove('is-ready'); });
		grow();
	}
	const watcher = new IntersectionObserver(entries => {
		if (!entries.some(entry => entry.isIntersecting)) return;
		watcher.disconnect();
		fetch(stage.dataset.src + '/ripples.json').then(a => { if (!a.ok) throw new Error(a.status); return a.json(); }).then(start).catch(error => console.warn('universe', error));
	}, { rootMargin: '200px' });
	watcher.observe(stage);
}());
