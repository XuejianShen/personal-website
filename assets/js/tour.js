/* The tour, and every film with a wall label elsewhere: films play only while they are on screen, and two pictures share one frame.
   A film gets its address (data-src) only when it is about to play: Safari asks for every film of a page at once and the first one then stalls.
   Without this script the films show their still pictures and the compared pictures sit side by side. */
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
		// phones get a lighter copy where there is one
		const source = Array.from(video.querySelectorAll('source')).find(s => !s.media || matchMedia(s.media).matches);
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
				if (!video.src) video.src = source.dataset.src;
				video.play().catch(error => {
					// The browser refused to start by itself, so offer the play button instead.
					if (error.name === 'NotAllowedError') { wanted = false; update(); }
				});
			} else if (!video.paused) {
				video.pause();
			}
		}
		button.addEventListener('click', () => { wanted = !wanted; visible = true; update(); });
		// data-from="seconds": the first showing starts where there is something to see. Later rounds show the whole film.
		const from = Number(frame.dataset.from);
		if (from) video.addEventListener('loadedmetadata', () => { video.currentTime = from; }, { once: true });
		// data-until="seconds": behind a heading a film turns back before its credits. The wall label names the authors there.
		const until = Number(frame.dataset.until);
		if (until) video.addEventListener('timeupdate', () => {
			if (video.currentTime >= until) video.currentTime = 0;
			frame.classList.toggle('is-turning', video.currentTime > until - .8);
		});
		video.addEventListener('ended', () => { wanted = false; update(); });   // a film without a loop rests on its last picture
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

	/* A film can carry a running readout. data-clock="seconds:age ..." gives the age of its universe in millions
	   of years, and data-width="seconds:width ..." gives the width of the view in megaparsecs, for a steady zoom. */
	function setUpReadout(frame) {
		const video = frame.querySelector('video');
		const zoom = 'width' in frame.dataset;
		const marks = (zoom ? frame.dataset.width : frame.dataset.clock).split(' ').map(mark => mark.split(':').map(Number));
		const clock = document.createElement('p');
		clock.className = 'film-clock';
		clock.setAttribute('aria-hidden', 'true');
		frame.append(clock);
		const credits = Number(frame.dataset.credits || Infinity);

		function show() {
			clock.hidden = video.readyState < 2 || video.currentTime >= credits;   // the poster is from another moment
			let next = marks.findIndex(mark => mark[0] > video.currentTime);
			if (next < 0) next = marks.length - 1;
			const [t0, a0] = marks[Math.max(next - 1, 0)];
			const [t1, a1] = marks[next];
			const part = t1 > t0 ? Math.min((video.currentTime - t0) / (t1 - t0), 1) : 0;
			if (zoom) {
				const width = a0 * Math.pow(a1 / a0, part);
				const shown = width < 20 ? width.toFixed(1) : Math.round(width);
				clock.textContent = zh ? '画面宽 ' + shown + ' 兆秒差距' : shown + ' megaparsecs across';
			} else {
				const age = Math.round((a0 + part * (a1 - a0)) / 10) * 10;
				clock.textContent = zh
					? '大爆炸后 ' + (age / 100).toFixed(1) + ' 亿年'
					: (age < 1000 ? age + ' million' : (age / 1000).toFixed(2) + ' billion') + ' years after the Big Bang';
			}
			if (!video.paused) requestAnimationFrame(show);
		}
		['play', 'seeked', 'loadeddata'].forEach(name => video.addEventListener(name, show));
		show();
	}

	/* data-names="seconds:label|seconds:label" names what the film shows, for a film that moves from picture to picture. */
	function setUpNames(frame) {
		const video = frame.querySelector('video');
		const marks = frame.dataset.names.split('|').map(mark => {
			const cut = mark.indexOf(':');
			return [Number(mark.slice(0, cut)), mark.slice(cut + 1)];
		});
		const label = document.createElement('p');
		label.className = 'film-clock';
		label.setAttribute('aria-hidden', 'true');
		frame.append(label);
		const credits = Number(frame.dataset.credits || Infinity);
		function show() {
			// The poster is the last picture, so it carries the last name until the film has loaded.
			const named = video.readyState < 2 ? marks : marks.filter(mark => mark[0] <= video.currentTime + .01);
			label.textContent = named[named.length - 1][1];
			label.hidden = video.currentTime >= credits;
			if (!video.paused) requestAnimationFrame(show);
		}
		['play', 'seeked', 'loadeddata'].forEach(name => video.addEventListener(name, show));
		show();
	}

	/* The last film plays behind the closing words. They step aside while it runs, until the second in data-rest. */
	function setUpEnding(section) {
		const film = section.querySelector('.film');
		const video = film.querySelector('video');
		const show = () => section.classList.toggle('is-playing', !video.paused && !video.ended && video.currentTime < Number(film.dataset.rest));
		['play', 'pause', 'ended', 'seeked', 'timeupdate'].forEach(name => video.addEventListener(name, show));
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
	document.querySelectorAll('.film[data-clock], .film[data-width]').forEach(setUpReadout);
	document.querySelectorAll('.film[data-names]').forEach(setUpNames);
	document.querySelectorAll('.ending').forEach(setUpEnding);
	document.querySelectorAll('.compare').forEach(setUpComparison);
}());
