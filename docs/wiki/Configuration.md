# Configuration

Most settings are on the control panel. This page covers the server.

## Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | Listening port. Overrides the port in settings. | Settings value, or `1337`. The Docker image sets `1337`. |
| `CONFIG_DIR` | Folder for settings and content. | See below. The Docker image sets `/data`. |
| `ADMIN_PASSWORD` | Password on the first run only. | `123` |
| `SESSION_SECRET` | Signs sign-in cookies. | Random at each start |
| `STEAM_API_KEY` | Steam Web API key. Overrides the key saved on the **Steam** page. | None |
| `TRUST_PROXY` | Set to `1` behind one reverse proxy. | Off |

`compose.yaml` passes only `ADMIN_PASSWORD` to the container. Add any others under `environment`. It also reads `FMB_PORT` for the host port.

## Where files are kept

Without `CONFIG_DIR`, the first of these folders that exists is used:

1. `/etc/fmb/`
2. `C:\ProgramData\fmb\`
3. `server/configuration/`

| File | Contents |
| --- | --- |
| `settings.json` | Settings, password hash and video queue |
| `messages.json` | Slides that don't expire |
| `data.json` | Timers, timetable, bracket, scores, polls, photos and so on |
| `uploads/` | Uploaded pictures and photos |

Files are created when needed. If a file is damaged, the server stops and names it, rather than overwrite it.

Stop the server before you edit a file by hand. Otherwise your change can be overwritten.

## Settings without a control

| Key in `settings.json` | Purpose | Default |
| --- | --- | --- |
| `expiryCheckInterval` | Seconds between checks for expired slides | `5` |

## Add sounds or backgrounds

Put sound files in `public/sounds/` and pictures in `public/img/backgrounds/`. Restart the server, or with Docker, rebuild:

```bash
docker compose up -d --build
```

You can also upload backgrounds on the **Slides** page without restarting.

## Reverse proxy

A proxy can add HTTPS or a friendly name. It must pass WebSocket connections and allow 8 MB uploads. For example, with nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:1337;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    client_max_body_size 10m;
}
```

Set `TRUST_PROXY=1`. Without it, everyone appears to have the proxy's address, so they share one vote and one rate limit.

This example is a starting point and hasn't been tested with this app.

## Health check

`GET /healthz` returns `{"status":"ok"}`.
