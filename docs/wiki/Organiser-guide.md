# Organiser guide

Sign in at `/control` with the admin password. You stay signed in until you sign out, close the browser or restart the server.

![The control panel](images/control-home.jpg)

The **Force Refresh** button at the bottom of each page reloads every screen.

## Home

| Card | What it does |
| --- | --- |
| Environment | Sets the port. Restart the server afterwards. With Docker, use `FMB_PORT` instead. |
| Theme | Sets the look of all screens and the control panel. |
| Display | Sets the projector's resolution, which shapes the slide preview. It doesn't resize the screen. |
| Notification Sound | Chooses the sound for shoutouts, announcements and draws. Refresh screens afterwards. |
| Password Change | Changes the admin password. |

### Themes

![Neon, Synthwave, Terminal and Arcade themes](images/themes.jpg)

Choose **Classic**, **Neon**, **Synthwave**, **Terminal** or **Arcade**. You can also:

- Use your own accent colour. Classic ignores it.
- Use a background picture, either bundled or uploaded on the **Slides** page.

Text that you've coloured yourself keeps that colour, so check old slides after you change to a dark theme.

## Slides

The screen shows slides in turn. This is called the *rotation*.

### Add a slide

![The slide editor](images/slide-editor.jpg)

1. Write your slide under **Add New Slide**.
2. Set **Expire Time** in seconds. The slide is deleted this long after you add it. Use `0` to keep it.
3. Set **Display Time** in seconds.
4. Select **Update Preview** to check it.
5. Select **Add Slide**.

> **Note:** Only slides with an expire time of `0` survive a server restart.

### Make a slide from a template

Under **Slide Template**, choose a picture and type the text for the two boxes. The slide uses the default expire and display times.

### Use pictures

Under **Images**, upload a JPG, PNG, GIF or WebP file of up to 8 MB. Leave **Add it as a slide** selected to show it straight away. To put it inside a slide, insert an image in the editor and enter the address shown under the picture.

### Manage slides

Under **Existing Slides**:

- **Reorder:** drag a row.
- **Change:** select **Copy & Edit**, make your changes and add the slide. Then delete the original.
- **Remove:** select **Delete**.

Under **Settings**, set the default expire and display times.

## Event

### Urgent announcement

Takes over every screen and plays the notification sound. It stays until you select **Clear announcement**.

### Countdown timers

Enter a label, such as `CS2 final`, and a number of minutes. The countdown shows at the top of every screen and disappears a minute after it reaches zero.

### Scheduled slides

Choose a date and time in your own time zone, and write the slide. At that time it joins the rotation, next in line. Select **Show immediately** to interrupt the current slide.

### Timetable

Add each activity with a start and end time.

- **Show "now and next" bar** puts the current and next activities at the top of every screen.
- **Add to slide rotation** shows the full list of what's left.

### QR code

The address is filled in from the one you're using, so browse to the control panel by network address, not `localhost`. Select **Show the code on screens**, then **Save**.

## Games

### Looking for players

Anyone can post their name, a game and a note. Posts last one hour, and the board holds 30. You can delete any post.

### Tournament bracket

1. Enter a title, and 2 to 32 teams or players, one on each line.
2. Select **Create bracket**. If the number isn't a power of two, teams at the top of your list get a bye.
3. Select a team to record it as the winner of its match.

To correct a result, select the other team. Later results that depended on it are cleared. There's one bracket at a time.

### Game servers

Add each server's name, address and port, and choose a type:

- **Source engine:** shows the map and player count, for games such as Counter-Strike 2, Team Fortress 2 and Left 4 Dead 2.
- **Other:** checks only that the TCP port is open. Use this for Minecraft and web services.

The server checks them every 30 seconds.

### Leaderboard

Enter a name and the points to add. Use a negative number to take points away.

## Steam

Show your Steam group on screen: how many members are online, and what they're playing.

1. Open **Steam**.
2. Enter your group's address, such as `https://steamcommunity.com/groups/your-group`.
3. To show who's playing what, [get a Web API key](https://steamcommunity.com/dev/apikey) and enter it.
4. Select **Save**.
5. Select **Add to slide rotation**, or give a screen the `steam` view on the **Screens** page.

The information updates every two minutes.

- Without a key, the screen shows only the number of members, online and in a game.
- Members appear in the game list only if their profile and game details are public.
- Only the first 500 members are checked, and the screen shows the seven most popular games.
- The group must be public, and the server needs an internet connection.
- Player names and the games they play appear on your screens, so tell your group.

## Crowd

### Poll

Enter a question and 2 to 8 options. Each network address gets one vote. Opening a new poll replaces the old one.

### Photo wall

Attendees upload photos, and you approve or delete each one. Up to 50 can wait for approval, and 200 can be stored. The screen shows the latest 12 approved photos.

### Prize draw

Attendees enter their name. Select **Draw a winner** to run the animation on every screen. Leave **Remove the winner from later draws** selected to give others a chance. Select **Take off screen** when you're done.

## Shoutouts

Shoutouts are short messages in a ticker beside or below your slides. **They're off until you turn them on.**

1. Open **Plugins** and enable **Shoutout**.
2. Open **Shoutout**.
3. Choose a layout: ticker on the right (the default), or along the bottom.
4. Optional: select **Approve messages before they show**.
5. Select **Save**.

Leave **Replace HTML Characters** selected. If you clear it, anyone can put their own code on your screens.

## YouTube

Attendees suggest a video by its ID, the 11 characters after `v=` in its address.

- **Moderation Enabled** is on by default. Choose when each approved video plays, then select **Send to Screen**.
- With moderation off, videos use the **Default Priority**.

| Priority | The video plays |
| --- | --- |
| Start Immediately | Straight away |
| Start Next Slide | After the current slide |
| End of Rotation | After everything else |

Use **Play/Pause** and **Skip** during playback. Attendees can vote to move waiting videos up. A video leaves the rotation after it plays.

## Screens and board views

### Show live information in the rotation

The timetable, bracket, servers, leaderboard, player board, poll, photo wall and Steam group each have an **Add to slide rotation** button. They update as the information changes.

### Give a screen its own content

1. Open that screen at `/?screen=kitchen`, using any short name.
2. Open **Screens**.
3. Enter the name, choose a view and select **Apply**.

That screen now shows only that view. Announcements, countdowns, draws and the QR code still appear on it. Choose **Normal slide rotation** to undo it.

The **Screens** page also lists connected screens and refreshes them one at a time.
