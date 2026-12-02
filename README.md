# Last.fm Toolbox

A small Next.js app in the spirit of Open Scrobbler, plus a few tools Last.fm
itself does not offer.

> **The hosted site can only scrobble single tracks.** Since December 2026, the
> rest of Last.fm's API needs a key whose owner has Pro. If you have one, you can
> [run the whole toolbox yourself](#run-it-yourself).

## Features

The home page is the scrobbler, with your recent scrobbles underneath:

- **Scrobble a track**: artist, track, optional album and album artist, either
  "just now" or at a specific time within the last 14 days.
- **Scrobble an album**: search Last.fm, pick tracks from the tracklist, and
  scrobble them back to back so the last one ends when you finished listening.
- **Scrobble history**: newest or oldest first, with numbered pages. Love or
  unlove each scrobble, re-send it with fixes ("edit" fills the form above), or
  open it in your Last.fm library to delete it.
- **Loved tracks**: unlove single tracks, or **clear all loved tracks** in
  rate-limited batches. You can download a JSON backup first, and stop or resume
  at any time. **Restore** loves everything in a backup file again.
- **Duplicates**: scan a time range for the same track scrobbled again within a
  few minutes (two apps scrobbling one play), with a link to each one in your
  Last.fm library for deleting and a tick-off list.
- **Export**: download your whole scrobble history as CSV or JSON, or a backup
  of your loved tracks.

Last.fm's API has no way to edit or delete scrobbles. "Edit" therefore sends a
corrected copy at the original time, and the original has to be deleted on the
Last.fm website. The app links straight to the right library page.

## Run it yourself

The hosted site's API key has no Pro subscription. With your own Pro key you can
run the whole toolbox on your computer or on Vercel.

### What you need

- **Last.fm Pro** on the account that owns the API key. Since December 1, 2026,
  Last.fm [requires it](https://support.last.fm/t/api-keys-will-require-pro-from-1st-december/121030)
  both for creating a key and for everything except
  [login and scrobbling](https://support.last.fm/t/api-update-pro-will-not-be-required-to-use-scrobbling-methods/121188).
  You can subscribe at [last.fm/pro](https://www.last.fm/pro). Only the key's
  owner needs Pro; anyone else who logs in to your copy does not.
- **[Git](https://git-scm.com)**, **[Bun](https://bun.com)** and
  **[Node.js](https://nodejs.org)** 20.9 or newer.

Pro covers personal, non-commercial use. For anything else, Last.fm asks you to
request a licence from them.

### 1. Get an API key

If you already have a key, keep it: Last.fm says it gets full access again once
its owner subscribes. Your keys are listed at
[last.fm/api/accounts](https://www.last.fm/api/accounts).

Otherwise, [create an API account](https://www.last.fm/api/account/create). The
name and description can be anything. Set the callback URL to:

```text
http://localhost:3000/api/auth/lastfm/callback
```

Last.fm then shows an **API key** and a **shared secret**. You need both.

### 2. Get the code

```bash
git clone https://github.com/gabors0/lfm-tools.git
cd lfm-tools
bun install
```

### 3. Add your key

Copy the example environment file:

```bash
cp .env.example .env.local
```

Generate a random cookie secret:

```bash
openssl rand -base64 32
```

Then replace all three values in `.env.local`:

| Variable             | Value                                                                     |
| -------------------- | ------------------------------------------------------------------------- |
| `LASTFM_API_KEY`     | Your API key                                                              |
| `LASTFM_API_SECRET`  | Your shared secret                                                        |
| `AUTH_COOKIE_SECRET` | The random secret from above, at least 32 characters. It encrypts logins. |

Do not prefix these names with `NEXT_PUBLIC_`: all three values must stay on the
server. `.env.local` is ignored by Git.

### 4. Start it

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000), click **log in with last.fm**
and approve the app. Last.fm sends you back logged in, for 30 days. Use
`localhost` rather than `127.0.0.1`, or the login cookie is missing when you return.

For a faster production build, use this instead of `bun dev`:

```bash
bun run build
bun run start
```

A production build only sets its cookies over HTTPS. Browsers such as Chrome and
Firefox make an exception for `localhost`; if logging in fails in Safari, use
`bun dev`.

### Deploy to Vercel (optional)

1. Fork this repository and [import the fork](https://vercel.com/new) into Vercel.
   The default build settings work.
2. Add `LASTFM_API_KEY`, `LASTFM_API_SECRET` and `AUTH_COOKIE_SECRET` as
   environment variables, then deploy. Redeploy if you change them later.
3. In your Last.fm API account, change the callback URL to your own domain:

   ```text
   https://your-domain.example/api/auth/lastfm/callback
   ```

Running `bun run start` behind your own reverse proxy does not work without code
changes: the login routes build their redirects from the address the server
listens on, so they send the browser to `localhost` instead of your domain.

### Troubleshooting

- **The login screen says "Run your own copy"**, or tools say they **need a
  Last.fm Pro API key**: the owner of your key has no active Pro subscription. The
  app checks about once an hour, so after subscribing, restart it (or redeploy) to
  unlock everything at once.
- **"The Last.fm environment variables are missing or invalid"**: `LASTFM_API_KEY`
  is not set. Check the name in `.env.local`, then restart.
- **"Last.fm rejected the API key"**: check `LASTFM_API_KEY`.
- **"Last.fm rejected the API signature"**: check `LASTFM_API_SECRET`.
- **"The server could not save the login"**: `AUTH_COOKIE_SECRET` is missing or
  shorter than 32 characters, or `LASTFM_API_SECRET` is missing. The terminal
  shows the details.
- **"The login cookie was missing"**: you started on one host and came back on
  another. Open the app at the same host as in its callback URL.
- **Everyone is logged out after a change**: changing `AUTH_COOKIE_SECRET` makes
  existing logins unreadable. Log in again.

## What the backend is doing

The login flow has three parts:

1. `GET /api/auth/lastfm/login` redirects the browser to Last.fm.
2. Last.fm redirects to `GET /api/auth/lastfm/callback?token=...` with a one-time
   token after the user approves access.
3. The callback signs an `auth.getSession` request with the shared secret,
   exchanges the token for a Last.fm session, encrypts it, and stores it in an
   HTTP-only cookie for 30 days.

The shared secret never leaves the server. The user's Last.fm password is only
entered on Last.fm and never passes through this app.

## Reading Last.fm data

The browser can use the local JSON endpoints after login:

```js
const response = await fetch("/api/lastfm/loved-tracks?page=1&limit=50");

if (!response.ok) {
  throw new Error("Could not load loved tracks");
}

const data = await response.json();
console.log(data.lovedtracks.track);
```

Available examples:

- `GET /api/lastfm/loved-tracks?page=1&limit=50`
- `GET /api/lastfm/recent-tracks?page=1&limit=50`

Server Components should skip the extra HTTP hop and call the helper directly:

```tsx
import { getLovedTracks } from "@/lib/lastfm";
import { getSession } from "@/lib/session";

export default async function MyPage() {
  const session = await getSession();
  if (!session) return <p>Please log in.</p>;

  const data = await getLovedTracks(session.name, 1, 50);
  return <pre>{JSON.stringify(data.lovedtracks.track, null, 2)}</pre>;
}
```

Many Last.fm read methods do not require a user session, but they still require
your API key. The session is useful here because it securely tells the app which
username was authenticated. Write methods such as `track.love`, `track.unlove`,
and `track.scrobble` additionally require the session key (`sk`) and an API
signature.

To add another read method, add a typed wrapper beside `getLovedTracks` in
`lib/lastfm.ts`, then call Last.fm with a method such as:

- `user.getTopTracks`
- `user.getTopArtists`
- `user.getTopAlbums`
- `user.getWeeklyTrackChart`

See the [Last.fm API method list](https://www.last.fm/api) for each method's
parameters and whether authentication is required.

## Important files

- `lib/lastfm.ts` — Last.fm requests, response types, and request signing
- `lib/session.ts` — encrypted cookie session handling
- `app/api/auth/lastfm/*` — login and callback routes
- `lib/scrobble-utils.ts` — shared, client-safe helpers (timestamps, limits, URLs)
- `app/actions.ts` — Server Actions for scrobbling, loving, and clearing loved tracks
- `app/api/lastfm/*` — JSON endpoints for browser-side code
- `app/page.tsx` — login screen, or the scrobbler and recent scrobbles
- `app/_components/*` — scrobble forms, album search, recent scrobbles list
- `app/loved/*` — loved tracks, clear-all, and restore from a backup
- `app/duplicates/*` — duplicate scrobble finder
- `app/export/*` — scrobble history and loved tracks export
