# Social post automation

Post to **Discord, Reddit, X, YouTube and Instagram** from the terminal (or by
telling the OpenCode agent — see `.opencode/command/social-post.md`).
Designed for ~2–3 manual posts a month: you bring the text/media, the script
delivers it to whichever platforms have credentials configured.

Accounts: **@zenithal_409** on YouTube, Instagram, X, Reddit and Discord.

## Quick start

```bash
cp scripts/social-post/.env.example scripts/social-post/.env   # fill in your keys
# preview everything first (no network, no credentials needed):
node scripts/social-post/post.mjs --dry-run --platform all --title "Hello" --text "First post" --media-url https://example.com/pic.jpg

# post for real:
node scripts/social-post/post.mjs --platform discord,x --text "Shipped a thing: https://zenithal-409.github.io/personal/"
node scripts/social-post/post.mjs --platform youtube --file ./reel.mp4 --title "My reel" --description "…" --privacy unlisted
node scripts/social-post/post.mjs --platform reddit --subreddit test --title "…" --link-url https://…
node scripts/social-post/post.mjs --platform instagram --media-url https://…/pic.jpg --text "Caption #hashtag"
```

Platforms without credentials are skipped with a clear `missing env var(s)`
message; the rest still post. Exit code is non-zero if anything failed.

## Credentials per platform

Copy `.env.example` to `.env` (gitignored) and fill what you use:

| Platform | Vars | Where to get them |
| --- | --- | --- |
| Discord | `DISCORD_WEBHOOK_URL` | Your server → Server Settings → Integrations → Webhooks → New Webhook → copy URL |
| Reddit | `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `REDDIT_USERNAME`, `REDDIT_PASSWORD`, `REDDIT_USER_AGENT` | reddit.com/prefs/apps → “create another app” → **script** type (own account only) |
| X (text) | `X_BEARER_TOKEN` | developer.x.com → Project app → OAuth 2.0 User Context → Access Token (needs write permission; regenerate after changing scopes) |
| X (video) | `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET` | Same app → Keys and tokens (OAuth 1.0a user context) |
| YouTube | `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN` | Google Cloud Console → APIs & Services → YouTube Data API v3 → OAuth consent + Desktop-app credentials; run the OAuth playground once with `youtube.upload` scope to mint the refresh token |
| Instagram | `META_ACCESS_TOKEN`, `IG_USER_ID` | Meta for Developers app with Instagram Graph API permissions (`instagram_basic`, `instagram_content_publish`); account must be Business/Creator. `IG_USER_ID` is the numeric Instagram Business Account id |

Notes:

- **YouTube** uploads are resumable single-request PUTs (fine for typical
  reels/shorts). Default privacy is `unlisted`; pass `--privacy public` to publish.
- **Instagram** Graph API only accepts **publicly hosted** media URLs — host the
  image/video somewhere public first (e.g. commit it to this repo and use the
  GitHub Pages URL, or any CDN link), then pass `--media-url`.
- **X video** uses the chunked media-upload API (OAuth 1.0a). Text-only tweets
  use the OAuth2 user token.
- **Reddit** requires `--subreddit` (without `r/`) and `--title`; pass
  `--link-url` (or `--media-url`) for link posts, otherwise it posts a text/self post.

## GitHub Actions (optional)

`.github/workflows/social-post.yml` is a manual-dispatch workflow: run it from
the Actions tab, fill the inputs, and it posts using repository **secrets**
(same names as the `.env` vars above). Add the secrets under
Settings → Secrets and variables → Actions. Keep the repository secrets empty
if you only post from your machine.

## Safety defaults

- Always `--dry-run` first when unsure; it prints the exact payloads.
- Never commit `.env` (it is gitignored at any level).
- The OpenCode command (`.opencode/command/social-post.md`) instructs the agent
  to preview and confirm with you before any live post.
