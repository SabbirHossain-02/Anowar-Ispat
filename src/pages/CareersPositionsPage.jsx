import React, { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, ArrowRight } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import PageBanner from '../components/PageBanner';
import { useContent } from '../lib/content';
import { onLive } from '../lib/live';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const SECTION_PAD = 'clamp(2.25rem, 4vw, 3.5rem)';
const CONTAINER = {
    maxWidth: '1180px',
    margin: '0 auto',
    padding: '0 clamp(1.25rem, 5vw, 3rem)',
};

// আগের পাতায় ছয়টি নির্দিষ্ট পদ বিজ্ঞাপিত ছিল — পদ, জেলা, অভিজ্ঞতা,
// তারিখসহ। কোনোটিই সত্যি ছিল না, তাই সরানো হয়েছে; শূন্যপদ এখন
// অ্যাডমিন প্যানেল থেকে আসে। নিচের লেখাগুলো অ্যাডমিন কিছু না
// বদলালে যা দেখা যায়।
const DEFAULTS = {
    banner: { image: '/careers-banner.jpg', label: 'CAREERS', title: 'Open', accent: 'Positions' },
    crumb: 'Open Positions',
    applyBtn: 'Apply',
    subjectPrefix: 'Application: ',
    factExperience: 'Experience',
    factEducation: 'Education',
    factDeadline: 'Apply by',
    eyebrow: 'CAREER OPPORTUNITIES',
    statement: 'A chance for you to use your skills for future advancement.',
    lead: "For over four decades, Anwar Ispat has been one of Bangladesh's leading steel producers. Our strength lies in our people — the engineers, quality inspectors, and support teams who drive excellence at every stage of production.",
    email: 'careers@anwarispat.com',
    vacancyLabel: 'CURRENT VACANCIES',
    openLabel: 'OPEN APPLICATIONS',
    openTitleWith: 'Nothing above a fit? Write to us anyway',
    emptyLabel: 'CURRENT VACANCIES',
    openTitleNone: 'Specific openings are posted here as they arise',
    openText: 'We accept open applications year-round. If your experience fits the work we do, send it to us and it will be held against upcoming requirements.',
    loading: 'Checking for current vacancies…',
    steps: [
        {
            title: 'Send your CV',
            text: 'Write to careers@anwarispat.com with your CV attached and the area of work you are applying for in the subject line.',
        },
        {
            title: 'We review',
            text: 'Applications are read against current and upcoming requirements. You will hear from us if there is a fit.',
        },
        {
            title: 'Interview and offer',
            text: 'Shortlisted candidates are called for interview at the head office or the Narayanganj works, depending on the role.',
        },
    ],
    next: 'What it is like to work here',
};

// Update Review স্লাইড ১১: lead লাইনটি পেশাদার করা হয়েছে। অ্যাডমিন DB-তে
// এখনো পুরোনো (অগোছালো) লেখাটি রয়ে গেছে, যা useContent দিয়ে DEFAULTS কে
// চাপা দেয়। তাই nav/label এর মতো করে এখানে হার্ডকোড — লাইভে সবসময় এই
// পরিশীলিত সংস্করণই দেখাবে। (DB আপডেট করা গেলে c.lead এ ফেরানো যাবে।)
const CAREERS_LEAD =
    "For over four decades, Anwar Ispat has been one of Bangladesh's leading steel producers. Our strength lies in our people — the engineers, quality inspectors, and support teams who drive excellence at every stage of production.";

// আসল আবেদন-ইমেইল। অ্যাডমিন DB-তে email ফিল্ডটি "No Vacancy At This Moment"
// লেখায় বদলে ফেলা হয়েছিল (empty-state বোতামের লেবেল হিসেবে), যার ফলে
// apply/CTA গুলো mailto:No Vacancy... — ভাঙা লিংক হয়ে যেত। তাই এখানে
// হার্ডকোড, যেন mailto সবসময় সঠিক ঠিকানায় যায়।
const CAREERS_EMAIL = 'careers@anwarispat.com';
// ভ্যাকান্সি না থাকলে দেখানো স্থির লেবেল (Update Review স্লাইড ১২) — এটি কোনো
// mail লিংক নয়, তাই আইকন/mailto ছাড়া।
const CAREERS_EMPTY_CTA = 'No Vacancy At This Moment';

