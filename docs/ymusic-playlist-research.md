# YMusic Situation Playlists: Research Notes

Goal: describe a situation ("gym, high energy, 45 mins"), have AI pick songs, and
create a playlist on the user's YouTube account so it shows up in YMusic.

## 1. How YMusic fits in

- YMusic is an unofficial Android YouTube player that is installed from an APK, not
  from the Play Store. It has no API or plugin system.
- When you sign in with a Google account, YMusic shows that account's YouTube
  playlists, history and subscriptions.
- **So the tool only has to create a normal YouTube playlist.** YMusic then picks
  it up on its own.
- A user on XDA reported that YMusic synced the wrong channel when an account had a
  "brand" channel. The tool must create playlists on the same channel YMusic is
  signed into. Check this if a playlist doesn't appear.

## 2. YouTube Data API v3: the calls we need

| Step | Endpoint | Quota cost |
|---|---|---|
| Find each song | `GET youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=1&q=<artist - title>` | **100 units** |
| Create playlist | `POST youtube/v3/playlists?part=snippet,status` | 50 units |
| Add each song | `POST youtube/v3/playlistItems?part=snippet` | 50 units |

- Default allowance is 10,000 units a day per Google Cloud project. It resets at
  midnight Pacific Time. Every request costs at least 1 unit, invalid ones included.
- Google's current docs also describe a separate allowance of 100 `search.list`
  calls a day.
- **Cost of a 20-song playlist:** 20×100 + 50 + 20×50 = **about 3,050 units**,
  which is roughly 3 playlists a day.
- How to stretch the quota:
  - Cache song → videoId lookups in localStorage so a repeated song costs nothing.
  - Default to 15–20 songs.
  - Show the units used so far today.
- The access token needs the scope `https://www.googleapis.com/auth/youtube`.

## 3. Signing in from a web page

Use the Google Identity Services token model (the implicit flow, browser only, no
backend secret):

```html
<script src="https://accounts.google.com/gsi/client" async></script>
```
```js
const client = google.accounts.oauth2.initTokenClient({
  client_id: GOOGLE_CLIENT_ID,
  scope: 'https://www.googleapis.com/auth/youtube',
  callback: (resp) => { accessToken = resp.access_token; },
});
button.onclick = () => client.requestAccessToken(); // must come from a click
```

- The access token lasts about 1 hour and there's no refresh token. You tap
  "Connect YouTube" each session.
  - Upside: the 7-day refresh-token expiry that hits apps in Testing mode doesn't
    matter here.
- The app stays **unverified and in Testing mode**, with the user added as a test
  user. Google shows a "Google hasn't verified this app" screen; choose Advanced →
  Continue. That's fine for personal use.
- The "Authorized JavaScript origins" setting must match the site's address
  exactly, e.g. `https://signal-chi-bay.vercel.app` with no trailing slash.

## 4. Picking the songs

- This repo already calls Groq from Vercel functions using `GROQ_API_KEY` (see
  `api/analyse.js`). We can reuse that for song picking in a new
  `api/playlist-songs.js`, so there's no new key to set up.
- Ask for strict JSON: `{ "name", "description", "songs": [{ "artist", "title" }] }`.
- Prompt rules:
  - Real, well-known recordings only.
  - No duplicates.
  - Match the requested length (~3.5 min per song).
  - Respect any artists or genres the user includes or excludes.
- Gemini is another option. It has a structured-output mode
  (`generationConfig.responseMimeType: "application/json"` plus a schema), but it
  would need its own API key in Vercel.

## 5. Planned architecture

```
playlist.html  (phone-friendly UI: preset buttons + custom text box)
   │ 1. POST /api/playlist-songs {situation, length}  → Groq → song list JSON
   │ 2. Connect YouTube (GIS token client, in browser)
   │ 3. For each song: search.list (cached) → videoId
   │ 4. playlists.insert → playlistItems.insert × N
   └─ 5. Show "Done, open YMusic" + a playlist link + any songs not found
```

The YouTube calls run in the browser with the user's own token, so no Google
secret is stored on the server.

## 6. One-time setup checklist (user)

1. Make sure the YouTube account has a channel, the same one YMusic is signed into.
2. Google Cloud Console:
   - Create a new project.
   - Enable **YouTube Data API v3**.
3. OAuth consent screen:
   - User type External, status Testing.
   - Add your own Gmail as a test user.
   - Add the scope `.../auth/youtube`.
4. Credentials:
   - Create an **OAuth client ID** of type Web application.
   - Authorized JavaScript origin: the Vercel URL.
   - Copy the client ID into the page config. A client ID is not secret.
5. Deploy and open `/playlist.html` on your phone.

## Sources

- YouTube API quota costs: https://developers.google.com/youtube/v3/determine_quota_cost
- playlistItems.insert: https://developers.google.com/youtube/v3/docs/playlistItems/insert
- OAuth for JS apps (YouTube): https://developers.google.com/youtube/v3/guides/auth/client-side-web-apps
- GIS token model: https://developers.google.com/identity/oauth2/web/guides/use-token-model
- Gemini structured output: https://ai.google.dev/gemini-api/docs/structured-output
- YMusic sign-in and the brand-account issue (user reports):
  https://forum.xda-developers.com/t/app-4-1-ymusic-listen-youtube-music-in-background.3399722/page-57
- Testing-mode 7-day token expiry (forum):
  https://discuss.google.dev/t/oauth2-refresh-token-expiration-and-youtube-api-v3/160874
