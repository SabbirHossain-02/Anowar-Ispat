/**
 * mediaOg.js — প্রতি-খবরে Open Graph / Twitter / canonical ট্যাগ বসিয়ে
 * /media/news/:slug এর জন্য index.html ফেরত দেয়।
 *
 * কেন দরকার:
 *   সাইটটি ক্লায়েন্ট-সাইড SPA — nginx সব রুটে একই index.html দেয়, যার og
 *   ট্যাগ হোমপেজের। WhatsApp/Facebook/LinkedIn লিংক-প্রিভিউ বানানোর সময়
 *   JavaScript চালায় না, শুধু সার্ভারের পাঠানো প্রথম HTML পড়ে। ফলে যেকোনো
 *   খবর শেয়ার করলে হোমপেজের কার্ড আসে। এই হ্যান্ডলার ওই রুটের HTML-এ
 *   খবরটির নিজস্ব title/description/image/url বসিয়ে দেয়, তাই শেয়ার কার্ডে
 *   সঠিক খবর দেখায়। সাধারণ ব্যবহারকারীও একই HTML পায়, তারপর SPA স্বাভাবিক
 *   ভাবে রুট করে — কিছু ভাঙে না।
 *
 * মিল রাখা হয়েছে frontend এর সাথে (src/lib/meta.js, src/pages/NewsArticlePage.jsx):
 *   title       = "<খবরের শিরোনাম> — Anwar Ispat"
 *   description = খবরের description এর ছাঁটা অংশ
 *   image       = খবরের image_url (না থাকলে index.html এর ডিফল্ট থাকে)
 *   og:url + canonical = খবরটির নিজস্ব পূর্ণ লিংক
 *
 * ইন্টিগ্রেশন ও পরীক্ষা: এই ফোল্ডারের README.md দেখো।
 *
 * Node 18+ ধরে নেওয়া হয়েছে (গ্লোবাল fetch)। পুরোনো Node হলে README দেখো।
 */

'use strict';

const fs = require('fs');

// ── কনফিগ (env দিয়ে বদলানো যায়) ────────────────────────────────────────────
// বিল্ড করা index.html এর পথ (nginx যেটা পরিবেশন করে)
const INDEX_HTML = process.env.OG_INDEX_HTML || '/var/www/anwarispat/index.html';
// খবরের ডেটা এই লোকাল API থেকে আসে (একই Express ই /api/media দেয়)
const MEDIA_API = process.env.OG_MEDIA_API || 'http://127.0.0.1:5000/api/media';
// og:url/canonical এ ব্যবহৃত সাইটের ঠিকানা (Host হেডার না থাকলে ফলব্যাক)
const SITE_ORIGIN = process.env.OG_SITE_ORIGIN || 'https://www.anwarispat.com';

// ── সহায়ক ───────────────────────────────────────────────────────────────────

// HTML অ্যাট্রিবিউটে বসানোর আগে বিপজ্জনক অক্ষর নিরাপদ করি
const esc = (s) =>
    String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

// স্লাগের শুরুর সংখ্যাটাই খবরের id (frontend এর idFromSlug এর সাথে মিল)
const idFromSlug = (slug) => {
    const n = parseInt(String(slug || ''), 10);
    return Number.isNaN(n) ? null : n;
};

// description থেকে ছোট সারসংক্ষেপ (frontend এর excerpt এর সাথে মিল, max=200)
const excerpt = (text, max = 200) => {
    const flat = String(text || '').replace(/\s+/g, ' ').trim();
    if (flat.length <= max) return flat;
    const cut = flat.slice(0, max);
    const sp = cut.lastIndexOf(' ');
    return (sp > 0 ? cut.slice(0, sp) : cut) + '…';
};

// <title>...</title> বদলাই
const setTitle = (html, value) =>
    html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(value)}</title>`);

// <meta property="KEY" content="..."> এর content বদলাই; না থাকলে <head> এ যোগ করি
const setMetaProp = (html, key, value) => {
    const re = new RegExp(
        `(<meta\\s+property=["']${key}["']\\s+content=)["'][\\s\\S]*?["']`,
        'i',
    );
    if (re.test(html)) return html.replace(re, `$1"${esc(value)}"`);
    return html.replace(
        /<\/head>/i,
        `  <meta property="${key}" content="${esc(value)}" />\n</head>`,
    );
};

