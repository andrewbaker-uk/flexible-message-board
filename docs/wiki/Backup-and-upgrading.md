# Backup and upgrading

## Back up

With Docker:

```bash
docker compose cp fmb:/data ./fmb-backup
```

Without Docker, copy your configuration folder. A backup contains your password hash and attendees' photos and addresses, so keep it private.

## Restore

```bash
docker compose stop
docker compose cp ./fmb-backup/. fmb:/data
docker compose run --rm --user root fmb chown -R node:node /data
docker compose start
```

## Update to a newer version

Back up first, then:

```bash
git pull
docker compose up -d --build
```

To use the published image instead, run `docker compose pull`, then `docker compose up -d`.

Without Docker: `git pull`, `npm ci`, then restart.

## Reset a forgotten password

With Docker:

```bash
docker compose stop
docker compose run --rm fmb node -e "const fs=require('fs'),f='/data/settings.json',s=JSON.parse(fs.readFileSync(f));delete s.adminPassword;fs.writeFileSync(f,JSON.stringify(s,null,4))"
ADMIN_PASSWORD='a-new-password' docker compose up -d --force-recreate
```

Without Docker, stop the server, delete the `adminPassword` line from `settings.json`, and start it with `ADMIN_PASSWORD` set.

## Move from version 2

1. Copy your old `settings.json` and `messages.json` somewhere safe.
2. Put them in the new configuration folder. With Docker, follow **Restore** with a folder that holds those two files.
3. Sign in with your old password. It's converted to the stronger format.

What's different:

- Node.js 22 or later is required.
- Admin actions now require you to sign in.
- The slide editor is Jodit instead of CKEditor. Open your important slides with **Copy & Edit** and check them.
- Expiring slides are now deleted on time.
