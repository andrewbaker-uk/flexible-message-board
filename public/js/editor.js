// The slide editor: Jodit (MIT licence).
const darkTheme = document.documentElement.dataset.bsTheme === 'dark';

window.slideEditor = Jodit.make('#slideEdit', {
	height: 420,
	theme: darkTheme ? 'dark' : 'default',
	// Match the screen's font, and don't glare in a dark room.
	iframeStyle: Jodit.defaultOptions.iframeStyle
		+ 'body{font-family:sans-serif;font-size:16px}'
		+ (darkTheme ? 'html,body{background:#222f3e;color:#fff}' : ''),
	// Edit inside a frame, so a slide's own <style> can't restyle the control panel.
	iframe: true,
	// Jodit otherwise downloads a code editor and formatter from the internet for its HTML view.
	sourceEditor: 'area',
	beautifyHTML: false,
	hidePoweredByJodit: true,
	toolbarAdaptive: false,
	buttons: [
		'undo', 'redo', '|', 'paragraph', 'font', 'fontsize', '|',
		'bold', 'italic', 'underline', 'strikethrough', 'brush', '|',
		'left', 'center', 'right', '|', 'ul', 'ol', '|',
		'table', 'image', 'link', 'symbols', '|', 'eraser', 'source'
	],
	controls: {
		fontsize: {
			list: Jodit.atom(['12', '18', '24', '36', '48', '72', '96', '144'])
		}
	}
});

// Jodit updates the form field after a short delay, so copy the latest text when the form is sent.
window.slideEditor.element.form.addEventListener('submit', () => {
	window.slideEditor.element.value = window.slideEditor.value;
});