// <meta name="KEY" content="..."> এর content বদলাই; না থাকলে যোগ করি
const setMetaName = (html, key, value) => {
    const re = new RegExp(
        `(<meta\\s+name=["']${key}["']\\s+content=)["'][\\s\\S]*?["']`,
        'i',
    );
    if (re.test(html)) return html.replace(re, `$1"${esc(value)}"`);
    return html.replace(
        /<\/head>/i,
        `  <meta name="${key}" content="${esc(value)}" />\n</head>`,
    );
};

// <link rel="canonical" href="..."> বদলাই; না থাকলে যোগ করি
const setCanonical = (html, url) => {
    const re = /(<link\s+rel=["']canonical["']\s+href=)["'][\s\S]*?["']/i;
    if (re.test(html)) return html.replace(re, `$1"${esc(url)}"`);
    return html.replace(
        /<\/head>/i,
        `  <link rel="canonical" href="${esc(url)}" />\n</head>`,
    );
};

// ── index.html মেমোরিতে রাখি (প্রতি রিকোয়েস্টে ডিস্ক পড়া এড়াতে) ──────────────
let cachedHtml = null;
let cachedMtime = 0;
const readIndexHtml = () => {
    const st = fs.statSync(INDEX_HTML);
    if (!cachedHtml || st.mtimeMs !== cachedMtime) {
        cachedHtml = fs.readFileSync(INDEX_HTML, 'utf8');
        cachedMtime = st.mtimeMs;
    }
    return cachedHtml;
};

// ── মূল হ্যান্ডলার ────────────────────────────────────────────────────────────
/**
 * Express হ্যান্ডলার: app.get('/media/news/:slug', mediaOgHandler)
 * খবর পাওয়া গেলে og বসানো HTML, নইলে অপরিবর্তিত index.html (SPA নিজের
 * "পাওয়া যায়নি" পেজ দেখাবে)।
 */
async function mediaOgHandler(req, res) {
    let html;
    try {
        html = readIndexHtml();
    } catch (e) {
        // index.html না পেলে নিঃশব্দে পরের হ্যান্ডলার/স্ট্যাটিকে ছেড়ে দিই
        res.status(500).type('text/plain').send('index.html not found');
        return;
    }

    try {
        const id = idFromSlug(req.params.slug);
        if (id != null) {
            const resp = await fetch(MEDIA_API, { headers: { accept: 'application/json' } });
            const list = resp.ok ? await resp.json() : [];
            const article = Array.isArray(list) ? list.find((m) => m.id === id) : null;

            if (article) {
                const host = req.headers.host || '';
                const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0];
                const origin = host ? `${proto}://${host}` : SITE_ORIGIN;
                const url = origin + req.originalUrl;

                const title = `${article.title} — Anwar Ispat`;
                const desc = excerpt(article.description, 200);
                const image = article.image_url || null;

                html = setTitle(html, title);
                html = setMetaName(html, 'description', desc);
                html = setMetaProp(html, 'og:title', title);
                html = setMetaProp(html, 'og:description', desc);
                html = setMetaProp(html, 'og:url', url);
                html = setMetaName(html, 'twitter:title', title);
                html = setMetaName(html, 'twitter:description', desc);
                html = setCanonical(html, url);
                if (image) {
                    html = setMetaProp(html, 'og:image', image);
                    html = setMetaName(html, 'twitter:image', image);
                }
            }
        }
    } catch (e) {
        // ডেটা আনতে সমস্যা হলেও অন্তত সাধারণ index.html দিই — পেজ খোলে
    }

    // ক্রলার বারবার টাটকা তথ্য পায়, আবার সার্ভারেও চাপ কম — অল্প সময় ক্যাশ
    res.set('Cache-Control', 'public, max-age=300');
    res.type('text/html').send(html);
}

module.exports = { mediaOgHandler, idFromSlug, excerpt };
