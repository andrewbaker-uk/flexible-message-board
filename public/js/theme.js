// Applies the chosen theme to the screen. The control panel has it set by the server.
window.applyTheme = function({ name = 'classic', accent = '', background = '' } = {}) {
	const { body } = document;

	body.dataset.theme = name;
	body.style.setProperty('--accent-custom', accent || 'initial');
	body.style.setProperty('--background', background ? `url("${background}")` : 'none');
	body.toggleAttribute('data-background', Boolean(background));
};