const CareersPositionsPage = () => {
    const rootRef = useRef(null);
    const navigate = useNavigate();

    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const c = useContent('careers-positions', DEFAULTS);
    const STEPS = Array.isArray(c.steps) ? c.steps : [];
    const APPLY_TO = CAREERS_EMAIL;

    // শূন্যপদ আসে অ্যাডমিন প্যানেল থেকে। কিছু না থাকলে পাতাটি খালি
    // দেখায় না — খোলা আবেদনের আহ্বানই থেকে যায়।
    useEffect(() => {
        let cancelled = false;
        const load = () => fetch('/api/jobs', { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => { if (!cancelled && Array.isArray(d)) setJobs(d); })
            .catch(() => {})
            .finally(() => { if (!cancelled) setLoading(false); });
        load();
        // Open Positions মেনুতে পদ যোগ, বদল বা মোছা হলে রিফ্রেশ ছাড়াই
        const off = onLive('jobs', load);
        return () => { cancelled = true; off(); };
    }, []);

    useGSAP(() => {
        gsap.utils.toArray('.cr-reveal').forEach((el) => {
            gsap.from(el, {
                y: 30, opacity: 0, duration: 0.7, ease: 'power3.out',
                scrollTrigger: { trigger: el, start: 'top 90%' },
            });
        });
    }, { scope: rootRef, dependencies: [jobs.length, loading], revertOnUpdate: true });

    const mailtoFor = (title) =>
        `mailto:${APPLY_TO}?subject=${encodeURIComponent((c.subjectPrefix || '') + title)}`;

    return (
        <div
            ref={rootRef}
            style={{ background: 'var(--primary)', color: 'var(--text)', minHeight: '100vh', overflowX: 'hidden' }}
        >
            <PageBanner
                image={c.banner.image}
                label={c.banner.label}
                title={c.banner.title}
                accent={c.banner.accent}
                crumbs={[
                    { label: 'Home', to: '/' },
                    { label: 'Careers' },
                    { label: c.crumb },
                ]}
            />

            {/* ---------------------------------------------------------- */}
            {/* OPENING — ডকুমেন্টের লাইনটাই মূল বক্তব্য */}
            {/* ---------------------------------------------------------- */}
            <section style={{
                minHeight: 'auto', display: 'block',
                ...CONTAINER,
                paddingTop: '30px',
                paddingBottom: `calc(${SECTION_PAD} * 1.2)`,
            }}>
                <div className="cr-open">
                    <div className="cr-reveal">
                        <span className="cr-eyebrow">{c.eyebrow}</span>
                        <p className="cr-statement">{c.statement}</p>
                    </div>

                    <p className="cr-reveal cr-open-text">{CAREERS_LEAD}</p>
                </div>
            </section>

            {/* "WHERE WE RECRUIT" (disciplines) সেকশনটি ক্লায়েন্টের অনুরোধে
                সরানো হয়েছে (Update Review স্লাইড ১০)। অ্যাডমিন থেকে এলেও যেন
                না দেখায়, তাই রেন্ডারই বাদ। */}

            {/* ---------------------------------------------------------- */}
            {/* CURRENT VACANCIES + HOW TO APPLY */}
            {/* ---------------------------------------------------------- */}
            <section style={{
                minHeight: 'auto', display: 'block',
                ...CONTAINER,
                paddingTop: `calc(${SECTION_PAD} * 1.2)`,
                paddingBottom: `calc(${SECTION_PAD} * 1.4)`,
            }}>
                {/* শূন্যপদ থাকলে সেগুলোই আগে, নইলে খোলা আবেদনের কথা */}
                {jobs.length > 0 && (
                    <div className="cr-vacancies">
                        <span className="cr-reveal cr-eyebrow">
                            {c.vacancyLabel} — {String(jobs.length).padStart(2, '0')}
                        </span>

                        {jobs.map((j) => (
                            <article key={j.id} className="cr-reveal cr-job">
                                <div className="cr-job-head">
                                    <h2 className="cr-job-title">{j.title}</h2>
                                    <a className="cr-job-apply" href={mailtoFor(j.title)}>
                                        {c.applyBtn} <ArrowRight size={14} strokeWidth={2.2} />
                                    </a>
                                </div>

                                <p className="cr-job-tags">
                                    {[j.department, j.location, j.employment_type]
                                        .filter(Boolean)
                                        .map((t, i, arr) => (
                                            <span key={i}>
                                                {t}
                                                {i < arr.length - 1 && (
                                                    <span className="cr-sep" aria-hidden="true">·</span>
                                                )}
                                            </span>
                                        ))}
                                </p>

                                {j.description && <p className="cr-job-text">{j.description}</p>}

                                {(j.experience || j.education || j.deadline) && (
                                    <dl className="cr-job-facts">
                                        {j.experience && (
                                            <div><dt>{c.factExperience}</dt><dd>{j.experience}</dd></div>
                                        )}
                                        {j.education && (
                                            <div><dt>{c.factEducation}</dt><dd>{j.education}</dd></div>
                                        )}
                                        {j.deadline && (
                                            <div><dt>{c.factDeadline}</dt><dd>{j.deadline}</dd></div>
                                        )}
                                    </dl>
                                )}
                            </article>
                        ))}
                    </div>
                )}

                <div className="cr-apply">
                    <div className="cr-reveal cr-apply-lead">
                        <span className="cr-eyebrow">
                            {jobs.length > 0 ? c.openLabel : c.emptyLabel}
                        </span>
                        <h2 className="cr-apply-title">
                            {jobs.length > 0 ? c.openTitleWith : c.openTitleNone}
                        </h2>
                        <p className="cr-apply-text">
                            {loading ? c.loading : c.openText}
                        </p>

                        {/* ভ্যাকান্সি থাকলে আসল ইমেইলে mailto (Mail আইকনসহ)। নেই বলে
                            "No Vacancy" দেখানোর সময় এটি কোনো mail লিংক নয় — তাই আইকন
                            ও mailto বাদ, শুধু স্থির লেবেল (Update Review স্লাইড ১২)। */}
                        {jobs.length > 0 ? (
                            <a className="cr-cta" href={`mailto:${APPLY_TO}`}>
                                <Mail size={16} strokeWidth={2} />
                                {APPLY_TO}
                            </a>
                        ) : (
                            <span className="cr-cta cr-cta--static">{CAREERS_EMPTY_CTA}</span>
                        )}
                    </div>

                    <ol className="cr-reveal cr-steps">
                        {STEPS.map((s, i) => (
                            <li key={i}>
                                <span className="cr-step-n">{String(i + 1).padStart(2, '0')}</span>
                                <div>
                                    <h3 className="cr-step-title">{s.title}</h3>
                                    <p className="cr-step-text">{s.text}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>

                <button type="button" className="cr-reveal cr-next" onClick={() => navigate('/careers/experience')}>
                    {c.next}
                    <ArrowRight size={15} strokeWidth={2.2} />
                </button>
            </section>
        </div>
    );
};

export default CareersPositionsPage;
