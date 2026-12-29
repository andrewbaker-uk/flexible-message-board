# Flexible message board

A message board for a projector or TV at a LAN party. Organisers run it from a web browser, and attendees join in from their phones.

![A screen showing a leaderboard, countdown, shoutout and QR code](docs/wiki/images/screen.jpg)

## Features

- **Slides** with a visual editor, templates, pictures and scheduling
- **Event tools:** announcements, countdowns, timetable and QR code
- **Games:** tournament bracket, leaderboard, server status and a board for finding players
- **Crowd:** shoutouts, video requests, polls, photo wall and prize draw
- **Steam group:** who's online and what they're playing
- **Integrations:** Discord, start.gg, Challonge, Twitch, calendar feeds and home automation
- **Plugins:** turn each feature on or off
- **Multiple screens**, each able to show its own content
- **Five themes**, with your own colour and background

## Quick start

```bash
ADMIN_PASSWORD='choose-a-password' docker compose up -d --build
```

To use the published image instead of building, run `docker compose pull`, then leave out `--build`.

Open `http://localhost:1337/` for the screen and `http://localhost:1337/control` to run it.

Without Docker, install Node.js 22 or later, then run `npm ci` and `npm start`.

## Documentation

- [Getting started](docs/wiki/Getting-started.md)
- [Docker Compose](docs/wiki/Docker-Compose.md)
- [Organiser guide](docs/wiki/Organiser-guide.md)
- [Attendee guide](docs/wiki/Attendee-guide.md)
- [Plugins](docs/wiki/Plugins.md)
- [Configuration](docs/wiki/Configuration.md)
- [Backup and upgrading](docs/wiki/Backup-and-upgrading.md)
- [Troubleshooting](docs/wiki/Troubleshooting.md)
- [Security](docs/wiki/Security.md)
- [Developer guide](docs/wiki/Developer-guide.md)

To publish these pages to the GitHub wiki, run `scripts/publish-wiki.sh`.

> **Important:** the board is for a trusted local network. Read [Security](docs/wiki/Security.md) before you expose it further.

## Licence and credits

- The project is under the [MIT licence](LICENSE.md), as is the slide editor, [Jodit](https://xdsoft.net/jodit/).
- Alarm sound: [204424 jaraxe alarm 3](https://freesound.org/people/JarAxe/sounds/204424/).
- The bundled background pictures show games that belong to their publishers.
- Originally by WestLAN, as a replacement for Flexible Message Board.
