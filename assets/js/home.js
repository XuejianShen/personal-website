/* The cover moves only while it is visible. Changing scenes is always manual. */
(function () {
	'use strict';
	const cover = document.querySelector('.cover');
	const scenes = [...cover.querySelectorAll('.scene')];
	const labels = [...cover.querySelectorAll('.cover-caption span')];
	const controls = cover.querySelector('.scene-controls');
	const motion = controls.querySelector('.motion');
	const reduce = matchMedia('(prefers-reduced-motion: reduce)');
	const zh = document.documentElement.lang.startsWith('zh');
	const film = document.getElementById('journey');
	let selected = 0;
	let visible = true;
	let paused = reduce.matches || Boolean(navigator.connection && navigator.connection.saveData);

	function update() {
		const moving = !paused && visible && !film.open && !document.hidden;
		cover.classList.toggle('moving', !reduce.matches);
		cover.classList.toggle('frozen', !moving);
		motion.hidden = selected === 0 && reduce.matches;
		motion.setAttribute('aria-label', paused
			? (zh ? '播放动态画面' : 'Play movement')
			: (zh ? '暂停动态画面' : 'Pause movement'));
		motion.querySelector('path').setAttribute('d', paused ? 'M7 4L19 12 7 20Z' : 'M9 5v14m6-14v14');

		scenes.forEach((scene, i) => {
			if (scene.tagName !== 'VIDEO') return;
			if (moving && selected === i) {
				if (!scene.hasAttribute('src')) scene.src = scene.dataset.src;
				scene.play().catch(() => {
					if (i === selected && !scene.paused) return;
					if (i === selected && visible && !document.hidden && !film.open && !paused) {
						paused = true;
						update();
					}
				});
			} else scene.pause();
		});
	}
	function select(n) {
		selected = (n + scenes.length) % scenes.length;
		scenes.forEach((scene, i) => {
			scene.classList.toggle('current', i === selected);
			labels[i+1].hidden = i !== selected;
		});
		labels[0].textContent = '0' + (selected + 1) + ' / 0' + scenes.length;
		update();
	}
	controls.querySelector('.previous').onclick = () => select(selected - 1);
	controls.querySelector('.next').onclick = () => select(selected + 1);
	motion.onclick = () => { paused = !paused; update(); };
	reduce.addEventListener('change', () => { paused = reduce.matches; update(); });
	controls.hidden = false;
	document.addEventListener('visibilitychange', update);
	new MutationObserver(update).observe(film, { attributes: true, attributeFilter: ['open'] });
	if ('IntersectionObserver' in window) {
		new IntersectionObserver(entries => {
			visible = entries[0].isIntersecting;
			update();
		}).observe(cover);
	}
	function header() {
		document.body.classList.toggle('scrolled', scrollY > 30);
	}
	window.addEventListener('scroll', header, { passive: true });
	header();
	update();
}());
