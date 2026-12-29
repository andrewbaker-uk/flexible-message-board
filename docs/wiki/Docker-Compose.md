# Docker Compose

Run the board from the published image with Docker Compose. You don't need a copy of the code.

## Before you start

- [Docker](https://docs.docker.com/get-docker/) with Compose version 2. Check with `docker compose version`.
- A computer with a 64-bit Intel, AMD or Arm processor, such as a Raspberry Pi with a 64-bit system.
- An internet connection to download the image. After that, the board runs without one, apart from features that use outside services.

## Set up

1. Create an empty folder, such as `message-board`.
2. In it, create a file named `compose.yaml`:

   ```yaml
   services:
     fmb:
       image: ghcr.io/andrewbaker-uk/flexible-message-board:latest
       ports:
         - "${FMB_PORT:-1337}:1337"
       environment:
         ADMIN_PASSWORD: ${ADMIN_PASSWORD:?Set ADMIN_PASSWORD in the .env file}
         STEAM_API_KEY: ${STEAM_API_KEY:-}
       volumes:
         - fmb-data:/data
       restart: unless-stopped

   volumes:
     fmb-data:
   ```

3. In the same folder, create a file named `.env`:

   ```bash
   ADMIN_PASSWORD='choose-a-password'
   # Optional
   FMB_PORT=1337
   STEAM_API_KEY=
   ```

   Keep the single quotes around the password, so characters such as `$` are read as they are. Don't share this file.

4. Start the board:

   ```bash
   docker compose up -d
   ```

5. Check that it's running. After about 30 seconds, the status shows **healthy**.

   ```bash
   docker compose ps
   ```

6. Open `http://localhost:1337/control` and sign in. The screen is at `http://localhost:1337/`.

Other devices need the server's network address instead of `localhost`. See [Getting started](Getting-started.md).

## Settings

| Variable | Purpose |
| --- | --- |
| `ADMIN_PASSWORD` | Admin password. Used only on the first start. Change it later on the **Home** page. |
| `FMB_PORT` | The port you open in the browser. |
| `STEAM_API_KEY` | Steam Web API key, instead of saving it on the **Steam** page. |

To use other variables from [Configuration](Configuration.md), add them under `environment`. After you change either file, run `docker compose up -d` again.

## Everyday commands

Run these in the folder that holds `compose.yaml`.

| To | Run |
| --- | --- |
| Start | `docker compose up -d` |
| Stop | `docker compose down` |
| Restart | `docker compose restart` |
| Read the logs | `docker compose logs -f` |
| Check the status | `docker compose ps` |

> **Warning:** `docker compose down -v` also deletes your slides, settings and uploads.

## Update

Back up first, then run:

```bash
docker compose pull
docker compose up -d
```

`latest` changes whenever a new image is published. So that nothing changes during an event, replace `latest` with a tag that stays the same: a version number, or `sha-` followed by a commit's short ID. The tags are listed on the repository's **Packages** page on GitHub.

## Back up and restore

To copy your content to a folder named `fmb-backup`:

```bash
docker compose cp fmb:/data ./fmb-backup
```

To put it back:

```bash
docker compose stop
docker compose cp ./fmb-backup/. fmb:/data
docker compose run --rm --user root fmb chown -R node:node /data
docker compose start
```

A backup holds your password hash, any tokens you've saved and attendees' photos, so keep it private.

## Keep content in a folder

To see the files on your computer, replace `fmb-data:/data` with `./data:/data`, and remove the `volumes` section at the end. On Linux, create the folder first and give it to the user the board runs as:

```bash
mkdir data
sudo chown 1000:1000 data
```

## Add HTTPS

You need HTTPS to play Twitch on a screen other than the server itself. This example uses [Caddy](https://caddyserver.com/), which creates its own certificate.

1. Replace `compose.yaml` with:

   ```yaml
   services:
     fmb:
       image: ghcr.io/andrewbaker-uk/flexible-message-board:latest
       environment:
         ADMIN_PASSWORD: ${ADMIN_PASSWORD:?Set ADMIN_PASSWORD in the .env file}
         STEAM_API_KEY: ${STEAM_API_KEY:-}
         TRUST_PROXY: 1
       volumes:
         - fmb-data:/data
       restart: unless-stopped

     caddy:
       image: caddy:2
       command: caddy reverse-proxy --from https://${FMB_HOST:?Set FMB_HOST in the .env file} --to fmb:1337 --internal-certs
       ports:
         - "443:443"
       volumes:
         - caddy-data:/data
       restart: unless-stopped

   volumes:
     fmb-data:
     caddy-data:
   ```

2. Add the server's name or network address to `.env`, such as `FMB_HOST=board.lan`. Devices must be able to reach the server by it.
3. Run `docker compose up -d`, then open `https://` followed by that name.

Browsers warn about the certificate until you install Caddy's root certificate on each device. To copy it from the server:

```bash
docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt ./caddy-root.crt
```

Don't expose the board to the internet without reading [Security](Security.md).

## Build the image yourself

In a copy of the code, the included `compose.yaml` can build the image from your files:

```bash
docker compose up -d --build
```

## If something goes wrong

| Problem | Try |
| --- | --- |
| `Set ADMIN_PASSWORD in the .env file` | Create `.env` beside `compose.yaml`. |
| `port is already allocated` | Set `FMB_PORT` to another number. |
| A new password in `.env` has no effect | It's used only on the first start. See [Backup and upgrading](Backup-and-upgrading.md) to reset it. |
| The status stays **unhealthy** or the board keeps restarting | Read `docker compose logs`. With a `./data` folder, check its owner. |

More help is in [Troubleshooting](Troubleshooting.md).
