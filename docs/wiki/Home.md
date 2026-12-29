# Flexible message board

A message board for a projector or TV at a LAN party. Organisers run it from a web browser, and attendees join in from their phones.

![A screen showing a leaderboard, countdown, shoutout and QR code](images/screen.jpg)

## Guides

| If you're... | Read |
| --- | --- |
| Setting it up | [Getting started](Getting-started.md) |
| Running an event | [Organiser guide](Organiser-guide.md) |
| Attending an event | [Attendee guide](Attendee-guide.md) |
| Configuring the server | [Configuration](Configuration.md) |
| Backing up or upgrading | [Backup and upgrading](Backup-and-upgrading.md) |
| Stuck | [Troubleshooting](Troubleshooting.md) |
| Deciding how to expose it | [Security](Security.md) |
| Changing the code | [Developer guide](Developer-guide.md) |

## How it works

- The **screen** is a web page at `/`. Open it on the computer that's connected to the projector.
- The **control panel** is at `/control`. Organisers sign in there with the admin password.
- The **join page** is at `/join`. It gives attendees the public features.

Changes appear on every connected screen straight away.
