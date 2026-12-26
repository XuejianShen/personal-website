/* Simulation tour: films play only while they are on screen, and two pictures share one frame.
   Without this script the films keep their native controls and the pictures sit side by side. */
(function () {
	'use strict';
	const zh = document.documentElement.lang.startsWith('zh');
	const reduce = matchMedia('(prefers-reduced-motion: reduce)');
	const saver = () => Boolean(navigator.connection && navigator.connection.saveData);
	const PLAY = 'M7 4L19 12 7 20Z';
	const PAUSE = 'M9 5v14m6-14v14';

	function setUpFilm(frame) {
		const video = frame.querySelector('video');
		const button = document.createElement('button');
		const name = video.getAttribute('aria-label');
		let visible = false;
		let wanted = !reduce.matches && !saver();

		video.controls = false;
		button.type = 'button';
		button.className = 'film-toggle';
		button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>';
		frame.append(button);

		function update() {
			button.querySelector('path').setAttribute('d', wanted ? PAUSE : PLAY);
			button.classList.toggle('is-waiting', !wanted);
			button.setAttribute('aria-label', (wanted
				? (zh ? '暂停影片：' : 'Pause film: ')
				: (zh ? '播放影片：' : 'Play film: ')) + name);
			if (wanted && visible && !document.hidden) {
				video.play().catch(error => {
					// The browser refused to start by itself, so offer the play button instead.
					if (error.name === 'NotAllowedError') { wanted = false; update(); }
				});
			} else {
				video.pause();
			}
		}
		button.addEventListener('click', () => { wanted = !wanted; visible = true; update(); });
		reduce.addEventListener('change', () => { wanted = !reduce.matches; update(); });
		document.addEventListener('visibilitychange', update);
		if ('IntersectionObserver' in window) {
			new IntersectionObserver(entries => {
				visible = entries[entries.length - 1].isIntersecting;
				update();
			}, { threshold: .2 }).observe(frame);
		} else {
			visible = true;
		}
		update();
	}

	function setUpComparison(box) {
		const slider = document.createElement('input');
		slider.type = 'range';
		slider.min = 0;
		slider.max = 100;
		slider.value = 50;
		slider.className = 'compare-slider';
		slider.setAttribute('aria-label', box.dataset.label);
		function move() {
			box.style.setProperty('--split', slider.value + '%');
			slider.setAttribute('aria-valuetext', zh
				? '左侧画面占 ' + slider.value + '%'
				: slider.value + '% of the frame shows the left picture');
		}
		slider.addEventListener('input', move);
		box.append(slider);
		box.classList.add('is-ready');
		move();
	}

	document.querySelectorAll('.film').forEach(setUpFilm);
	document.querySelectorAll('.compare').forEach(setUpComparison);
}());
