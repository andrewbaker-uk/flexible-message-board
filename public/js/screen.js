function UserInterface() {
	var self = this;

	self.headerVisible = true;

	self.layouts = {
		fullscreen: function() {
			return $('<div>').attr('id', 'slideshow').addClass('layout2-slideshow');
		}
	};

	self.updateFrames = function() {
		console.log('Updating Frames');
		var layout = window.state.settings.layout;

		var frame = self.layouts[layout];

		self.resetFrame();
		$('#frame').append(frame);
	};

	self.renderSlide = function() {
		const pinned = window.boardView.pinned();
		const viewName = pinned ?? (window.state.currentMessage?.type === 'view' ? window.state.currentMessage.view : null);

		// Leave an unchanged view alone, so that a live stream keeps playing.
		const shown = $('#slideshow > .view');
		if (viewName && shown.length && window.boardView.isCurrent(shown, viewName) && this.shownLayout === window.state.settings.layout) {
			return;
		}
		this.shownLayout = window.state.settings.layout;

		if (pinned) {
			this.updateFrames();
			$('#slideshow').append(window.boardView.render(pinned));
			return;
		}

		if (window.state.currentMessage === null) {
			self.resetFrame();
			self.renderNoMessages();
			return;
		}

		this.updateFrames();

		var msgType = window.state.currentMessage.type;

		if (msgType === 'slide') {
			$('#slideshow').append( $('<div>').append(window.state.currentMessage.content).addClass('auto-margin') );
		} else if (msgType === 'view') {
			$('#slideshow').append(window.boardView.render(window.state.currentMessage.view));
		} else {
			if (window.plugin.loaded[msgType] && typeof window.plugin.loaded[msgType].renderScreen == 'function') {
				window.plugin.loaded[msgType].renderScreen(window.state.currentMessage);
			}
		}
	};

	self.renderNoMessages = function() {
		console.log('No Messages');

		if ($('#frame').children('.noMessages').length > 0) {
			return;
		}

		$('#frame').append('<div class="noMessages">FMB is working, but has no messages!<br /><br />An admin should create some with the control panel!</div>');
	};

	self.setStatus = function(message, karma) {
		console.log('Status: ', message, karma);

		$('#status').text(message);
		$('#status').removeClass('bad good neutral');
		$('#status').addClass(karma);
	};

	self.showHeader = function() {
		if (window.state.ui.headerVisible === false) {
			window.state.ui.headerVisible = true;
			$('#header').slideDown(2000);
		}
	};

	self.hideHeader = function() {
		if (window.state.ui.headerVisible === true) {
			window.state.ui.headerVisible = false;
			$('#header').slideUp(2000);
		}
	};

	self.resetFrame = function() {
		$('#frame').remove();
		$('body').append( '<div id="frame"></div>' );
	};

	return self;
}

function Sound() {
	this.alarm = document.getElementById('alarm');

	this.play = function() {
		this.alarm.play();
	};
}

function ServerConnectionHandler() {
	var self = this;

	const screenName = new URLSearchParams(window.location.search).get('screen') || '';

	self.socket = io({ auth: { screen: screenName } });

	self.setupSocketHandlers = function() {
		self.socket.on('connect', function() {
			window.state.ui.hideHeader();
			window.state.ui.setStatus('Connected', 'good');
		});

		self.socket.on('disconnect', function() {
			window.state.ui.showHeader();
			window.state.ui.setStatus('Disconnected', 'bad');
		});

		self.socket.on('initialise', function(data) {
			console.log('Initialising Screen with data');

			window.state.settings = data.settings;
			window.state.currentMessage = data.message;

			window.applyTheme(data.settings.theme);
			window.state.ui.renderSlide();
		});

		self.socket.on('message', function(data) {
			console.log(data.message);
			window.state.currentMessage = data.message

			// A pinned screen ignores the rotation.
			if (!window.boardView.pinned()) {
				window.state.ui.renderSlide();
			}
		});

		self.socket.on('settings', function(data) {
			console.log('Updating Settings');
			window.state.settings = data.settings;

			window.applyTheme(data.settings.theme);
			window.state.ui.renderSlide();
		});

		self.socket.on('board', function(data) {
			const before = window.boardView.pinned();
			window.boardView.update(data, screenName);

			// Redraw only when a board view is involved, so slides and videos aren't restarted.
			const pinned = window.boardView.pinned();
			const showingView = pinned || before || window.state.currentMessage?.type === 'view';

			if (window.state.settings.layout && showingView) {
				window.state.ui.renderSlide();
			}
		});

		self.socket.on('refresh', function() {
			window.location.reload();
		});
	};

	self.init = function() {
		self.setupSocketHandlers();
	};

	return this;
}

function State() {
	this.settings = [];
	this.currentMessage = null;
	
	this.ui = new UserInterface();
	this.sound = new Sound();

	this.connectionHandler = new ServerConnectionHandler();

	return this;
}

function Plugin() {
	this.loaded = {};

	// Plugin scripts are included by the page; each defines a global of the same name.
	this.loadPlugins = function() {
		for (const name of ['shoutout', 'youtube']) {
			if (window[name]) {
				this.loaded[name] = new window[name]();
			}
		}
	};
}

function init() {
	window.state = new State();
	window.state.ui.resetFrame();

	window.plugin = new Plugin();
	window.plugin.loadPlugins();
	
	window.state.connectionHandler.init();
}

$(document).ready(init);
