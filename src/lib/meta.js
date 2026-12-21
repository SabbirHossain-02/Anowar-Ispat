/* পেজভেদে <title> ও সোশ্যাল/SEO মেটা ট্যাগ বদলানোর ছোট সহায়ক।
   SPA তে index.html এর মেটা সব পেজে একই থাকে — ফলে প্রতিটি খবরের পেজ
   canonical/og:url হিসেবে হোমপেজ দেখাত এবং শেয়ার করলে হোমপেজের কার্ড
   আসত। এখানে পেজ অনুযায়ী মান বসাই, আর পেজ ছাড়লে আগের মান ফিরিয়ে দিই।

   মনে রাখা দরকার: WhatsApp/Facebook/LinkedIn লিংক-প্রিভিউ তৈরির সময়
   JavaScript চালায় না — তারা শুধু সার্ভারের পাঠানো প্রথম HTML পড়ে।
   তাই এই ক্লায়েন্ট-সাইড বদল Googlebot (যে JS রেন্ডার করে) এর কাছে
   পৌঁছায়, কিন্তু সোশ্যাল কার্ড পুরোপুরি ঠিক করতে সার্ভারে প্রতি-খবরে
   og ট্যাগ বসানো লাগবে (ডিপ্লয়ের সময়)। */

// নামের ধরন বুঝে সঠিক নির্বাচক — og:* প্রপার্টি, বাকিরা name
const selectorFor = (key) =>
    key.startsWith('og:')
        ? `meta[property="${key}"]`
        : `meta[name="${key}"]`;

// একটি মেটা ট্যাগের মান বসাই; না থাকলে বানিয়ে নিই। পুরোনো অবস্থা ফেরত
// দিই যাতে পেজ ছাড়ার সময় হুবহু আগের মতো করা যায়।
const applyMeta = (key, value) => {
    const sel = selectorFor(key);
    let el = document.head.querySelector(sel);
    const created = !el;
    if (!el) {
        el = document.createElement('meta');
        if (key.startsWith('og:')) el.setAttribute('property', key);
        else el.setAttribute('name', key);
        document.head.appendChild(el);
    }
    const prev = el.getAttribute('content');
    el.setAttribute('content', value);
    return () => {
        if (created) el.remove();
        else if (prev === null) el.removeAttribute('content');
        else el.setAttribute('content', prev);
    };
};

const applyCanonical = (url) => {
    let el = document.head.querySelector('link[rel="canonical"]');
    const created = !el;
    if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', 'canonical');
        document.head.appendChild(el);
    }
    const prev = el.getAttribute('href');
    el.setAttribute('href', url);
    return () => {
        if (created) el.remove();
        else if (prev === null) el.removeAttribute('href');
        else el.setAttribute('href', prev);
    };
};

/**
 * পেজের মেটা সেট করে; ফেরত আসা ফাংশন ডাকলে সব আগের অবস্থায় ফেরে।
 * @param {{title?:string, description?:string, image?:string, url?:string}} meta
 * @returns {() => void} পরিচ্ছন্নতার ফাংশন (useEffect cleanup এ ব্যবহারযোগ্য)
 */
export const setPageMeta = ({ title, description, image, url } = {}) => {
    const restores = [];

    if (title) {
        const prevTitle = document.title;
        document.title = title;
        restores.push(() => { document.title = prevTitle; });
        restores.push(applyMeta('og:title', title));
        restores.push(applyMeta('twitter:title', title));
    }
    if (description) {
        restores.push(applyMeta('description', description));
        restores.push(applyMeta('og:description', description));
        restores.push(applyMeta('twitter:description', description));
    }
    if (image) {
        restores.push(applyMeta('og:image', image));
        restores.push(applyMeta('twitter:image', image));
    }
    if (url) {
        restores.push(applyMeta('og:url', url));
        restores.push(applyCanonical(url));
    }

    // উল্টো ক্রমে ফেরালে একই ট্যাগে একাধিক বদল হলেও নিরাপদ
    return () => { for (let i = restores.length - 1; i >= 0; i--) restores[i](); };
};
