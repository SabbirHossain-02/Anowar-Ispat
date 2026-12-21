# Media share-preview fix (server-side og tags) — DEPLOY-TIME TASK

**Slide 8 of "AIL_Website_Update_Review" — "Sharing News Gives the Wrong Link".**

The frontend half is already live-ready (per-article `<title>`/og/canonical in
`src/lib/meta.js` + `src/pages/NewsArticlePage.jsx`). That reaches Googlebot,
which renders JS. **But WhatsApp / Facebook / LinkedIn do NOT run JavaScript**
when they build a link preview — they read only the first HTML the server sends.
Because nginx serves the same `index.html` (with the homepage's og tags) for
every route, sharing any news item shows the homepage card.

This folder fixes that: for `/media/news/:slug`, the Express backend returns
`index.html` with the **article's own** og tags injected. Nothing else changes —
normal visitors get the same HTML and the SPA takes over as usual.

> Do this on the server (`root@88.222.215.94`) once password access is restored.
> `mediaOg.js` is written blind (the API repo isn't in this frontend repo), so
> read the existing Express app first and adjust the two constants if needed.

---

## 1. Put the handler in the API project

Copy `mediaOg.cjs` into the API project, e.g.:

```
cp mediaOg.cjs /var/www/anwarispat-api/mediaOg.cjs
```

> It uses `.cjs` (CommonJS) so it loads the same way whether or not the API
> project's `package.json` has `"type": "module"`.

## 2. Mount it in the Express app (before the /api routes is fine)

In the API's main server file (where `const app = express()` lives):

```js
const { mediaOgHandler } = require('./mediaOg.cjs');

// খবরের পেজে শেয়ার-প্রিভিউ ঠিক রাখতে প্রতি-খবরে og বসানো HTML
app.get('/media/news/:slug', mediaOgHandler);
```

That's the only app change. The handler pulls article data from the API's own
`/api/media` (default `http://127.0.0.1:5000/api/media`) and reads the built
`index.html` (default `/var/www/anwarispat/index.html`). Override with env vars
if the paths/port differ:

```
OG_INDEX_HTML=/var/www/anwarispat/index.html
OG_MEDIA_API=http://127.0.0.1:5000/api/media
OG_SITE_ORIGIN=https://www.anwarispat.com
```

Then restart: `pm2 restart anwarispat-api`

**Node version:** uses the global `fetch` (Node 18+). Check with `node -v`.
If older, either upgrade Node or add at the top of `mediaOg.cjs`:
`const fetch = (...a) => import('node-fetch').then(({default: f}) => f(...a));`
(and `npm i node-fetch` in the API project).

## 3. Route `/media/news/` to Express in nginx

By default nginx serves `/media/news/...` as static (SPA fallback to
`index.html`). Send that path to the backend instead. In the site's `server { }`
block **above** the `location / { try_files ... }` block, add:

```nginx
# খবরের পেজ — শেয়ার-প্রিভিউর জন্য ব্যাকএন্ড প্রতি-খবরে og বসানো HTML দেয়
location ^~ /media/news/ {
    proxy_pass http://127.0.0.1:5000;
    proxy_http_version 1.1;
    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

`^~` makes this prefix win over the SPA fallback. Keep the existing `/api`
proxy and `location /` static block as they are.

Apply:

```
nginx -t && systemctl reload nginx
```

### Alternative (only crawlers to Express)

If you'd rather keep real users on the static file and send only crawlers to the
backend, use a UA map instead of the `location ^~` block:

```nginx
map $http_user_agent $is_crawler {
    default 0;
    "~*(facebookexternalhit|WhatsApp|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot|Pinterest|Googlebot|bingbot)" 1;
}
server {
    ...
    location = /media/news/ { try_files $uri /index.html; }   # তালিকা পেজ অক্ষত
    location ^~ /media/news/ {
        if ($is_crawler) { proxy_pass http://127.0.0.1:5000; }
        try_files $uri /index.html;
    }
}
```

The simple `location ^~` version is recommended — fewer moving parts, and
serving the correct HTML to everyone is harmless (and better for SEO).

---

## 4. Test

Pretend to be the Facebook crawler and confirm the og tags are the article's:

```bash
curl -s -A "facebookexternalhit/1.1" \
  https://www.anwarispat.com/media/news/11-corporate-sales-retreat \
  | grep -iE '<title>|og:(title|description|image|url)|canonical'
```

Expect the article's title/description/image/url — not the homepage's.
Then validate the real preview:

- Facebook:  https://developers.facebook.com/tools/debug/  (hit "Scrape Again")
- LinkedIn:  https://www.linkedin.com/post-inspector/
- Twitter/X: https://cards-dev.twitter.com/validator

For WhatsApp, clear its cache by appending a throwaway query once
(`...?v=2`) or just test a never-shared article link.

## Rollback

Remove the nginx `location ^~ /media/news/` block (and the `app.get` line),
`nginx -t && systemctl reload nginx`, `pm2 restart anwarispat-api`. The SPA
fallback returns and behavior is exactly as before.
