/* Move the lens: the cluster of the picture "Lumina through a cosmic lens" can be dragged across the sky behind it. For every point of the
   picture the graphics card looks up how far the cluster bends the light and fetches the sky from there; the colors are stretched as in the picture.
   The rings mark every image of one galaxy, found here by cutting the view into triangles and asking which of them cover the galaxy.
   All galaxies are placed at one distance. Without this script, or without WebGL 2, the figure is a plain picture. */
(function () {
	'use strict';
	const figure = document.querySelector('.bend');
	if (!figure || !window.fetch || !window.DecompressionStream) return;
	const zh = document.documentElement.lang.startsWith('zh');
	const reduce = matchMedia('(prefers-reduced-motion: reduce)');
	const stage = figure.querySelector('.pulls-stage');
	const [canvas, marks] = stage.querySelectorAll('canvas');
	const count = figure.querySelector('.pulls-count');
	const buttons = [...figure.querySelectorAll('[data-way]')];
	const pen = marks.getContext('2d');
	const REACH = [46, 24];             // how far the lens can go from the middle, arcsec
	let set, bend, gl, uniform = {};
	let at = { x: -8, y: 0 }, goal = null, clock = 0, last = 0;
	let way = 'on', pull = 1, dark = 0;
	let visible = false, wanted = !reduce.matches, touched = false, frame = 0, drag = null;
	let wide = 0, high = 0, scale = 1;

	const VERTEX = `#version 300 es
in vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
	const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 color;
uniform sampler2D sky, cluster, bend;
uniform vec2 at, view, skySize, clusterSize, bendSize; uniform float cell, pull, dark, top, power, gain, sat; uniform vec3 night;
vec4 w(float t) { return vec4(((-.5*t+1.)*t-.5)*t, (1.5*t-2.5)*t*t+1., ((-1.5*t+2.)*t+.5)*t, (.5*t-.5)*t*t); }
vec2 look(ivec2 i) { return texelFetch(bend, clamp(i, ivec2(0), ivec2(bendSize) - 1), 0).xy; }
vec2 deflect(vec2 r) {                      // smooth interpolation: straight pieces would show as kinks in the arcs
	vec2 g = r / cell + (bendSize - 1.) * .5, f = floor(g); ivec2 i = ivec2(f); vec4 a = w(g.x - f.x), b = w(g.y - f.y); vec2 s = vec2(0.);
	for (int k = 0; k < 4; k++) s += b[k] * (a.x * look(i + ivec2(-1, k-1)) + a.y * look(i + ivec2(0, k-1)) + a.z * look(i + ivec2(1, k-1)) + a.w * look(i + ivec2(2, k-1)));
	return s;
}
vec3 light(sampler2D t, vec2 p, vec2 size) {   // back to linear light, dark beyond the edge
	vec2 q = p / size; vec3 e = texture(t, vec2(q.x + .5, .5 - q.y)).rgb; vec2 m = smoothstep(vec2(.5), vec2(.485), abs(q));
	return sinh(pow(e, vec3(1. / power)) * top) * m.x * m.y;
}
void main() {
	vec2 p = (uv - .5) * view, r = p - at;
	vec3 x = light(sky, p - pull * deflect(r), skySize) + light(cluster, r, clusterSize);
	float l = (x.r + x.g + x.b) / 3., f = 1. / (1. + pow(l / 6., 1.5));
	x = max(vec3(l) + (x - l) * (.55 + (sat - .55) * f), vec3(l > .5 ? .12 * l : -9.));
	vec3 v = gain * sign(x) * pow(abs(asinh(x)), vec3(power)) + night;
	if (dark > 0.) {                          // the mass is how fast the bending changes from place to place
		float h = cell * .75; float k = .25 / h * (deflect(r + vec2(h, 0.)).x - deflect(r - vec2(h, 0.)).x + deflect(r + vec2(0., h)).y - deflect(r - vec2(0., h)).y);
		float t = clamp(log(max(k, .12) / .12) / log(45.), 0., 1.);
		v = mix(v, v * .6 + 255. * vec3(.22 * t * t + .5 * pow(t, 7.), .34 * t * t + .5 * pow(t, 7.), .9 * pow(t, 1.4)), dark);
	}
	color = vec4(v / 255., 1.);
}`;

	function prepare(pictures) {
		gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
		if (!gl) return false;
		const program = gl.createProgram();
		[[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([kind, text]) => {
			const part = gl.createShader(kind);
			gl.shaderSource(part, text); gl.compileShader(part); gl.attachShader(program, part);
		});
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
		gl.useProgram(program);
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
		const place = gl.getAttribLocation(program, 'p');
		gl.enableVertexAttribArray(place); gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
		const U = name => uniform[name] || (uniform[name] = gl.getUniformLocation(program, name));
		const long = gl.getExtension('EXT_texture_filter_anisotropic');
		pictures.forEach((picture, unit) => {
			gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			if (long) gl.texParameterf(gl.TEXTURE_2D, long.TEXTURE_MAX_ANISOTROPY_EXT, 8);
			gl.uniform1i(U(['sky', 'cluster'][unit]), unit);
		});
		gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, set.bend[0], set.bend[1], 0, gl.RG, gl.FLOAT, bend);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		gl.uniform1i(U('bend'), 2);
		gl.uniform2f(U('view'), ...set.frame); gl.uniform2f(U('skySize'), ...set.sky); gl.uniform2f(U('clusterSize'), ...set.cluster); gl.uniform2f(U('bendSize'), set.bend[0], set.bend[1]);
		gl.uniform1f(U('cell'), set.bend[2]); gl.uniform1f(U('top'), Math.asinh(set.xmax)); gl.uniform1f(U('power'), set.power); gl.uniform1f(U('gain'), set.scale); gl.uniform1f(U('sat'), set.sat);
		gl.uniform3f(U('night'), ...set.sky_rgb);
		['at', 'pull', 'dark'].forEach(U);
		return gl.getError() === 0;
	}

	/* The bending map comes as second differences along each row, which are small numbers. */
	function unpack(bytes) {
		const [nx, ny, , unit] = set.bend, n = nx * ny;
		bend = new Float32Array(2 * n);
		for (let part = 0; part < 2; part++) {
			const low = part * 2 * n;
			for (let j = 0; j < ny; j++) {
				let slope = 0, value = 0;
				for (let i = 0; i < nx; i++) {
					const k = j * nx + i;
					slope = (slope + bytes[low + k] + 256 * bytes[low + n + k]) & 65535;
					value = (value + slope) & 65535;
					bend[2 * k + part] = (value > 32767 ? value - 65536 : value) * unit;
				}
			}
		}
	}

	/* Every place where the marked galaxy is seen: a small triangle of the view whose light comes from around the galaxy holds an image. */
	function images() {
		const [nx, ny, cell] = set.bend, [sx, sy] = set.mark, found = [];
		if (pull < .02) return [{ x: sx, y: sy, size: 1 }];
		const ox = at.x - (nx - 1) / 2 * cell - sx, oy = at.y - (ny - 1) / 2 * cell - sy;
		const X = k => ox + (k % nx) * cell - pull * bend[2 * k], Y = k => oy + Math.floor(k / nx) * cell - pull * bend[2 * k + 1];
		const test = (a, b, c) => {
			const ax = X(a), ay = Y(a), bx = X(b), by = Y(b), cx = X(c), cy = Y(c);
			const u = bx * cy - by * cx, v = cx * ay - cy * ax, w = ax * by - ay * bx;
			if (!((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0))) return;
			const sum = u + v + w;
			if (!sum) return;
			const at_ = (k, f) => f(k) + pull * bend[2 * k + (f === X ? 0 : 1)];
			found.push({
				x: sx + (u * at_(a, X) + v * at_(b, X) + w * at_(c, X)) / sum,
				y: sy + (u * at_(a, Y) + v * at_(b, Y) + w * at_(c, Y)) / sum,
				size: cell * cell / Math.abs(sum)
			});
		};
		for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
			const k = j * nx + i, x = X(k), y = Y(k);
			if (x > 6 || x < -6 || y > 6 || y < -6) continue;
			test(k, k + 1, k + nx); test(k + nx + 1, k + nx, k + 1);
		}
		// Leave out images too faint to see, and join the ones that touch.
		return found.filter(a => a.size > .25).sort((a, b) => b.size - a.size).filter((a, i, all) => !all.slice(0, i).some(b => Math.hypot(a.x - b.x, a.y - b.y) < 1.2));
	}

	function size() {
		const box = stage.getBoundingClientRect();
		scale = Math.min(window.devicePixelRatio || 1, 2);
		wide = box.width; high = box.height;
		[canvas, marks].forEach(c => { c.width = Math.round(wide * scale); c.height = Math.round(high * scale); });
	}

	function draw() {
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.uniform2f(uniform.at, at.x, at.y); gl.uniform1f(uniform.pull, pull); gl.uniform1f(uniform.dark, dark);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		const seen = images(), unit = wide / set.frame[0];
		const inside = seen.filter(a => Math.abs(a.x) < set.frame[0] / 2 && Math.abs(a.y) < set.frame[1] / 2);
		pen.setTransform(scale, 0, 0, scale, 0, 0);
		pen.clearRect(0, 0, wide, high);
		inside.forEach(a => {
			pen.beginPath(); pen.arc(wide / 2 + a.x * unit, high / 2 - a.y * unit, Math.max(11, 2.2 * unit), 0, 2 * Math.PI);
			pen.lineWidth = 4; pen.strokeStyle = 'rgba(4, 8, 21, .55)'; pen.stroke();
			pen.lineWidth = 1.8; pen.strokeStyle = 'rgb(244, 190, 98)'; pen.stroke();
		});
		const n = inside.length, number = '<strong>' + n + '</strong>';
		const text = !n ? (zh ? '圈出的星系在画面之外' : 'The circled galaxy is out of view') : zh ? '圈出的星系出现了 ' + number + ' 次' : 'The circled galaxy appears ' + (n === 1 ? '<strong>once</strong>' : n === 2 ? '<strong>twice</strong>' : number + ' times');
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
			at = { x: -8 + 17 * Math.sin(clock * .17), y: 9 * Math.sin(clock * .27) };   // around the place where the galaxy multiplies
		}
		const aim = [way === 'off' ? 0 : 1, way === 'dark' ? 1 : 0], close = 1 - Math.exp(-step * 5);
		pull = Math.abs(aim[0] - pull) < .004 ? aim[0] : pull + (aim[0] - pull) * close;
		dark = Math.abs(aim[1] - dark) < .004 ? aim[1] : dark + (aim[1] - dark) * close;
		draw();
		const moving = goal ? Math.hypot(goal.x - at.x, goal.y - at.y) > .01 : wanted;
		if (visible && !document.hidden && (moving || pull !== aim[0] || dark !== aim[1])) frame = requestAnimationFrame(tick);
	}
	function wake() {
		if (!gl || frame || !visible) return;
		last = performance.now();
		frame = requestAnimationFrame(tick);
	}

	function choose(next) {
		way = next;
		buttons.forEach(button => button.setAttribute('aria-pressed', button.dataset.way === way));
		wake();
	}
	const hold = (x, y) => ({ x: Math.min(Math.max(x, -REACH[0]), REACH[0]), y: Math.min(Math.max(y, -REACH[1]), REACH[1]) });
	const spot = event => {
		const box = stage.getBoundingClientRect(), unit = set.frame[0] / box.width;
		return { x: (event.clientX - box.left - box.width / 2) * unit, y: (box.top + box.height / 2 - event.clientY) * unit };
	};
	function take() { touched = true; update(); wake(); }

	const toggle = document.createElement('button');
	function update() {
		const running = wanted && !touched;
		toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (running ? 'M9 5v14m6-14v14' : 'M7 4L19 12 7 20Z') + '"/></svg>';
		toggle.setAttribute('aria-label', running
			? (zh ? '停止移动' : 'Stop the moving lens')
			: (zh ? '让透镜自己移动' : 'Let the lens move by itself'));
	}

	function start() {
		size();
		toggle.type = 'button';
		toggle.className = 'film-toggle';
		toggle.addEventListener('click', () => {
			const running = wanted && !touched;
			wanted = !running; touched = running; goal = null;
			update(); wake();
		});
		stage.append(toggle);
		update();
		buttons.forEach(button => { button.disabled = false; button.addEventListener('click', () => choose(button.dataset.way)); });
		// Dragging moves the cluster by the same amount; a tap or click calls it to that place.
		marks.addEventListener('pointerdown', event => {
			const p = spot(event), from = goal || at;
			drag = { id: event.pointerId, dx: from.x - p.x, dy: from.y - p.y, x: event.clientX, y: event.clientY, far: false };
			try { marks.setPointerCapture(event.pointerId); } catch (error) { /* the pointer is already gone */ }
		});
		marks.addEventListener('pointermove', event => {
			if (!drag || drag.id !== event.pointerId) return;
			if (!drag.far && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
			drag.far = true;
			const p = spot(event);
			goal = hold(p.x + drag.dx, p.y + drag.dy);
			take();
		});
		marks.addEventListener('pointerup', event => {
			if (drag && !drag.far) { const p = spot(event); goal = hold(p.x, p.y); take(); }
			drag = null;
		});
		marks.addEventListener('pointercancel', () => { drag = null; });
		marks.addEventListener('keydown', event => {
			const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
			if (!move) return;
			event.preventDefault();
			const from = goal || at;
			goal = hold(from.x + move[0] * 3, from.y + move[1] * 3);
			take();
		});
		canvas.addEventListener('webglcontextlost', () => { figure.classList.remove('is-ready'); gl = null; count.textContent = ''; });
		new ResizeObserver(() => { if (!gl) return; size(); if (!frame) draw(); }).observe(stage);
		new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; if (visible) wake(); }, { threshold: .1 }).observe(stage);
		document.addEventListener('visibilitychange', wake);
		figure.classList.add('is-ready');
		choose(way);
		draw();
	}

	const get = async (name, kind) => { const answer = await fetch(stage.dataset.src + '/' + name); if (!answer.ok) throw new Error(answer.status); return kind(answer); };
	const picture = name => get(name, async answer => createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
	const watcher = new IntersectionObserver(async entries => {
		if (!entries.some(entry => entry.isIntersecting)) return;
		watcher.disconnect();
		try {
			const small = Math.min(screen.width, screen.height) < 700 ? '-small.webp' : '.webp';
			let bytes, pictures;
			[set, bytes, ...pictures] = await Promise.all([
				get('play.json', answer => answer.json()),
				get('bend.bin.gz', answer => new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),
				picture('sky' + small), picture('cluster' + small)
			]);
			unpack(new Uint8Array(bytes));
			if (prepare(pictures)) start(); else gl = null;
		} catch (error) { gl = null; }
	}, { rootMargin: '600px' });
	watcher.observe(stage);
}());
