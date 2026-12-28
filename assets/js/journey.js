/* Optional Lumina film. Scroll position, the film timeline and galaxy tilt
   share one frame number. The homepage never scrolls with the film. */
(function () {
	'use strict';

	function init() {
		const open = document.getElementById('explore-universe');
		const panel = document.getElementById('journey');
		if (!open || !panel || !panel.showModal) return;

		const byId = suffix => panel.querySelector('#journey-' + suffix);
		const screen = panel.querySelector('.journey-screen');
		const video = panel.querySelector('video');
		const quality = byId('quality');
		const connection = navigator.connection;
		const constrained = connection && (connection.saveData ||
			['slow-2g', '2g', '3g'].includes(connection.effectiveType));
		if (window.matchMedia('(pointer: coarse) and (max-width: 740px)').matches || constrained) {
			quality.value = '1080';
		}
		const credits = byId('credits');
		const chapters = [...panel.querySelectorAll('[data-chapter]')];
		const play = byId('play'), track = byId('position'), tilt = byId('tilt');
		const label = byId('label'), title = byId('title'), hint = byId('hint');
		const clock = byId('clock'), status = panel.querySelector('.journey-status');
		const zh = document.documentElement.lang.startsWith('zh');
		const fields = zh
			? ['暗物质', '气体密度', '恒星密度', '恒星形成', '金属丰度', '气体速率', '中性氢', '氦电离', '气体中的电离氦']
			: ['Dark matter', 'Gas density', 'Stellar density', 'Star formation', 'Metallicity', 'Gas speed', 'Neutral hydrogen', 'Helium ionization', 'Ionized helium in gas'];
		const zoomFields = zh
			? ['暗物质', '气体速率', '气体温度', '星光']
			: ['Dark matter', 'Gas speed', 'Gas temperature', 'Stellar light'];
		const hints = zh
			? ['滚动探索 ↓', '滚动缩放 ↓', '左右拖动改变视角 ↔']
			: ['Scroll to explore ↓', 'Scroll to zoom ↓', 'Drag to tilt ↔'];
		const loading = zh ? '正在加载影片…' : 'Loading film…';
		const loadError = zh ? '无法加载影片。请按播放重试。' : 'Film unavailable. Press Play to retry.';
		const fps = 30, end = Number(track.max), turn = end - Number(tilt.max);
		const clamp = (n, max = 1) => Math.min(max, Math.max(n, 0));
		const two = n => String(n).padStart(2, '0');
		const put = (node, text) => { if (node.textContent !== text) node.textContent = text; };
		let frame = 0, chapter = -1, animation = 0, lastY = 0, playing = false;
		let savedBody, savedRoot, loadTimer;

		// Reserve the last eighth of the scroll distance for the short tilt.
		const distance = () => Math.max(1, panel.scrollHeight - panel.clientHeight);
		function alignScroll() {
			const progress = frame < turn
				? .875 * frame / turn
				: .875 + .125 * (frame - turn) / (end - turn);
			panel.scrollTop = Math.round(progress * distance());
			lastY = panel.scrollTop;
		}

		function setButton() {
			const replay = frame === end;
			const text = playing ? (zh ? '暂停' : 'Pause') : replay ? (zh ? '重播' : 'Replay') : (zh ? '播放' : 'Play');
			play.setAttribute('aria-label', text);
			play.querySelector('path').setAttribute('d', playing
				? 'M5 4h5v16H5zM14 4h5v16h-5z'
				: replay ? 'M2 4v7h7L6 8A7 7 0 1 1 6 17L3 19A10 10 0 1 0 4 6Z' : 'M6 3 21 12 6 21Z');
		}

		function display(n) {
			frame = clamp(Math.round(n), end);
			const t = frame / fps;
			const page = frame >= turn ? 2 : t >= 25.5 ? 1 : 0;
			if (page !== chapter) {
				chapter = page;
				chapters.forEach((button, i) => button.setAttribute('aria-current', String(i === page)));
				tilt.hidden = page !== 2;
				put(hint, hints[page]);
			}

			if (page === 0) {
				const i = clamp(Math.floor((t + .5) / 3), fields.length - 1);
				put(label, (zh ? '物理场 ' : 'Field ') + two(i + 1) + ' / 09');
				put(title, fields[i]);
			} else if (page === 1) {
				// The source zoom plays at double speed, easing to rest before the tilt.
				const s = 2 * (t - 25) + 1.5;
				const e = clamp((s - 46.375) / 1.5);
				const stops = clamp((Math.min(s, 47.875) - 1 - 1.5 * (e ** 3 - .5 * e ** 4)) / 4.5, 10.25);
				const zoom = Math.round(2 ** stops).toLocaleString(zh ? 'zh-CN' : 'en-US');
				put(label, (zh ? '放大' : 'Zoom') + '　·　' + zoom + '×');
				put(title, zoomFields[s < 9.1 ? 0 : s < 19.9 ? 1 : s < 33.4 ? 2 : 3]);
			} else {
				const x = clamp((frame - turn - .9) / 100.8);
				const angle = Math.round(90 * x * x * (3 - 2 * x));
				put(label, (zh ? '倾角 ' : 'Inclination ') + angle + '°');
				put(title, zh ? '与银河系质量相当的盘星系' : 'Milky Way–mass disk');
				tilt.value = frame - turn;
				tilt.setAttribute('aria-valuetext', zh ? '相对正面倾斜 ' + angle + '°' : angle + ' degrees from face-on');
			}

			// Ease the crop out on portrait displays to keep the whole disk visible.
			const u = clamp((t - 40) / 7.5), inset = u * u * (3 - 2 * u);
			video.style.setProperty('--film-height', (100 - 37 * inset) + '%');
			video.style.setProperty('--film-top', 15 * inset + '%');
			track.value = frame;
			track.style.setProperty('--p', frame / end * 100 + '%');
			const stamp = '00:' + two(frame === end ? 53 : Math.floor(t));
			put(clock, stamp + ' / 00:53');
			track.setAttribute('aria-valuetext', stamp + ' — ' + title.textContent);
		}

		// During a fling, request only the most recent frame after each seek.
		function sync() {
			if (panel.open && !playing && video.readyState && !video.seeking && !video.error
					&& Math.abs(video.currentTime - frame / fps) > .016) {
				video.currentTime = frame / fps;
			}
		}

		function pause() {
			playing = false;
			cancelAnimationFrame(animation);
			video.pause();
			setButton();
		}

		function seek(n, scroll = true) {
			if (playing) pause();
			display(n);
			setButton();
			if (scroll) alignScroll();
			sync();
		}

		function step() {
			if (!playing) return;
			if (video.seeking || video.readyState < 2) {
				animation = requestAnimationFrame(step);
				return;
			}
			const n = Math.floor(video.currentTime * fps);
			if (n !== frame) {
				display(n);
				alignScroll();
			}
			if (frame === end || video.ended) {
				// The hosted film goes on to a credits card, which stays out of view here.
				pause();
				sync();
				return;
			}
			animation = requestAnimationFrame(step);
		}

		function waitForFilm() {
			clearTimeout(loadTimer);
			loadTimer = setTimeout(() => {
				if (panel.open && !video.error && video.readyState < 2) {
					put(status, loading);
					status.hidden = false;
				}
			}, 450);
		}

		function hideStatus() {
			clearTimeout(loadTimer);
			status.hidden = true;
		}

		function load(resume = false) {
			pause();
			hideStatus();
			video.preload = 'auto';
			if (frame === 0) video.poster = video.dataset.src;
			video.src = quality.selectedOptions[0].dataset.src || open.href;
			video.load();
			// Both encodes use the same frame numbers. Seek after metadata arrives.
			playing = resume;
			setButton();
			waitForFilm();
		}

		function start() {
			if (frame === end) seek(0);
			if (video.error) return load(true);
			playing = true;
			setButton();
			if (!video.readyState) return;
			if (Math.abs(video.currentTime - frame / fps) > .016) {
				video.currentTime = frame / fps;
			}
			video.play().catch(error => {
				if (playing && error.name !== 'AbortError') pause();
			});
			animation = requestAnimationFrame(step);
		}

		quality.onchange = () => load(playing);
		video.addEventListener('loadedmetadata', () => {
			if (playing) start();
			else sync();
		});
		video.addEventListener('seeked', sync);
		video.addEventListener('loadeddata', () => {
			video.removeAttribute('poster');
			hideStatus();
		});
		video.addEventListener('canplay', hideStatus);
		video.addEventListener('waiting', waitForFilm);
		video.addEventListener('error', () => {
			if (!panel.open) return;
			if (quality.value === '1620') {
				quality.value = '1080';
				load(playing);
				return;
			}
			pause();
			clearTimeout(loadTimer);
			put(status, loadError);
			status.hidden = false;
		});

		open.addEventListener('click', event => {
			if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			if (panel.open) return;
			savedRoot = document.documentElement.style.overflow;
			savedBody = document.body.style.overflow;
			document.documentElement.style.overflow = document.body.style.overflow = 'hidden';
			panel.showModal();
			seek(0);
			load();
		});
		byId('exit').onclick = () => panel.close();
		panel.addEventListener('close', () => {
			pause();
			hideStatus();
			video.removeAttribute('src');
			video.load();
			document.documentElement.style.overflow = savedRoot;
			document.body.style.overflow = savedBody;
			open.focus({ preventScroll: true });
		});
		byId('info').onclick = () => {
			pause();
			const image = credits.querySelector('img');
			if (!image.hasAttribute('src')) image.src = image.dataset.src;
			credits.showModal();
		};
		byId('back').onclick = () => credits.close();

		play.onclick = () => playing ? pause() : start();

		// A tap toggles playback in every chapter. Wait for an actual drag
		// before moving the galaxy, so a tap never changes the viewing angle.
		let gesture;
		screen.addEventListener('pointerdown', event => {
			if (!event.isPrimary || event.button !== 0 ||
					event.target.closest('.journey-bar, .journey-controls')) return;
			gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, tilt: chapter === 2 };
			screen.setPointerCapture(event.pointerId);
		});
		screen.addEventListener('pointermove', event => {
			if (!gesture || gesture.id !== event.pointerId) return;
			const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
			if (!gesture.moved) {
				if (Math.hypot(dx, dy) < 6) return;
				gesture.moved = true;
				gesture.tilt = gesture.tilt && Math.abs(dx) > Math.abs(dy);
			}
			if (gesture.tilt) {
				const rect = screen.getBoundingClientRect();
				seek(turn + clamp((event.clientX - rect.left) / rect.width) * (end - turn));
			}
		});
		screen.addEventListener('pointerup', event => {
			if (!gesture || gesture.id !== event.pointerId) return;
			if (!gesture.moved) play.click();
			gesture = null;
		});
		screen.addEventListener('lostpointercapture', event => {
			if (gesture && gesture.id === event.pointerId) gesture = null;
		});
		chapters.forEach((button, index) => {
			button.onclick = () => {
				const resume = playing;
				seek([0, 26 * fps, turn][index]);
				if (resume && index !== 2) start();
			};
		});
		track.oninput = () => seek(Number(track.value));
		tilt.oninput = () => seek(turn + Number(tilt.value));
		track.onpointerdown = pause;

		panel.addEventListener('scroll', () => {
			if (!panel.open || credits.open || Math.abs(panel.scrollTop - lastY) < .6) return;
			lastY = panel.scrollTop;
			const p = clamp(lastY / distance());
			seek(p < .875 ? p / .875 * turn : turn + (p - .875) / .125 * (end - turn), false);
		}, { passive: true });
		const interrupt = () => {
			gesture = null;
			if (playing) pause();
		};
		panel.addEventListener('wheel', interrupt, { passive: true });
		panel.addEventListener('keydown', event => {
			if (credits.open || event.target === quality || event.altKey || event.ctrlKey || event.metaKey) return;
			if (event.code === 'Space' && event.target.tagName !== 'BUTTON') {
				event.preventDefault();
				play.click();
			}
			if (event.target.tagName === 'INPUT') return;
			if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
				event.preventDefault();
				seek(frame + (event.key === 'ArrowRight' ? 1 : -1) * (chapter === 2 ? 3 : fps));
			}
			if (event.key === 'Home' || event.key === 'End') {
				event.preventDefault();
				seek(event.key === 'Home' ? 0 : end);
			}
			if (['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp'].includes(event.key)) interrupt();
		});
		window.addEventListener('resize', () => { if (panel.open) alignScroll(); });
		document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
	else init();
}());
