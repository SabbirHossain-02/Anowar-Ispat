import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

/**
 * ভেতরের পেজগুলোর হেডার ব্যানার।
 *
 * ব্যানারটা স্থির — পেজ খোলার সাথে সাথে ছবি জুম/খোলার কোনো অ্যানিমেশন নেই।
 * আগে ছবিটি scale 1.22 → 1 এবং clip-path দিয়ে খুলত; ক্লায়েন্টের কাছে এটি
 * "ছবি নিজে নিজে বদলাচ্ছে" মনে হতো, তাই অ্যানিমেশন সরিয়ে স্থির রাখা হয়েছে।
 *
 * crumbs: [{ label, to }] — শেষটির `to` না দিলে সেটি বর্তমান পেজ হিসেবে দেখায়
 */
const PageBanner = ({ image, label, title, accent, crumbs = [] }) => {
    const [isMobile, setIsMobile] = useState(false);
    // নেভবার fixed এবং তার উচ্চতা স্ক্রিন অনুযায়ী বদলায়, তাই মেপে নিই
    const [navH, setNavH] = useState(96);

    useEffect(() => {
        const measure = () => {
            setIsMobile(window.innerWidth < 900);
            const nav = document.querySelector('.navbar');
            if (nav) setNavH(nav.offsetHeight);
        };
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, []);

    return (
        <>
            <section
                style={{
                    minHeight: 'auto',
                    display: 'block',
                    position: 'relative',
                    // নেভবারের ঠিক নিচ থেকে শুরু। ভিউপোর্টের পুরোটা না নিয়ে
                    // নিচে কিছুটা ছেড়ে রাখি, যাতে ব্রেডক্রাম্বটুকু চোখে পড়ে।
                    marginTop: `${navH}px`,
                    height: `max(420px, calc(100vh - ${navH}px - 104px))`,
                    overflow: 'hidden',
                    padding: 0,
                    // ছবি লোড হওয়ার আগে বা না থাকলেও যেন ফাঁকা সাদা না দেখায়
                    background: 'linear-gradient(140deg, #1b2733 0%, #0d1319 60%, #1a0e11 100%)',
                }}
            >
                <img
                    src={image}
                    alt={typeof title === 'string' ? title : ''}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    style={{
                        position: 'absolute', inset: 0, width: '100%', height: '100%',
                        objectFit: 'cover',
                    }}
                />

                {/* ছবির উজ্জ্বল অংশে সাদা লেখাও পড়া যায় না, তাই দুই স্তরের আবরণ */}
                <div style={{
                    position: 'absolute', inset: 0,
                    background: 'linear-gradient(90deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.74) 32%, rgba(0,0,0,0.42) 62%, rgba(0,0,0,0.15) 100%)',
                }} />
                <div style={{
                    position: 'absolute', inset: 0,
                    background: 'linear-gradient(to top, rgba(0,0,0,0.55) 0%, transparent 45%)',
                }} />

                <div style={{
                    position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
                    justifyContent: 'center', padding: isMobile ? '0 8%' : '0 9%',
                }}>
                    <span className="pb-line ab-hero-label" style={{
                        fontFamily: 'var(--font-main)', fontSize: '0.8rem', fontWeight: 700,
                        letterSpacing: '0.32em', marginBottom: '1.1rem',
                    }}>
                        {label}
                    </span>
                    <h1 className="pb-line ab-hero-title" style={{
                        fontFamily: 'var(--font-heading)', fontSize: 'clamp(2.2rem, 5.4vw, 4.6rem)',
                        lineHeight: 1.05, fontWeight: 800, letterSpacing: '0.01em',
                        margin: 0, maxWidth: '13ch',
                    }}>
                        {title}
                        {accent && <> <span className="ab-accent">{accent}</span></>}
                    </h1>
                </div>
            </section>

            {crumbs.length > 0 && (
                <div style={{
                    maxWidth: '1180px', margin: '0 auto',
                    padding: '1.15rem clamp(1.25rem, 5vw, 3rem) 0',
                }}>
                    <nav style={{
                        display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap',
                        fontSize: '0.82rem', color: 'var(--subtext)',
                        paddingBottom: '0.9rem', borderBottom: '1px solid var(--glass-border)',
                    }}>
                        {crumbs.map((c, i) => (
                            <React.Fragment key={c.label}>
                                {i > 0 && <span style={{ opacity: 0.5 }}>&gt;</span>}
                                {c.to
                                    ? <Link to={c.to} style={{ color: 'var(--subtext)', textDecoration: 'none' }}>{c.label}</Link>
                                    : <span style={{ color: 'var(--text)' }}>{c.label}</span>}
                            </React.Fragment>
                        ))}
                    </nav>
                </div>
            )}
        </>
    );
};

export default PageBanner;
