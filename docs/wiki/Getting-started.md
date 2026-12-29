# Getting started

## What you need

- A computer to run the server, on the same network as everyone else.
- A projector or TV with a browser. This can be the same computer.
- Either Docker with Docker Compose, or Node.js 22 or later.
- An internet connection only if you want YouTube videos, or to download and build the app.

## Run with Docker

1. Get the code:

   ```bash
   git clone https://github.com/andrewbaker-uk/flexible-message-board.git
   cd flexible-message-board
   ```

2. Start the server with your own password:

   ```bash
   ADMIN_PASSWORD='choose-a-password' docker compose up -d --build
   ```

   In Windows PowerShell:

   ```powershell
   $env:ADMIN_PASSWORD='choose-a-password'; docker compose up -d --build
   ```

3. Open `http://localhost:1337/control` and sign in.

The server restarts with the computer, unless you stop it. Your content is kept in a Docker volume.

| To | Run |
| --- | --- |
| Stop the server | `docker compose down` |
| Read the logs | `docker compose logs -f` |
| Use another port | `FMB_PORT=8080 docker compose up -d` |

## Use the published image

GitHub builds an image for 64-bit Intel, AMD and Arm computers, such as a Raspberry Pi. To use it without building anything, run:

```bash
docker compose pull
ADMIN_PASSWORD='choose-a-password' docker compose up -d
```

Without a copy of the code:

```bash
docker run -d --name fmb -p 1337:1337 -e ADMIN_PASSWORD='choose-a-password' -v fmb-data:/data --restart unless-stopped ghcr.io/andrewbaker-uk/flexible-message-board:latest
```

If the download is refused, the package is private. Its owner can make it public in the package's settings on GitHub.

For a setup without a copy of the code, with HTTPS and backups, see [Docker Compose](Docker-Compose.md).

## Run without Docker

```bash
npm ci
ADMIN_PASSWORD='choose-a-password' npm start
```

Content is saved in `server/configuration/`. See [Configuration](Configuration.md) to change that.

> **Note:** `ADMIN_PASSWORD` applies only on the first run, before a password is stored. If you leave it out, the password is `123`. Change it before anyone else connects.

## Find your server's address

Other devices can't use `localhost`. Find the server computer's network address:

- **Windows:** run `ipconfig` and look for **IPv4 Address**.
- **macOS:** open **System Settings**, then **Network**.
- **Linux:** run `ip -4 address`.

Your addresses then look like `http://192.168.1.10:1337/`. Allow the port through the computer's firewall.

## Set up the screen

1. On the projector computer, open `http://<server-address>:1337/`.
2. Make the browser full screen. In most browsers, press F11.
3. Click once anywhere on the page. Browsers block sound until you do.
4. Turn off screen savers and sleep.

## Before your first event

- [ ] Change the admin password, if you didn't set one.
- [ ] Choose a theme.
- [ ] Set up the QR code. Browse to the control panel using the network address first.
- [ ] On the **Plugins** page, turn on what you need and turn off what you don't.
- [ ] Add a few slides.
- [ ] Test sound and a video on the real projector.
- [ ] Join from a phone.

Next: [Organiser guide](Organiser-guide.md)
