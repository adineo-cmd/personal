#!/usr/bin/env node
/**
 * social-post — post to Discord / Reddit / X / YouTube / Instagram from the terminal.
 *
 * Examples:
 *   node scripts/social-post/post.mjs --dry-run --platform all --title "Hello" --text "First post" --media-url https://example.com/pic.jpg
 *   node scripts/social-post/post.mjs --platform discord,x --text "Shipped a thing: https://zenithal-409.github.io/personal/"
 *   node scripts/social-post/post.mjs --platform youtube --file ./reel.mp4 --title "My reel" --description "…" --privacy unlisted
 *   node scripts/social-post/post.mjs --platform reddit --subreddit test --title "…" --link-url https://…
 *   node scripts/social-post/post.mjs --platform instagram --media-url https://…/pic.jpg --text "Caption #hashtag"
 *
 * Credentials come from environment variables or a .env file (see .env.example next to this script).
 * Never commit a real .env — it is gitignored.
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { createHmac, randomBytes } from 'node:crypto';

const scriptDir = dirname(fileURLToPath(import.meta.url));

// ---------- env ----------
function loadEnv() {
  const candidates = [join(process.cwd(), '.env'), join(scriptDir, '.env'), join(scriptDir, '..', '..', '.env')];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const m = /^\s*([\w.-]+)\s*=\s*(.*)\s*$/.exec(line);
      if (m && !line.trim().startsWith('#') && !(m[1] in process.env)) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
    }
  }
}
loadEnv();
const env = (name) => process.env[name]?.trim() || '';
let DRY_RUN = false;
function requireEnv(platform, names) {
  if (DRY_RUN) return Object.fromEntries(names.map((n) => [n, env(n) || '<dry-run>']));
  const missing = names.filter((n) => !env(n));
  if (missing.length) throw new Error(`[${platform}] missing env var(s): ${missing.join(', ')} (see scripts/social-post/.env.example)`);
  return Object.fromEntries(names.map((n) => [n, env(n)]));
}

// ---------- args ----------
function parseArgs(argv) {
  const args = { platforms: ['discord', 'reddit', 'x', 'youtube', 'instagram'], dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--text') args.text = argv[++i];
    else if (a === '--title') args.title = argv[++i];
    else if (a === '--description') args.description = argv[++i];
    else if (a === '--file') args.file = argv[++i];
    else if (a === '--media-url') args.mediaUrl = argv[++i];
    else if (a === '--link-url') args.linkUrl = argv[++i];
    else if (a === '--subreddit') args.subreddit = argv[++i];
    else if (a === '--privacy') args.privacy = argv[++i];
    else if (a === '--platform') args.platforms = argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    else if (a === '--help' || a === '-h') args.help = true;
    else throw new Error(`unknown argument: ${a}`);
  }
  if (args.platforms.length === 1 && args.platforms[0] === 'all') args.platforms = ['discord', 'reddit', 'x', 'youtube', 'instagram'];
  return args;
}

// ---------- Discord (webhook) ----------
async function postDiscord(a) {
  const { DISCORD_WEBHOOK_URL } = requireEnv('discord', ['DISCORD_WEBHOOK_URL']);
  const payload = { content: a.text || a.title || '' };
  if (a.mediaUrl) payload.embeds = [{ image: { url: a.mediaUrl }, title: a.title || undefined }];
  if (a.dryRun) return { platform: 'discord', wouldPost: a.file ? { multipart: 'payload_json + file upload' } : payload };
  let res;
  if (a.file) {
    const form = new FormData();
    form.append('payload_json', JSON.stringify(payload));
    const buf = readFileSync(resolve(a.file));
    form.append('files[0]', new Blob([buf]), a.file.split(/[\\/]/).pop());
    res = await fetch(DISCORD_WEBHOOK_URL, { method: 'POST', body: form });
  } else {
    res = await fetch(DISCORD_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  }
  if (!res.ok) throw new Error(`Discord webhook failed: HTTP ${res.status} ${await res.text()}`);
  return { platform: 'discord', ok: true, note: 'posted to webhook' };
}

// ---------- Reddit (script-app password grant) ----------
async function postReddit(a) {
  const cfg = requireEnv('reddit', ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET', 'REDDIT_USERNAME', 'REDDIT_PASSWORD']);
  const userAgent = env('REDDIT_USER_AGENT') || `social-post/1.0 by ${cfg.REDDIT_USERNAME}`;
  const subreddit = (a.subreddit || '').replace(/^r\//, '');
  if (!subreddit || !a.title) throw new Error('[reddit] --subreddit and --title are required');
  const url = a.linkUrl || a.mediaUrl;
  const payload = { sr: subreddit, kind: url ? 'link' : 'self', title: a.title, ...(url ? { url } : { text: a.text || a.description || '' }), api_type: 'json' };
  if (a.dryRun) return { platform: 'reddit', wouldPost: payload };
  const basic = Buffer.from(`${cfg.REDDIT_CLIENT_ID}:${cfg.REDDIT_CLIENT_SECRET}`).toString('base64');
  const tokenRes = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: { authorization: `Basic ${basic}`, 'user-agent': userAgent, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'password', username: cfg.REDDIT_USERNAME, password: cfg.REDDIT_PASSWORD }),
  });
  const token = await tokenRes.json();
  if (!token.access_token) throw new Error(`[reddit] token failed: ${JSON.stringify(token)}`);
  const res = await fetch('https://oauth.reddit.com/api/submit', {
    method: 'POST',
    headers: { authorization: `Bearer ${token.access_token}`, 'user-agent': userAgent, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(payload),
  });
  const json = await res.json();
  const errors = json?.json?.errors;
  if (!res.ok || errors?.length) throw new Error(`[reddit] submit failed: ${JSON.stringify(errors || json)}`);
  return { platform: 'reddit', ok: true, url: `https://www.reddit.com${json.json.data.url}` };
}

// ---------- X (tweet via OAuth2 user token; media via OAuth1 upload) ----------
function oauth1Header(method, url, params, cfg) {
  const oauth = {
    oauth_consumer_key: cfg.X_API_KEY,
    oauth_nonce: randomBytes(16).toString('hex'),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: cfg.X_ACCESS_TOKEN,
    oauth_version: '1.0',
  };
  const all = { ...oauth, ...params };
  const paramString = Object.keys(all).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(all[k])}`).join('&');
  const base = `${method.toUpperCase()}&${encodeURIComponent(url)}&${encodeURIComponent(paramString)}`;
  const signingKey = `${encodeURIComponent(cfg.X_API_SECRET)}&${encodeURIComponent(cfg.X_ACCESS_SECRET)}`;
  oauth.oauth_signature = createHmac('sha1', signingKey).update(base).digest('base64');
  const header = Object.keys(oauth).sort().map((k) => `${encodeURIComponent(k)}="${encodeURIComponent(oauth[k])}"`).join(', ');
  return `OAuth ${header}`;
}
async function postX(a) {
  const tweetPayload = { text: a.text || a.title || '' };
  if (a.dryRun) return { platform: 'x', wouldPost: a.file ? { note: 'OAuth1 chunked media upload, then tweet with media_ids', text: tweetPayload.text } : tweetPayload };
  if (a.file) {
    const cfg = requireEnv('x', ['X_API_KEY', 'X_API_SECRET', 'X_ACCESS_TOKEN', 'X_ACCESS_SECRET']);
    const buf = readFileSync(resolve(a.file));
    const totalBytes = buf.length;
    const url = 'https://api.twitter.com/2/media/upload';
    const initParams = { command: 'INIT', total_bytes: String(totalBytes), media_type: 'video/mp4', media_category: 'tweet_video' };
    const initRes = await fetch(url, { method: 'POST', headers: { authorization: oauth1Header('POST', url, initParams, cfg) }, body: new URLSearchParams(initParams) });
    const init = await initRes.json();
    if (!initRes.ok || !init.data?.id) throw new Error(`[x] media INIT failed: ${JSON.stringify(init)}`);
    const mediaId = init.data.id;
    const seg = 5 * 1024 * 1024;
    for (let i = 0, off = 0; off < totalBytes; off += seg, i++) {
      const chunk = buf.subarray(off, Math.min(off + seg, totalBytes));
      const p = { command: 'APPEND', media_id: mediaId, segment_index: String(i) };
      const form = new FormData();
      for (const [k, v] of Object.entries(p)) form.append(k, v);
      form.append('media', new Blob([chunk]), 'chunk.bin');
      const r = await fetch(url, { method: 'POST', headers: { authorization: oauth1Header('POST', url, p, cfg) }, body: form });
      if (!r.ok) throw new Error(`[x] media APPEND ${i} failed: HTTP ${r.status} ${await r.text()}`);
    }
    const finParams = { command: 'FINALIZE', media_id: mediaId };
    const finRes = await fetch(url, { method: 'POST', headers: { authorization: oauth1Header('POST', url, finParams, cfg) }, body: new URLSearchParams(finParams) });
    const fin = await finRes.json();
    if (!finRes.ok) throw new Error(`[x] media FINALIZE failed: ${JSON.stringify(fin)}`);
    tweetPayload.media = { media_ids: [mediaId] };
  }
  const { X_BEARER_TOKEN } = requireEnv('x', ['X_BEARER_TOKEN']);
  const res = await fetch('https://api.twitter.com/2/tweets', {
    method: 'POST',
    headers: { authorization: `Bearer ${X_BEARER_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify(tweetPayload),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`[x] tweet failed: ${JSON.stringify(json)}`);
  return { platform: 'x', ok: true, url: `https://x.com/i/status/${json.data.id}` };
}

// ---------- YouTube (OAuth2 refresh token + resumable upload) ----------
async function postYouTube(a) {
  if (!a.file) throw new Error('[youtube] --file <video> is required');
  if (!a.title) throw new Error('[youtube] --title is required');
  const metadata = {
    snippet: { title: a.title, description: a.description || a.text || '', tags: [], categoryId: '27' },
    status: { privacyStatus: a.privacy || 'unlisted', selfDeclaredMadeForKids: false },
  };
  if (a.dryRun) return { platform: 'youtube', wouldPost: metadata };
  const cfg = requireEnv('youtube', ['YT_CLIENT_ID', 'YT_CLIENT_SECRET', 'YT_REFRESH_TOKEN']);
  const tokRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: cfg.YT_CLIENT_ID, client_secret: cfg.YT_CLIENT_SECRET, refresh_token: cfg.YT_REFRESH_TOKEN, grant_type: 'refresh_token' }),
  });
  const tok = await tokRes.json();
  if (!tok.access_token) throw new Error(`[youtube] token exchange failed: ${JSON.stringify(tok)}`);
  const buf = readFileSync(resolve(a.file));
  const initRes = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: { authorization: `Bearer ${tok.access_token}`, 'content-type': 'application/json', 'x-upload-content-type': 'video/mp4', 'x-upload-content-length': String(buf.length) },
    body: JSON.stringify(metadata),
  });
  const sessionUrl = initRes.headers.get('location');
  if (!initRes.ok || !sessionUrl) throw new Error(`[youtube] resumable init failed: HTTP ${initRes.status} ${await initRes.text()}`);
  const upRes = await fetch(sessionUrl, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body: buf });
  const video = await upRes.json();
  if (!upRes.ok || !video.id) throw new Error(`[youtube] upload failed: ${JSON.stringify(video)}`);
  return { platform: 'youtube', ok: true, url: `https://youtu.be/${video.id}` };
}

// ---------- Instagram (Graph API; media must be a public URL) ----------
async function postInstagram(a) {
  if (!a.mediaUrl) throw new Error('[instagram] --media-url <public url> is required (Graph API cannot take local files)');
  const cfg = requireEnv('instagram', ['META_ACCESS_TOKEN', 'IG_USER_ID']);
  const isVideo = /\.(mp4|mov)([?#]|$)/i.test(a.mediaUrl);
  const container = isVideo
    ? { media_type: 'REELS', video_url: a.mediaUrl, caption: a.text || a.title || '' }
    : { image_url: a.mediaUrl, caption: a.text || a.title || '' };
  if (a.dryRun) return { platform: 'instagram', wouldPost: container };
  const api = 'https://graph.facebook.com/v21.0';
  const createRes = await fetch(`${api}/${cfg.IG_USER_ID}/media?access_token=${cfg.META_ACCESS_TOKEN}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(container),
  });
  const created = await createRes.json();
  if (!createRes.ok || !created.id) throw new Error(`[instagram] container failed: ${JSON.stringify(created)}`);
  if (isVideo) {
    for (let i = 0; i < 24; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const stRes = await fetch(`${api}/${created.id}?fields=status_code&access_token=${cfg.META_ACCESS_TOKEN}`);
      const st = await stRes.json();
      if (st.status_code === 'FINISHED') break;
      if (st.status_code === 'ERROR') throw new Error(`[instagram] container processing error: ${JSON.stringify(st)}`);
      if (i === 23) throw new Error('[instagram] video still processing after 2 min — publish manually later');
    }
  }
  const pubRes = await fetch(`${api}/${cfg.IG_USER_ID}/media_publish?access_token=${cfg.META_ACCESS_TOKEN}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ creation_id: created.id }),
  });
  const published = await pubRes.json();
  if (!pubRes.ok || !published.id) throw new Error(`[instagram] publish failed: ${JSON.stringify(published)}`);
  return { platform: 'instagram', ok: true, note: `published media id ${published.id} (open Instagram to get the permalink)` };
}

const POSTERS = { discord: postDiscord, reddit: postReddit, x: postX, youtube: postYouTube, instagram: postInstagram };

async function main() {
  const args = parseArgs(process.argv.slice(2));
  DRY_RUN = args.dryRun;
  if (args.help) {
    console.log('Usage: node scripts/social-post/post.mjs --platform discord,x --text "..." [--title ...] [--file video.mp4] [--media-url URL] [--link-url URL] [--subreddit NAME] [--privacy unlisted] [--dry-run]');
    return;
  }
  if (!args.text && !args.title && !args.file) throw new Error('nothing to post: pass --text, --title and/or --file');
  const results = [];
  for (const p of args.platforms) {
    const poster = POSTERS[p];
    if (!poster) { results.push({ platform: p, ok: false, error: 'unknown platform' }); continue; }
    try {
      const r = await poster(args);
      results.push({ ok: true, ...r });
      console.log(JSON.stringify(results[results.length - 1], null, 2));
    } catch (e) {
      results.push({ platform: p, ok: false, error: e.message });
      console.error(`[${p}] ${e.message}`);
    }
  }
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}

main().catch((e) => { console.error(e.message); process.exit(1); });
