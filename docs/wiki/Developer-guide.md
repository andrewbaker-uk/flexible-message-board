# Developer guide

## Run and test

```bash
npm ci
npm run dev    # restarts when files change
npm test
```

The server uses Express 5, Socket.IO 4 and Pug. The pages use Bootstrap 5, jQuery and Jodit. There's no build step.

## Layout

| Path | Contents |
| --- | --- |
| `server/app.js` | Starts the server |
| `server/createServer.js` | Wires everything together |
| `server/routes.js` | Screen, sign-in, settings, theme and slide routes |
| `server/Screen.js` | The slide rotation |
| `server/board.js` | Event data and what screens receive |
| `server/steam.js` | Reads Steam groups |
| `server/plugins/` | The features, one file each |
| `server/pluginManager.js` | Loads plugins and turns them on and off |
| `server/integration.js` | Shared settings page for integrations |
| `public/views/` | Pug pages |
| `public/js/screen.js` | The screen page |
| `public/js/board.js` | Countdowns, views, announcements and draws |
| `test/` | Tests, run with `node:test` |

## Data flow

A form posts to the server. The server changes its state, saves it to a JSON file and emits a Socket.IO event. Screens redraw.

| Event | Direction | Payload |
| --- | --- | --- |
| `initialise` | To a new screen | Current message and public settings |
| `message` | To screens | The message to show |
| `settings` | To screens | Layout, sound, resolution and theme |
| `board` | To screens | Public event data |
| `shoutout-new` | To screens | Content and sound |
| `youtube-play` | To screens | Toggles play and pause |
| `refresh` | To screens | Reload the page |
| `youtube-finished` | From screens | The video that ended |

A *message* is one item in the rotation: `slide`, `youtube` or `view`.

## Write a plugin

Add a file to `server/plugins/`. It's loaded at startup and appears on the **Plugins** page. While it's off, its routes don't exist.

```js
const { requireAdmin } = require('../auth');
const { renderPage } = require('../render');

function register(ctx, router) {
	router.get('/control/hello', (req, res) => renderPage(ctx, req, res, 'hello'));

	router.post('/hello', requireAdmin, (req, res) => {
		ctx.io.emit('hello', {});
		res.redirect('/control/hello?success=true');
	});
}

module.exports = { name: 'hello', title: 'Hello', description: 'Says hello.', register };
```

- Add `public/views/hello.pug`. The navigation link appears automatically.
- `ctx` holds `config`, `settings`, `io`, `screen`, `board`, `fetch`, `events`, `actions` and `enabled(name)`.
- Push functions that stop your timers to `ctx.onClose`, and check `ctx.enabled('hello')` in them.
- For screen code, add `client: true` and `public/js/plugins/hello.js`, and add the name to the list in `loadPlugins` in `public/js/screen.js`.
- Protect admin routes with `requireAdmin`, and public forms with `rateLimit()`.
- For settings and a status page without your own view, use `integration()`. See `server/plugins/twitch.js`.

Optional properties:

| Property | Purpose |
| --- | --- |
| `defaultEnabled` | `false` to start switched off |
| `requires` | Plugins that must also be on |
| `adminOnly` | Hides the navigation link from visitors |
| `views` | Board views it provides, as `{ id: label }`. Draw them in `public/js/board.js`. |
| `snapshot(data, current)` | What screens receive from this plugin. Never include private data. |
| `onToggle(ctx, enabled)` | Runs when it's turned on or off |

Plugins hear about `announcement`, `countdown`, `winner` and `champion` through `ctx.events`.

## Add a board view

1. Add its name to `views` in `server/board.js`, and its data to `snapshot()`.
2. Add a renderer to `views` in `public/js/board.js`. Insert text with `.text()`, not as HTML.
3. Add an **Add to slide rotation** button with the `toRotation` mixin.

## Add a theme

1. Add it to `server/themes.js`.
2. Add a `[data-theme="name"]` block of variables to `public/css/themes.css`.

## Publish this wiki

The pages live in `docs/wiki/`. Edit them there, then run `scripts/publish-wiki.sh`. Changes made directly in the wiki are replaced.
