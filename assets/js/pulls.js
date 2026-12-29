/* Adding up gravity: how a simulation avoids counting every pair. The points are dark matter particles from Lumina's
   dark-matter-only run (uint16 pairs, x over the width and y over the height). The tree is a real one, built and walked here,
   in two dimensions: a box counts as one heavy particle when its side is less than half its distance (Barnes and Hut).
   In the third view the tree only works inside the ring, and a grid carries the rest. The ring and the blend have GADGET's
   proportions: the split is 1.25 grid cells wide and the tree stops at 4.5 times that.
   Without this script the figure is a plain picture. */
(function () {
	'use strict';
	const figure = document.querySelector('.pulls:not(.grow, .near, .bend)');
	if (!figure || !window.fetch) return;
	const zh = document.documentElement.lang.startsWith('zh');
	const reduce = matchMedia('(prefers-reduced-motion: reduce)');
	const stage = figure.querySelector('.pulls-stage');
	const canvas = figure.querySelector('canvas');
	const count = figure.querySelector('.pulls-count');
	const buttons = [...figure.querySelectorAll('[data-way]')];
	const context = canvas.getContext('2d');
	const TALL = 9 / 16;                // the stage, in units of its width
	const OPEN = .5;                    // open a box when side / distance is larger
	const CELL = 1 / 48;                // the grid
	const SPLIT = 1.25 * CELL;
	const RING = 4.5 * SPLIT;
	const LEAF = 1;
	const GOLD = '244, 190, 98';
	let way = 'tree';
	let px, py, n = 0;                  // particles
	let node;                           // the tree, as flat arrays
	let shown, active = [];             // how visible each box is, and which ones are
	let mesh;                           // the grid's cells, as a picture
	let at = { x: .47, y: .33 }, goal = null, clock = 0, last = 0;
	let visible = false, wanted = !reduce.matches, touched = false, frame = 0;
	let wide = 0, high = 0, scale = 1;

	function buildTree() {
		// Sorting the particles box by box keeps each box's members side by side.
		const order = Uint32Array.from({ length: n }, (_, i) => i);
		const list = { x: [], y: [], side: [], cx: [], cy: [], mass: [], child: [] };
		function grow(from, to, x, y, side, depth) {
			const id = list.x.length;
			let sx = 0, sy = 0;
			for (let i = from; i < to; i++) { sx += px[order[i]]; sy += py[order[i]]; }
			const mass = to - from;
			list.x.push(x); list.y.push(y); list.side.push(side);
			list.cx.push(sx / mass); list.cy.push(sy / mass); list.mass.push(mass); list.child.push(null);
			if (mass <= LEAF || depth > 15) return id;
			const half = side / 2;
			const parts = [[], [], [], []];
			for (let i = from; i < to; i++) {
				const p = order[i];
				parts[(px[p] >= x + half ? 1 : 0) + (py[p] >= y + half ? 2 : 0)].push(p);
			}
			const children = [];
			let start = from;
			parts.forEach((part, k) => {
				if (!part.length) return;
				order.set(part, start);
				children.push(grow(start, start + part.length, x + (k & 1) * half, y + (k >> 1) * half, half, depth + 1));
				start += part.length;
			});
			list.child[id] = children;
			return id;
		}
		grow(0, n, 0, (TALL - 1) / 2, 1, 0);
		node = list;
		shown = new Float32Array(list.x.length);
	}

	/* The boxes that stand in for all matter as seen from one point. With a limit, boxes wholly beyond it are left to the grid. */
	function walk(x, y, limit) {
		const found = [], stack = [0];
		while (stack.length) {
			const id = stack.pop();
			const side = node.side[id];
			if (limit) {
				const dx = Math.max(node.x[id] - x, 0, x - node.x[id] - side);
				const dy = Math.max(node.y[id] - y, 0, y - node.y[id] - side);
				if (dx * dx + dy * dy > limit * limit) continue;
			}
			const children = node.child[id];
			const far = Math.hypot(node.cx[id] - x, node.cy[id] - y);
			const inside = x >= node.x[id] && x < node.x[id] + side && y >= node.y[id] && y < node.y[id] + side;
			if (children && (inside || side > OPEN * far)) stack.push(...children);
			else found.push(id);
		}
		return found;
	}

	/* The matter as the grid sees it: each particle is shared among the four nearest cells. */
	function buildMesh() {
		const nx = 48, ny = 27, sum = new Float32Array(nx * ny);
		for (let i = 0; i < n; i++) {
			const u = px[i] / CELL - .5, v = py[i] / CELL - .5;
			const a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b;
			[[a, b, (1 - s) * (1 - t)], [a + 1, b, s * (1 - t)], [a, b + 1, (1 - s) * t], [a + 1, b + 1, s * t]]
				.forEach(([p, q, w]) => { if (p >= 0 && q >= 0 && p < nx && q < ny) sum[q * nx + p] += w; });
		}
		const mean = n / (nx * ny);
		mesh = document.createElement('canvas');
		mesh.width = nx; mesh.height = ny;
		const picture = new ImageData(nx, ny);
		sum.forEach((m, i) => {
			const t = Math.min(Math.max((Math.log10(m / mean + .05) + .75) / 1.75, 0), 1);
			picture.data.set([5 + 205 * t ** 2.6, 10 + 215 * t ** 2, 26 + 225 * t ** 1.25, 255], i * 4);
		});
		mesh.getContext('2d').putImageData(picture, 0, 0);
	}

	/* How much of the pull the tree still carries at a distance, once the grid takes the smooth part. */
	function near(r) {
		const u = r / (2 * SPLIT);
		const t = 1 / (1 + .3275911 * u);
		const erfc = t * (.254829592 + t * (-.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-u * u);
		return erfc + 2 * u / Math.sqrt(Math.PI) * Math.exp(-u * u);
	}

	function size() {
		const box = stage.getBoundingClientRect();
		scale = Math.min(window.devicePixelRatio || 1, 2);
		wide = box.width; high = box.height;
		canvas.width = Math.round(wide * scale);
		canvas.height = Math.round(high * scale);
	}

	function drawPairs(x, y) {
		// One line in eight, in small groups, so crowded directions grow brighter.
		context.lineWidth = .7;
		context.strokeStyle = 'rgba(' + GOLD + ', .11)';
		for (let group = 0; group < 60; group++) {
			context.beginPath();
			for (let i = group * 8; i < n; i += 480) {
				context.moveTo(x * wide, y * wide);
				context.lineTo(px[i] * wide, py[i] * wide);
			}
			context.stroke();
		}
	}

	function drawMesh(x, y) {
		context.save();
		context.imageSmoothingEnabled = false;
		// The grid covers everything. It is drawn thinner inside the ring, where the tree adds the detail.
		const fade = context.createRadialGradient(x * wide, y * wide, RING * .35 * wide, x * wide, y * wide, RING * wide);
		fade.addColorStop(0, 'rgba(0, 0, 0, .12)');
		fade.addColorStop(1, 'rgba(0, 0, 0, .93)');
		context.fillStyle = fade;
		context.fillRect(0, 0, wide, high);
		context.globalCompositeOperation = 'source-in';
		context.drawImage(mesh, 0, 0, wide, high);
		context.restore();
		context.beginPath();
		for (let i = 1; i < 48; i++) { context.moveTo(i * CELL * wide, 0); context.lineTo(i * CELL * wide, high); }
		for (let i = 1; i < 27; i++) { context.moveTo(0, i * CELL * wide); context.lineTo(wide, i * CELL * wide); }
		context.lineWidth = 1;
		context.strokeStyle = 'rgba(4, 8, 21, .55)';
		context.stroke();
		context.beginPath();
		context.arc(x * wide, y * wide, RING * wide, 0, 2 * Math.PI);
		context.lineWidth = 1.5;
		context.strokeStyle = 'rgba(' + GOLD + ', .9)';
		context.stroke();
	}

	function drawBoxes(x, y, step) {
		const now = walk(x, y, way === 'grid' ? RING : 0);
		const chosen = new Set(now);
		now.forEach(id => { if (!shown[id]) active.push(id); });
		active = active.filter(id => {
			shown[id] = Math.min(Math.max(shown[id] + (chosen.has(id) ? step : -step), 0), 1);
			return shown[id] > 0;
		});
		active.forEach(id => {
			const far = Math.hypot(node.cx[id] - x, node.cy[id] - y);
			const part = way === 'grid' ? near(far) : 1;
			const heavy = Math.min(Math.log2(node.mass[id] + 1) / 9, 1);
			const alpha = shown[id] * part;
			if (alpha < .01) return;
			const cx = node.cx[id] * wide, cy = node.cy[id] * wide;
			context.strokeStyle = 'rgba(' + GOLD + ', ' + alpha * (.10 + .34 * heavy) + ')';
			context.lineWidth = .8;
			context.beginPath(); context.moveTo(x * wide, y * wide); context.lineTo(cx, cy); context.stroke();
			if (node.mass[id] > 1) {
				const side = node.side[id] * wide;
				context.strokeStyle = 'rgba(' + GOLD + ', ' + alpha * .62 + ')';
				context.lineWidth = 1;
				context.strokeRect(node.x[id] * wide + .5, node.y[id] * wide + .5, side - 1, side - 1);
			}
			context.fillStyle = 'rgba(255, 240, 210, ' + alpha + ')';
			context.beginPath(); context.arc(cx, cy, .8 + 3.6 * heavy * heavy * Math.min(wide / 900, 1.3), 0, 2 * Math.PI); context.fill();
		});
		return now.length;
	}

	function draw(step) {
		const { x, y } = at;
		context.setTransform(scale, 0, 0, scale, 0, 0);
		context.clearRect(0, 0, wide, high);
		let pulls = n;
		if (way === 'pairs') drawPairs(x, y);
		else {
			if (way === 'grid') drawMesh(x, y);
			pulls = drawBoxes(x, y, step);
		}
		context.fillStyle = '#fff';
		context.strokeStyle = '#040815';
		context.lineWidth = 3;
		context.beginPath(); context.arc(x * wide, y * wide, 6, 0, 2 * Math.PI); context.stroke(); context.fill();
		const number = '<strong>' + pulls.toLocaleString('en-US') + '</strong>';
		count.innerHTML = zh
			? number + (way === 'grid' ? ' 次引力计算，再读一次网格' : ' 次引力计算')
			: number + (way === 'grid' ? ' pulls to add up, and one look at the grid' : ' pulls to add up');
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
			at = { x: .47 + .33 * Math.sin(clock * .16), y: .29 + .17 * Math.sin(clock * .23 + .4) };
		}
		draw(step * 5);
		const fading = active.some(id => shown[id] < 1);
		const moving = goal ? Math.hypot(goal.x - at.x, goal.y - at.y) > 1e-4 : wanted;
		if (visible && !document.hidden && (moving || fading)) frame = requestAnimationFrame(tick);
	}
	function wake() {
		if (!node || frame) return;
		last = performance.now();
		frame = requestAnimationFrame(tick);
	}

	function choose(next) {
		way = next;
		active.forEach(id => { shown[id] = 0; });
		active = [];
		buttons.forEach(button => button.setAttribute('aria-pressed', button.dataset.way === way));
		figure.dataset.now = way;
		wake();
	}

	function point(event) {
		const box = stage.getBoundingClientRect();
		goal = {
			x: Math.min(Math.max((event.clientX - box.left) / box.width, .005), .995),
			y: Math.min(Math.max((event.clientY - box.top) / box.width, .005), TALL - .005)
		};
		touched = true;
		update();
		wake();
	}

	const toggle = document.createElement('button');
	function update() {
		const running = wanted && !touched;
		toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (running ? 'M9 5v14m6-14v14' : 'M7 4L19 12 7 20Z') + '"/></svg>';
		toggle.setAttribute('aria-label', running
			? (zh ? '停止移动' : 'Stop the moving point')
			: (zh ? '让这一点自己移动' : 'Let the point move by itself'));
	}

	function start(data) {
		const raw = new Uint16Array(data);
		n = raw.length / 2;
		px = new Float32Array(n);
		py = new Float32Array(n);
		for (let i = 0; i < n; i++) {
			px[i] = (raw[2 * i] + .5) / 65536;
			py[i] = (raw[2 * i + 1] + .5) / 65536 * TALL;
		}
		buildTree();
		buildMesh();
		size();

		toggle.type = 'button';
		toggle.className = 'film-toggle';
		toggle.addEventListener('click', () => {
			const running = wanted && !touched;
			wanted = !running;
			touched = running;
			goal = null;
			update();
			wake();
		});
		stage.append(toggle);
		update();
		buttons.forEach(button => { button.disabled = false; button.addEventListener('click', () => choose(button.dataset.way)); });
		canvas.addEventListener('pointermove', point);
		canvas.addEventListener('pointerdown', point);
		canvas.addEventListener('keydown', event => {
			const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
			if (!move) return;
			event.preventDefault();
			const from = goal || at;
			goal = { x: Math.min(Math.max(from.x + move[0] * .02, .005), .995), y: Math.min(Math.max(from.y + move[1] * .02, .005), TALL - .005) };
			touched = true;
			update();
			wake();
		});
		new ResizeObserver(() => { size(); if (!frame) draw(1); }).observe(stage);
		new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; if (visible) wake(); }, { threshold: .1 }).observe(stage);
		document.addEventListener('visibilitychange', wake);
		figure.classList.add('is-ready');
		choose(way);
		draw(1);
	}

	// The particles are fetched when the figure comes near.
	const watcher = new IntersectionObserver(entries => {
		if (!entries.some(entry => entry.isIntersecting)) return;
		watcher.disconnect();
		fetch(stage.dataset.src).then(answer => { if (!answer.ok) throw new Error(answer.status); return answer.arrayBuffer(); }).then(start).catch(() => {});
	}, { rootMargin: '600px' });
	watcher.observe(stage);
}());
