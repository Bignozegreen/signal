# YMusic Situation Playlists: Brainstorm and Research

Goal: describe a situation ("gym, high energy, 45 mins"), have AI pick songs, and get
them into YMusic with as little effort as possible.

Status: **research and brainstorm only. Nothing has been built yet.** Anything still
to be decided or confirmed is marked ❓.

---

## Part 1: What I found

### 1.1 YMusic

- **YMusic is now open source** (YMusicV4, GPL-3.0) and still actively updated.
  - The latest version is 4.0.27 and issues were being filed in Nov 2026.
  - It runs on Android, Android Auto, Android TV, Windows, macOS and Linux.
- **Only install it from ymusic.io or the GitHub Releases page.** The project warns
  that fake copies can steal your Google login.
  - A different app called "YMusic" on Google Play (`com.rajatfreemusic.app`) is not
    the same app. ❓ Check which one you have.
- **It signs into your YouTube account**, and your YouTube library (history, Watch
  later, Liked, playlists, subscriptions) shows inside the app. So a playlist created
  on your YouTube account should appear in YMusic.
  - Known issue: Android Auto shows only some of your saved playlists (GitHub issues
    #367 and #389). The phone app has "View all".
  - Older user report: an account with a "brand" channel synced the wrong library.
    The playlist must go on the **same channel** YMusic is signed into.
- **It opens YouTube links directly.** The Android app is registered for
  `youtube.com`, `*.youtube.com` and `youtu.be` links, and also has its own
  `ymusic://` link scheme.
  - If you set YMusic as the default app for YouTube links, tapping a playlist link
    from our tool opens it straight in YMusic.
- It has **its own local playlists**, which can be backed up and restored, and it can
  **import playlists from other music apps** (Android, added in v4.0.9). ❓ I couldn't
  tell which file formats it imports, so check in the app.
- It supports voice commands with Gemini or Google Assistant ("play Eminem on
  YMusic").

#### Checked in YMusic's source code (Dec 2026)

**YouTube sign-in is optional.**
- The app has a "Sign in with YouTube" screen. Signing in enables your home feed,
  subscriptions, "Create or subscribe to playlists" and history.
- Settings → Link devices only works when the phone is already signed in.
- When you're signed in you can "Save queue as YouTube playlist" and use your
  YouTube playlists, with Public, Unlisted or Private settings.
- The user creates playlists inside YMusic and isn't signed in, so these are
  **local playlists**.

**Local playlists only hold songs that are on the phone.**
- Each playlist item is stored as a "code": the YouTube video ID for a downloaded
  video, or the file's size and length for local music.
- Items are shown only if the matching file is in YMusic's Library. In the code,
  `playlistItemDetails` drops any codes it can't find.
- So a local playlist **can't contain songs that haven't been downloaded**.

**Backup and restore format** (Playlists → Back up / Restore):
- A JSON file named `YMusic-playlists-<date>.json`, laid out like this:
  ```json
  { "format": "ymusic.playlists", "version": 1, "exportedAt": 0, "app": "4.0.27",
    "playlists": [ { "name": "Gym", "createdAt": 0,
      "items": [ { "code": "<youtubeVideoId>", "addedAt": 0, "title": "...", "artist": "..." } ] } ] }
  ```
- Restoring offers "Merge" (adds songs to playlists with the same name) or "Replace".
- **Our tool could generate this file**, but only songs already downloaded in
  YMusic would show up.
  - Useful for: "make a Gym playlist out of the songs I've already downloaded".

**Opening links:** tapping a youtube.com or youtu.be link (a video or a playlist)
opens it in YMusic, with no sign-in needed.

**Which links YMusic understands** (`engine-js/src/logic/yt/links.ts`, `resolveLink`):

| Link | What YMusic does |
|---|---|
| `youtube.com/watch?v=ID&list=LIST` | Plays the video, then continues with the link's playlist ✅ |
| `youtube.com/playlist?list=LIST` | Opens the playlist page ✅ |
| `youtube.com/results?search_query=…` | Opens a search ✅ |
| `youtube.com/watch_videos?video_ids=a,b,c` | ❌ **Not recognised.** The path is `watch_videos`, so `resolveLink` returns "none" |

What this means for option B (the no-login link):
- The raw `watch_videos` link **won't open in YMusic as it is**.
- YouTube redirects that link to `watch?v=<first>&list=TL…` (a temporary list), which
  YMusic *does* understand. The tool would have to follow the redirect on the server
  and give you the final link.
- ❓ Not yet tested on a real phone: youtube.com is blocked from this research
  environment.

Most reliable option:
- The tool creates an **unlisted** playlist on your YouTube account using the
  official API. That needs the one-time Google setup, but **not** a YMusic sign-in.
- You tap the `youtube.com/playlist?list=PL…` link and YMusic opens it as a
  playlist. The code confirms this works.

### 1.2 Getting songs onto YouTube: three options

| | A. Official YouTube API | B. No-login link | C. Unofficial YouTube Music search |
|---|---|---|---|
| How | Create a real playlist on your account | Build a `youtube.com/watch_videos?video_ids=id1,id2,…` link that opens as a temporary playlist | Search YT Music with an unofficial library (`ytmusic-api` on npm) to find songs |
| Shows in YMusic library | ✅ Automatically | ❌ Only plays when opened. You'd save it yourself | Used for searching only, combined with A or B |
| Needs Google sign-in | Yes, once per session | No | No |
| Cost / limits | Free. 10,000 units a day, plus a separate limit of about 100 searches a day | Free, no quota | Free, no quota |
| Risk | Stable, officially supported | Old trick, and YouTube could drop it. ❓ Test it | Could break whenever YouTube changes its site, and isn't covered by YouTube's terms |

**YouTube API costs** (from Google's quota table):

| Call | Cost |
|---|---|
| `search.list` (find one song) | 100 units, and each extra results page costs the same again |
| `playlists.insert` (create the playlist) | 50 units |
| `playlistItems.insert` (add one song) | 50 units |

- Every call costs at least 1 unit, including failed ones. The quota resets at
  midnight Pacific Time.
- A 20-song playlist using the API for everything costs about **3,050 units**, so
  roughly **3 a day**.
- Using option C to find songs and the API only to create the playlist costs
  **1,050 units**, so roughly **9 a day**.

**Signing in from a web page**

- Use Google Identity Services: `initTokenClient` with the scope
  `https://www.googleapis.com/auth/youtube`, started by a button tap.
- Access tokens last about an hour and there's no refresh token. You tap
  "Connect YouTube" each session.
  - Because there's no refresh token, the 7-day expiry for apps in Testing mode
    doesn't affect us.
- The app stays unverified and in Testing mode, with you added as a test user. Google
  shows an "unverified app" screen; choose Advanced → Continue.
- The authorized JavaScript origin must match the site address exactly.

### 1.3 Picking the songs

- **Groq**, which Signal already uses:
  - ⚠️ **Signal's current model `llama-3.1-8b-instant` was shut down on 16 Aug 2026**
    according to Groq's deprecations page. Groq recommends `openai/gpt-oss-20b`
    instead. `api/analyse.js` and `api/daily-briefing.js` probably fail now.
    **This affects your live Signal site**, separately from this project.
  - Free tier (secondary sources, ❓ check in the Groq console): about 30 requests a
    minute and 1,000 a day for the gpt-oss models. That's far more than we'd need.
- **Gemini**:
  - Has a structured-output mode (`responseMimeType: application/json` plus a schema)
    that guarantees valid JSON.
  - Would need a key added to Vercel.
- **Last.fm API**:
  - Free key.
  - `tag.getTopTracks` gives top tracks for a tag like "chill" or "workout".
  - `track.getSimilar` gives songs similar to a seed song, based on real listening
    data.
  - `tag.getSimilar` widens a mood into related tags.
  - Useful for checking the AI's picks or adding variety, since AI models can invent
    songs that don't exist.
- **Spotify API: no.** Spotify removed Recommendations, Audio Features and Related
  Artists for new apps in Nov 2024, so there are no BPM or "energy" values.

---

## Part 2: Brainstorm

### 2.1 Ways to build it

1. **Web page on your Signal Vercel site** (`/playlist.html` plus a small API route).
   - Fastest to build and reuses your Groq key.
   - Downside: it mixes a personal music tool into a finance product.
2. **Separate small Vercel site**, e.g. `my-playlists.vercel.app`.
   - Clean separation and the same technology.
   - Needs its own Groq key (free).
3. **Phone-only home-screen web app.**
   - Same as 1 or 2, but installable as an icon that opens full screen.
4. **Scheduled playlists.**
   - A Vercel cron job (Signal already has one) rebuilds a playlist such as
     "Monday Motivation" every week.
   - Needs a stored refresh token. That's a bigger setup and runs into the 7-day
     expiry while the app is in Testing mode.

### 2.2 Ideas for situations and features

**Presets:** 🏋️ Gym, 🏃 Run (by pace), 🎯 Deep focus, 🍳 Cooking, 🚗 Road trip,
🧹 Cleaning, 😴 Wind-down/sleep, 🎉 Pre-drinks/party, ☔ Rainy day, 🌅 Sunday
morning, 💔 Sad hours, 🧘 Yoga.

**Controls:**
- Length (30, 60 or 90 minutes)
- Energy slider (chill to hype)
- Decade or era
- "Include artists like…" and "No artists like…"
- Clean lyrics only
- Instrumental only, for focus

**Smart extras:**
- **Energy arc**: warm-up → peak → cool-down for a gym session, or build-up for a
  party.
- **Context-aware suggestions**: time of day, plus weather from the free Open-Meteo
  API without a key ("It's raining, try Rainy day?").
- **Your taste**: the YouTube API can read your Liked videos (1 unit per page of 50)
  as seeds, so playlists sound like you.
- **"Refresh" button** that rebuilds an existing playlist with new songs instead of
  creating a new one.
- **"Not found" report** listing songs it couldn't match, with a retry.
- **Song memory**: a cache of song → videoId so repeat songs cost nothing, plus
  "don't repeat songs from my last 3 playlists".
- **Preview list before creating**: swap or remove songs, then press Create.
- **Naming**: e.g. "🏋️ Gym – Thu 4 Dec" so it's easy to find in YMusic.
- **Prefer official audio**: avoid music videos with long intros, which the YMusic
  queue handles better.

### 2.3 My recommendation (for you to check)

- **Option A** (official API) **with C** (no-quota search) for finding songs, falling
  back to the API's own search if C breaks. You'd get about 9 playlists a day.
- Add option **B** as a "quick play" link that needs no login.
- Song picking: Groq `openai/gpt-oss-20b` with strict JSON, optionally checked
  against Last.fm.
- Build it as a **separate small site** rather than inside Signal.
- **First version**: presets, length, energy, preview list, create, and the
  not-found report.
- **Later**: taste seeds from your Liked videos, a weather hint, Refresh, and
  scheduled playlists.

---

## Part 3: Questions for you ❓

1. Which YMusic do you have: the ymusic.io/GitHub version or the Play Store one?
2. In YMusic, can you see your **own YouTube playlists**, not just history and Liked?
3. Does your Google account have more than one YouTube channel (a brand account)?
4. Should it go in Signal or a separate site?
5. Which situations matter most to you?
6. Should playlists be private, unlisted or public?
7. Should I fix Signal's broken Groq model separately?

## One-time setup (for option A)

1. Make sure the YouTube account has a channel, the same one YMusic is signed into.
2. Google Cloud Console:
   - Create a new project.
   - Enable **YouTube Data API v3**.
3. OAuth consent screen:
   - User type External, status Testing.
   - Add your Gmail as a test user.
   - Add the scope `.../auth/youtube`.
4. Credentials:
   - Create an OAuth client ID of type Web application.
   - Authorized JavaScript origin: the site's URL.

## Sources

- YMusic (open source): https://github.com/ymusic-io/YMusicV4 (README, CHANGELOG, AndroidManifest)
- YMusic Android Auto playlist issues: https://github.com/ymusic-io/YMusicV4/issues/367, https://github.com/ymusic-io/YMusicV4/issues/389
- Play Store app with the same name: https://play.google.com/store/apps/details?id=com.rajatfreemusic.app
- YMusic brand-account report (old): https://forum.xda-developers.com/t/app-4-1-ymusic-listen-youtube-music-in-background.3399722/page-57
- YouTube quota costs: https://developers.google.com/youtube/v3/determine_quota_cost
- playlistItems.insert: https://developers.google.com/youtube/v3/docs/playlistItems/insert
- OAuth for JS apps: https://developers.google.com/youtube/v3/guides/auth/client-side-web-apps
- GIS token model: https://developers.google.com/identity/oauth2/web/guides/use-token-model
- Testing-mode token expiry: https://discuss.google.dev/t/oauth2-refresh-token-expiration-and-youtube-api-v3/160874
- watch_videos trick: https://www.flyn.to/youtube-playlist-link-generator, https://www.thewindowsclub.com/how-to-make-a-playlist-on-youtube-with-any-video-and-without-logging-in
- Unofficial YT Music libraries: https://npmjs.com/package/ytmusic-api, https://github.com/sigma67/ytmusicapi
- Last.fm API: https://www.last.fm/api/show/track.getSimilar, https://www.last.fm/api/show/tag.getSimilar
- Spotify API restrictions: https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api
- Groq model shutdown: https://console.groq.com/docs/deprecations
- Groq free tier (secondary): https://tokenmix.ai/blog/groq-free-tier-limits-2026
- Gemini structured output: https://ai.google.dev/gemini-api/docs/structured-output
