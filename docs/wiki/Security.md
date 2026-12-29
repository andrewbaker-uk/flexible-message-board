# Security

The board is designed for a **trusted local network**. Don't expose it to the internet as it is.

## What's protected

- Admin actions require a sign-in. Passwords are stored as scrypt hashes.
- Sign-in cookies can't be read by scripts or sent from other sites.
- Public forms and sign-ins are rate limited.
- Uploads are checked by their content and limited to 8 MB.
- Screens don't receive IP addresses or unapproved content.

## Limits

- **No HTTPS.** Anyone who can watch network traffic can see the admin password. Use a reverse proxy on a network you don't trust.
- **Default password.** It's `123` unless you set one.
- **Screens aren't authenticated.** Anyone can open one, and any connected client can report that the current video has finished.
- **Unapproved photos** can be opened by anyone who knows the file's random name.
- **Limits are per network address,** so they're easy to get around by changing address.
- **Slides are raw HTML.** Anyone with the admin password can run code on every screen.
- **Shoutouts** are raw HTML too if you clear **Replace HTML Characters**.

## Keep the editor updated

The slide editor, Jodit, has had several security fixes. Run `npm audit` from time to time, and update when it reports a problem.

## Steam key

A key saved on the **Steam** page is stored in `settings.json` as plain text, so it's in your backups too. It's never sent to screens or shown again in the browser. To keep it out of the file, set `STEAM_API_KEY` instead.

## Integration tokens

Tokens, webhook addresses and private calendar addresses are stored in `settings.json` as plain text, so your backups hold them too. They're never sent to screens or shown again in the browser. Give each only the access it needs, and revoke it if a copy gets out.

Anyone you list for Discord commands can put text on your screens without signing in to the board.

## Privacy

The server stores names, photos and network addresses that attendees submit. Delete them after your event, or delete the whole volume with `docker compose down -v`. That also deletes your slides and settings.
