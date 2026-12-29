/* Beyond starlight: one galaxy in three views that share one picture. Two slanted lines divide it; drag a line, or press a name to see one view alone.
   Without this script the picture stands divided in thirds. */
(function () {
	'use strict';
	const figure = document.querySelector('.views');
	if (!figure) return;
	const zh = document.documentElement.lang.startsWith('zh'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const stage = figure.querySelector('.views-stage'), layers = [...figure.querySelectorAll('.views-layer')], names = layers.map(l => l.querySelector('span')), buttons = [...figure.querySelectorAll('[data-view]')];
	const THIRDS = [.475, .72], LEAN = .035;
	const at = [1, 1], goal = [1, 1];                       // where the two lines are and where they are heading, 0 = left edge, 1 = right edge
	let held = -1, grip = 0, alone = -1, frame = 0, last = 0, pace = 9;
	const lean = x => LEAN * Math.sin(Math.PI * Math.min(Math.max(x, 0), 1)) ** .6;       // the lines stand upright at the edges, so a view can fill the picture
	const seams = [0, 1].map(i => {
		const s = document.createElement('div'); s.className = 'views-seam'; s.tabIndex = 0; s.setAttribute('role', 'slider'); s.setAttribute('aria-orientation', 'horizontal'); s.setAttribute('aria-valuemin', 0); s.setAttribute('aria-valuemax', 100);
		const n = names.map(e => e.textContent); s.setAttribute('aria-label', zh ? n[i] + '与' + n[i + 1] + '的分界线' : 'Line between ' + n[i].toLowerCase() + ' and ' + n[i + 1].toLowerCase());
		s.innerHTML = '<i></i><b></b>'; stage.append(s);
		s.addEventListener('keydown', e => { const step = { ArrowLeft: -.03, ArrowDown: -.03, ArrowRight: .03, ArrowUp: .03, Home: -2, End: 2 }[e.key]; if (!step) return; e.preventDefault(); move(i, goal[i] + step); });
		return s;
	});
	function draw() {
		const w = stage.clientWidth, h = stage.clientHeight;
		at.forEach((x, i) => {
			const d = lean(x), top = (x + d) * 100, foot = (x - d) * 100, s = seams[i];
			layers[i + 1].style.clipPath = `polygon(${top}% 0, 101% 0, 101% 100%, ${foot}% 100%)`;
			s.style.transform = `translateX(${x * w}px)`; s.style.setProperty('--turn', Math.atan2(2 * d * w, h) + 'rad'); s.style.setProperty('--long', Math.hypot(2 * d * w, h) + 2 + 'px');
			s.setAttribute('aria-valuenow', Math.round(x * 100)); names[i + 1].style.left = foot + (top - foot) * .92 + '%'; s.classList.toggle('is-edge', x < .004 || x > .996);
		});
	}
	function tick(time) {
		const step = 1 - Math.exp(-Math.min((time - last) / 1000, .25) * pace); last = time; frame = 0; let busy = false;
		at.forEach((x, i) => { const d = goal[i] - x; at[i] = Math.abs(d) < 5e-4 || still ? goal[i] : x + d * (i === held ? 1 : step); busy = busy || at[i] !== goal[i]; });
		draw(); if (busy) run();
	}
	function run() { if (frame) return; last = performance.now(); frame = requestAnimationFrame(tick); }
	function show() { buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === alone)); figure.classList.toggle('is-alone', alone >= 0); }
	function move(i, x) {                                   // one line pushes the other ahead of it
		goal[i] = Math.min(Math.max(x, 0), 1); if (i === 0) goal[1] = Math.max(goal[1], goal[0]); else goal[0] = Math.min(goal[0], goal[1]);
		alone = goal[0] > .99 ? 0 : goal[1] < .01 ? 2 : goal[0] < .01 && goal[1] > .99 ? 1 : -1; pace = 14; show(); run();
	}
	function open(view) {
		alone = alone === view ? -1 : view; pace = 6;
		[goal[0], goal[1]] = alone < 0 ? THIRDS : [[1, 1], [0, 1], [0, 0]][alone]; show(); run();
	}
	buttons.forEach((b, i) => { b.disabled = false; b.addEventListener('click', () => open(i)); });
	const place = e => { const r = stage.getBoundingClientRect(), y = (e.clientY - r.top) / r.height; return x => (e.clientX - r.left) / r.width - (1 - 2 * y) * lean(x); };
	/* A mouse takes the nearest line at once. A finger may only want to scroll past, so it has to move sideways or tap. */
	let from = 0, near = false, moving = false;
	stage.addEventListener('pointerdown', e => {
		if (e.button) return;
		const where = place(e), far = at.map(x => Math.abs(where(x) - x)), i = Math.abs(far[0] - far[1]) > 1e-3 ? +(far[1] < far[0]) : +(at[0] > .5), x = where(at[i]);
		held = i; near = Math.abs(x - at[i]) < .04; grip = near ? at[i] - x : 0; from = e.clientX; moving = e.pointerType === 'mouse';
		stage.setPointerCapture(e.pointerId); stage.classList.add('is-held');
		if (moving) { e.preventDefault(); if (!near) move(i, x); }
	});
	stage.addEventListener('pointermove', e => { if (held < 0) return; moving = moving || Math.abs(e.clientX - from) > 8; if (moving) move(held, place(e)(at[held]) + grip); });
	stage.addEventListener('pointerup', e => { const i = held; held = -1; if (i >= 0 && !moving && !near) move(i, place(e)(at[i])); });
	['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => stage.addEventListener(n, () => { held = -1; stage.classList.remove('is-held'); }));
	new ResizeObserver(draw).observe(stage);
	figure.classList.add('is-ready'); show(); draw();
	const watch = new IntersectionObserver(entries => {     // starlight first, then the other two sweep in
		if (!entries.some(e => e.isIntersecting)) return; watch.disconnect();
		if (alone < 0 && goal[0] === 1 && goal[1] === 1) setTimeout(() => { if (goal[0] === 1 && goal[1] === 1 && alone < 0) { pace = 2.2; [goal[0], goal[1]] = THIRDS; run(); } }, still ? 0 : 900);
	}, { threshold: .55 });
	watch.observe(stage);
}());
