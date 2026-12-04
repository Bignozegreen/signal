# Plan: YMusic Situation Playlists (version 1)

Chosen approach: **way 1**. The tool picks songs, builds a YouTube link that plays
them as a playlist, and you tap it to play in YMusic. You don't need a Google setup
or a YMusic sign-in.

Status: **plan only, for you to check before anything is built.**

---

## What you'll see (on your phone)

1. **A page with big buttons:**
   - 🏋️ Gym, 🏃 Run, 🎯 Focus, 🍳 Cooking, 🚗 Road trip, 🧹 Cleaning
   - 😴 Wind-down, 🎉 Party, ☔ Rainy day, 🌅 Sunday morning
2. **Optional extras** under the buttons:
   - a box for your own situation ("late night drive, 90s R&B")
   - length: 30, 60 or 90 minutes
   - energy: Chill, Medium or Hype
3. **Tap Make playlist.** After about 5–15 seconds you see:
   - a big **▶ Open in YMusic** button
   - the song list (artist and title)
   - any songs it couldn't find
4. Tap the button and YMusic opens and plays the songs in order.

## How it works behind the scenes

```
Your phone ──► page ──► /api/make  (small server function on Vercel)
                         1. AI (Groq) picks songs for the situation → list of artist + title
                         2. Each song is looked up on YouTube Music → its video ID
                         3. YouTube turns the video IDs into a temporary playlist link
                            (watch?v=…&list=TL…), the kind YMusic understands
                         4. Sends back the link and the song list
```

**AI picks the songs**
- Groq with the model `openai/gpt-oss-20b`. It's free and replaces the model Groq
  shut down.
- Rules for the AI:
  - real, well-known songs only
  - no repeats
  - enough songs to fill the length
  - follow your energy level and any artists you mention

**Finding the songs on YouTube**
- Uses the unofficial YouTube Music search (`ytmusic-api`). It's free with no daily
  limit, and it prefers official audio over music videos.

**Making the link**
- The server opens `youtube.com/watch_videos?video_ids=…` and keeps the address
  YouTube redirects to, because the raw link doesn't open in YMusic.
- If YouTube ever stops doing that, it falls back to playing the first song with
  the others queued. ❓ To be checked on your phone.

**Remembering songs**
- Songs it has already looked up are saved, so a repeated song skips the search.
- It also avoids songs from your last few playlists.

## Where it lives

- **A separate small website**, e.g. `my-playlists.vercel.app`, kept apart from
  your Signal finance site.
- Code goes in a new `playlists/` folder in this repo and is set up as its own
  Vercel project. ❓ Or a brand new repo, if you prefer.
- Free on Vercel's hobby plan.
- **Optional:** "Add to Home screen" so it opens like an app.

## What you'll need to do (about 5 minutes)

1. In Vercel, create a new project from this repo with Root Directory set to
   `playlists`. I'll give you the exact clicks.
2. Add your Groq key as `GROQ_API_KEY`. It can be the same key Signal uses.
3. Open the site on your phone and try it.

## Risks, and what we'd do

| Risk | Fallback |
|---|---|
| YouTube changes the temporary-playlist trick | Switch to way 2: a hidden (unlisted) playlist on your account, which needs the 10-minute Google setup |
| The unofficial YouTube Music search breaks | Update the library, or switch to the official YouTube search (needs a free Google API key) |
| The AI suggests a song that doesn't exist | That song is skipped and listed as "not found" |
| YouTube's link-length limit | Up to about 50 songs per link, which covers 90+ minutes |

## Not in version 1 (ideas for later)

- Saving straight into your YMusic playlists, via the backup file (downloaded songs
  only)
- Learning your taste from songs you like
- Weather and time-of-day suggestions
- Energy arc (warm-up → peak → cool-down)
- Scheduled weekly playlists

## Separate fix (your choice)

Signal's AI model (`llama-3.1-8b-instant`) was shut down by Groq on 16 Aug 2026.
Changing it to `openai/gpt-oss-20b` in `api/analyse.js` and `api/daily-briefing.js`
should get your briefing and analysis working again.
