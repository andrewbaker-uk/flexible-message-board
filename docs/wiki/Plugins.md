# Plugins

Every feature apart from the slide rotation and themes is a plugin. Turn on only what you need.

## Turn plugins on and off

1. Sign in and open **Plugins**.
2. Select **Enable** or **Disable**.

The change applies straight away. A disabled plugin's pages, screen content and background tasks stop. Its settings and data are kept for when you turn it on again.

| Plugin | On at first? | Needs |
| --- | --- | --- |
| Crowd, Event, Games, Screens, Steam, YouTube | Yes | |
| Shoutout | Only if you had already turned it on | |
| Discord, Home automation, start.gg, Challonge, Twitch | No | |
| Calendar | No | Event |
| Steam extras | No | Steam |

**Waiting** means a plugin is on, but a plugin it needs is off.

The integrations below haven't been tried against the real services. Test each one before your event. All except Twitch and home automation on your own network need the server to have an internet connection.

## Discord

Posts announcements, prize draw winners and tournament winners to a channel. It can also take commands.

**To post messages**

1. In Discord, open the channel's settings, then **Integrations** > **Webhooks**, and create a webhook.
2. Copy its address into **Channel webhook address**, and select **Save**.
3. Select **Send test message**.

**To take commands**

1. In the [Discord Developer Portal](https://discord.com/developers/applications), create an application and add a bot.
2. Turn on the bot's **Message Content Intent**. Without it, the board can't read commands.
3. Invite the bot to your server, with permission to view the channel and read its history.
4. In Discord, turn on **Developer Mode**, then copy the channel ID and the user IDs of the people allowed to give commands.
5. Enter the bot token, channel ID and user IDs, and select **Save**.

| Command | What it does |
| --- | --- |
| `!announce Food is here` | Shows a full-screen announcement |
| `!clear` | Removes the announcement |
| `!shoutout Good game` | Adds a shoutout, without waiting for approval |

The board checks every five seconds, and ignores messages sent while the plugin was off or the server wasn't running.

## Home automation

Sends a `POST` request with JSON, such as `{"event": "announcement", "text": "Food is here"}`, to a webhook. In Home Assistant, create an automation with a webhook trigger and use its address. The events are `announcement`, `countdown` (a countdown reached zero), `winner` (prize draw) and `champion` (the built-in bracket).

## Calendar

Adds events from an iCal (`.ics`) address to the timetable, for the next 30 days. It checks every 10 minutes. Repeating events are skipped after their first date. In Google Calendar, use the **Secret address in iCal format**.

## start.gg

1. In your start.gg profile, open **Developer Settings** and create a token.
2. Enter the token and the event's address, then select **Save**.
3. Select **Add to slide rotation**.

The screen shows up to three rounds, starting at the first unfinished one, with up to six matches in each. It updates every minute.

## Challonge

Enter your API key and the tournament's address, select **Save**, then **Add to slide rotation**. It shows rounds in the same way as start.gg.

This uses version 1 of Challonge's API, which Challonge describes as deprecated, so it might stop working.

## Twitch

Enter a channel name and select **Save**. Then give one screen the **Twitch stream** view on the **Screens** page.

- Twitch plays only when the screen is opened at `http://localhost` or over HTTPS. A screen opened at an address such as `http://192.168.1.10:1337` stays blank. Run that screen's browser on the server itself, or set up HTTPS.
- The stream is muted.

## Steam extras

Uses the group and key from the **Steam** page.

- **Find common games** lists the games most members own. It checks the first 100 members, and only public game libraries.
- Group announcements are read every 15 minutes. This uses the group's news feed, which isn't a documented service.
