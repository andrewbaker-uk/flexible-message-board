# Troubleshooting

## Screen

| Problem | Try this |
| --- | --- |
| No sound | Click once on the screen page. Check that the sound isn't `nosound`, and check the computer's volume. |
| A video doesn't start | Check the internet connection and click once on the screen page. Some videos don't allow embedding. |
| Says **Disconnected** | Check that the server is running and the network is up. The page reconnects by itself. |
| Looks out of date | Select **Force Refresh** on the control panel. |
| Shows only one thing | The screen might have its own view. Check the **Screens** page. |
| Text is unreadable | A colour set in the slide might clash with the theme. Change the text or the theme. |

## Attendees

| Problem | Try this |
| --- | --- |
| The QR code leads nowhere | The address probably says `localhost`. Save it again with the network address. |
| Phones can't connect | Check they're on the same network, and that the firewall allows the port. Some Wi-Fi blocks devices from seeing each other. |
| Shoutouts don't appear | Enable **Shoutout** on the **Plugins** page. If approval is on, check the queue. |
| A page or menu item is missing | Check that its plugin is enabled on the **Plugins** page. |
| "Too many requests" | Each address can submit each form five times a minute. Wait a minute. |
| Someone can't vote | Their address has already voted. Devices behind one router or proxy share an address. |

## Organisers

| Problem | Try this |
| --- | --- |
| "Admin permission needed" | Sign in again. Restarting the server signs everyone out. |
| Forgotten password | See [Backup and upgrading](Backup-and-upgrading.md). |
| A slide vanished after a restart | Only slides with an expire time of `0` are kept. |
| A game server shows as offline | Check the type. **Source engine** works only for Source games. |
| Changing the port does nothing | With Docker, set `FMB_PORT` instead. |

## Server

| Problem | Try this |
| --- | --- |
| `EADDRINUSE` | Another program uses the port. Choose another. |
| `Could not read ...json` | That file is damaged. Fix it or restore a backup. |
| `EACCES` with Docker | Run the `chown` command in [Backup and upgrading](Backup-and-upgrading.md). |
| Warning about `MemoryStore` | Expected. It's fine for a single server at an event. |

To see what's happening, run `docker compose logs -f`.
