// Apply the saved appearance before the stylesheets paint the page.
(function () {
	'use strict';

	var root = document.documentElement;
	var storageKey = 'shenxuejian-theme';
	var system = window.matchMedia('(prefers-color-scheme: dark)');
	var chinese = root.lang.indexOf('zh') === 0;
	var buttons = [];
	var choice = readChoice();

	function readChoice() {
		try {
			var value = window.localStorage.getItem(storageKey);
			return value === 'dark' || value === 'light' ? value : null;
		} catch (error) {
			return null;
		}
	}

	function applyTheme() {
		var dark = choice === 'dark' || (choice === null && system.matches);
		root.dataset.theme = dark ? 'dark' : 'light';
		buttons.forEach(function (button) {
			button.setAttribute('aria-pressed', String(dark));
			button.title = dark
				? (chinese ? '切换到浅色模式' : 'Switch to light mode')
				: (chinese ? '切换到深色模式' : 'Switch to dark mode');
		});
	}

	function toggleTheme() {
		choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
		applyTheme();
		try {
			window.localStorage.setItem(storageKey, choice);
		} catch (error) {
			// The switch still works on this page when storage is unavailable.
		}
	}

	applyTheme();

	// Only the J of Baskerville reaches back under the bracket before it, so only Baskerville needs room there (.name-open).
	var pen = document.createElement('canvas').getContext('2d');
	function nameWidth(font) {
		pen.font = '40px ' + font;
		return pen.measureText('Xuejian(Jacob) Shen').width;
	}
	if (pen && nameWidth('Baskerville, monospace') !== nameWidth('monospace')) {
		root.classList.add('has-baskerville');
	}

	document.addEventListener('DOMContentLoaded', function () {
		buttons = document.querySelectorAll('button.theme-toggle');
		buttons.forEach(function (button) {
			button.addEventListener('click', toggleTheme);
		});
		applyTheme();
	});

	if (system.addEventListener) {
		system.addEventListener('change', applyTheme);
	} else {
		system.addListener(applyTheme);
	}
	window.addEventListener('storage', function (event) {
		if (event.key === storageKey || event.key === null) {
			choice = readChoice();
			applyTheme();
		}
	});
	window.addEventListener('pageshow', function (event) {
		if (event.persisted) {
			choice = readChoice();
			applyTheme();
		}
	});
})();
