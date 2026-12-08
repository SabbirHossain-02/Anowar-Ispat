import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import gsap from 'gsap';
import { useContent } from '../lib/content';

// অ্যাডমিন কিছু না বদলালে এগুলোই দেখা যায়
const DEFAULTS = {
    title: 'REQUEST A',
    accent: 'QUOTATION',
    sub: 'Submit your requirements for an exact estimation.',
    step1: 'Product Information',
    step2: 'Contact Information',
    products: [
        { value: 'Anwars 500CWR', label: 'Anwars 500CWR TMT Rebar' },
        { value: 'Anwars 500DWR', label: 'Anwars 500DWR High-Tensile' },
        { value: 'Anwars 420DWR', label: 'Anwars 420DWR Rebar' },
        { value: 'Other', label: 'Other Product' },
    ],
    labels: [
        'PRODUCT NAME', 'SIZE (MM)', 'QUANTITY (TON)', 'QUANTITY (PCS)',
        'ADDITIONAL PRODUCTS', 'BUSINESS NAME', 'FULL NAME *', 'EMAIL ADDRESS',
        'MOBILE NUMBER *', 'ADDRESS', 'POLICE STATION', 'SELECT DISTRICT', 'MESSAGE',
    ],
    submit: 'SUBMIT QUOTATION REQUEST',
    ok: 'QUOTATION SUBMITTED SUCCESSFULLY — We will contact you shortly.',
    missing: 'Full Name and Mobile Number are required.',
    failed: 'Submission failed. Please try again.',
};

// বাংলাদেশের ৮ বিভাগ ও তাদের জেলা। আগে একটিই ড্রপডাউন ছিল যেখানে বিভাগ
// দেখানো হতো অথচ লেবেলে ছিল "SELECT DIVISION" আর placeholder-এ "Select District"
// — এই গরমিলই ক্লায়েন্ট রিভিউতে (Phase 2) ধরা পড়ে। এখন বিভাগ ও জেলা আলাদা:
// বিভাগ বাছলে সেই বিভাগের জেলাগুলো আসে (cascading)। জেলা থেকেই বিভাগ জানা
// যায় বলে DB-র বিদ্যমান `district` কলামেই নির্দিষ্ট জেলাটি জমা হয় — ব্যাকএন্ড
// বদলানোর দরকার নেই।
const DISTRICTS = {
    Dhaka: ['Dhaka', 'Faridpur', 'Gazipur', 'Gopalganj', 'Kishoreganj', 'Madaripur', 'Manikganj', 'Munshiganj', 'Narayanganj', 'Narsingdi', 'Rajbari', 'Shariatpur', 'Tangail'],
    Chattogram: ['Bandarban', 'Brahmanbaria', 'Chandpur', 'Chattogram', "Cox's Bazar", 'Cumilla', 'Feni', 'Khagrachhari', 'Lakshmipur', 'Noakhali', 'Rangamati'],
    Rajshahi: ['Bogura', 'Chapainawabganj', 'Joypurhat', 'Naogaon', 'Natore', 'Pabna', 'Rajshahi', 'Sirajganj'],
    Khulna: ['Bagerhat', 'Chuadanga', 'Jashore', 'Jhenaidah', 'Khulna', 'Kushtia', 'Magura', 'Meherpur', 'Narail', 'Satkhira'],
    Barishal: ['Barguna', 'Barishal', 'Bhola', 'Jhalokati', 'Patuakhali', 'Pirojpur'],
    Sylhet: ['Habiganj', 'Moulvibazar', 'Sunamganj', 'Sylhet'],
    Rangpur: ['Dinajpur', 'Gaibandha', 'Kurigram', 'Lalmonirhat', 'Nilphamari', 'Panchagarh', 'Rangpur', 'Thakurgaon'],
    Mymensingh: ['Jamalpur', 'Mymensingh', 'Netrokona', 'Sherpur'],
};
const DIVISIONS = Object.keys(DISTRICTS);

const QuoteModal = ({ isOpen, onClose, preset }) => {
    const modalRef = useRef(null);
    const contentRef = useRef(null);
    const gridLinesRef = useRef([]);
    const textStaggerRef = useRef([]);

    const c = useContent('quote-modal', DEFAULTS);
    // লাইন মুছে ফেললে বা কম লাইন থাকলে কোডের নামটাই ফিরে আসে
    const lb = (i) => (Array.isArray(c.labels) && c.labels[i]) || DEFAULTS.labels[i];
    const [selectedProduct, setSelectedProduct] = useState("Anwars 500CWR");
    const [sizeMM, setSizeMM] = useState("");
    const [quantityTon, setQuantityTon] = useState("");
    // ক্লায়েন্ট রিভিউ (Phase 2): QUANTITY (PCS) আর ADDITIONAL PRODUCTS বক্স বাদ।
    // তবে ব্যাকএন্ড ও অ্যাডমিন প্যানেল এই দুটি কী এখনও আশা করে, তাই payload-এ
    // খালি মান পাঠানো হয় — API-র গঠন অপরিবর্তিত থাকে, কিছু ভাঙে না।
    const [businessName, setBusinessName] = useState("");
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [mobile, setMobile] = useState("");
    const [address, setAddress] = useState("");
    const [policeStation, setPoliceStation] = useState("");
    const [division, setDivision] = useState("");
    const [district, setDistrict] = useState("");
    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [submitStatus, setSubmitStatus] = useState(null); // 'success' | 'error' | null

    // সাইজ চার্ট বা প্রোডাক্ট কার্ড থেকে খোলা হলে সেই গ্রেড ও সাইজ
    // আগে থেকেই বাছা থাকে — ব্যবহারকারীকে আবার খুঁজতে হয় না
    useEffect(() => {
        if (!isOpen || !preset) return;
        if (preset.product) setSelectedProduct(preset.product);
        if (preset.size) setSizeMM(String(preset.size));
    }, [isOpen, preset]);

    useEffect(() => {
        if (!modalRef.current) return;
        if (isOpen) {
            window.dispatchEvent(new CustomEvent('lenis-stop'));
            gsap.set(modalRef.current, { display: 'flex' });
            gsap.set(contentRef.current, { y: -50, opacity: 0 });
            gsap.set(gridLinesRef.current, { scaleX: 0, scaleY: 0 });
            gsap.set(textStaggerRef.current, { opacity: 0, y: 20 });
            const tl = gsap.timeline();
            tl.to(modalRef.current, { background: 'rgba(11,11,11,0.95)', backdropFilter: 'blur(20px)', duration: 0.5, ease: 'power2.out' })
              .to(contentRef.current, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out' }, '-=0.3');
            tl.to(gridLinesRef.current, { scaleX: 1, scaleY: 1, duration: 0.6, stagger: 0.1, ease: 'power4.inOut', transformOrigin: 'left top' }, '-=0.2');
            tl.to(textStaggerRef.current, { opacity: 1, y: 0, duration: 0.4, stagger: 0.03, ease: 'back.out(1.2)' }, '-=0.3');
        } else {
            window.dispatchEvent(new CustomEvent('lenis-start'));
            gsap.to(modalRef.current, {
                background: 'transparent', backdropFilter: 'blur(0px)', duration: 0.4, ease: 'power2.in',
                onComplete: () => gsap.set(modalRef.current, { display: 'none' })
            });
            gsap.to(contentRef.current, { y: -50, opacity: 0, duration: 0.3, ease: 'power2.in' });
            gsap.to(gridLinesRef.current, { scaleX: 0, scaleY: 0, duration: 0.2 });
            gsap.to(textStaggerRef.current, { opacity: 0, duration: 0.2 });
        }
    }, [isOpen]);

    const addToRefs = (el, refArray) => {
        if (el && !refArray.current.includes(el)) refArray.current.push(el);
    };

    const resetForm = () => {
        setSelectedProduct("Anwars 500CWR");
        setSizeMM(""); setQuantityTon("");
        setBusinessName(""); setFullName("");
        setEmail(""); setMobile(""); setAddress("");
        setPoliceStation(""); setDivision(""); setDistrict(""); setMessage("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!fullName.trim() || !mobile.trim()) {
            setSubmitStatus('error');
            setTimeout(() => setSubmitStatus(null), 3000);
            return;
        }
        setSubmitting(true);
        setSubmitStatus(null);
        try {
            const res = await fetch('/api/quotations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    product_name: selectedProduct,
                    size_mm: sizeMM,
                    quantity_ton: quantityTon || null,
                    // Phase 2-এ UI থেকে বাদ; গঠন ঠিক রাখতে খালি মান পাঠানো হয়
                    quantity_pcs: null,
                    additional_products: '',
                    business_name: businessName,
                    full_name: fullName,
                    email, mobile, address,
                    police_station: policeStation,
                    // division কলাম DB-তে নেই, ব্যাকএন্ড অজানা ফিল্ড উপেক্ষা করে —
                    // পাঠানো নিরাপদ, ভবিষ্যতে কলাম যোগ হলে এমনিতেই জমা হবে
                    division: division || null,
                    district, message,
                }),
            });
            if (res.ok) {
                setSubmitStatus('success');
                resetForm();
                setTimeout(() => { setSubmitStatus(null); onClose(); }, 2500);
            } else {
                setSubmitStatus('error');
                setTimeout(() => setSubmitStatus(null), 3000);
            }
        } catch {
            setSubmitStatus('error');
            setTimeout(() => setSubmitStatus(null), 3000);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div ref={modalRef} className="contact-modal" style={{ zIndex: 3000, overflowY: 'auto' }} data-lenis-prevent="true">
            <button onClick={onClose} className="close-modal-btn" style={{ position: 'fixed' }}>
                <X size={32} />
            </button>

            <div ref={contentRef} className="contact-content-wrapper" style={{ maxWidth: '1200px', margin: 'auto', padding: '4rem 0' }}>
                <div className="contact-header" ref={el => addToRefs(el, textStaggerRef)} style={{ marginBottom: '2rem' }}>
                    <h2 className="tech-heading" style={{ color: 'var(--text)' }}>{c.title} <span className="accent-text">{c.accent}</span></h2>
                    <p className="tech-subheading" style={{ marginBottom: '1.5rem' }}>{c.sub}</p>
                    {/* ক্যাটালগ ডাউনলোডের বোতাম ছিল — ক্লায়েন্টের রিভিউতে বাদ: এই পপ-আপের
                        একমাত্র কাজ কোটেশন পাঠানো, নিচের বোতামটিই প্রধান CTA */}

                    {submitStatus === 'success' && (
                        <div style={{ marginTop: '1rem', padding: '1rem 2rem', background: 'rgba(0,200,100,0.12)', border: '1px solid rgba(0,200,100,0.4)', borderRadius: '8px', color: '#00cc66', fontFamily: 'monospace', letterSpacing: '0.1em', fontSize: '0.9rem' }}>
                            ✓ {c.ok}
                        </div>
                    )}
                    {submitStatus === 'error' && (
                        <div style={{ marginTop: '1rem', padding: '1rem 2rem', background: 'rgba(227,24,45,0.12)', border: '1px solid rgba(227,24,45,0.4)', borderRadius: '8px', color: '#E3182D', fontFamily: 'monospace', letterSpacing: '0.1em', fontSize: '0.9rem' }}>
                            ✕ {!fullName.trim() || !mobile.trim() ? c.missing : c.failed}
                        </div>
                    )}
                </div>

                <div className="contact-grid quote-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '3rem', padding: '3rem' }}>
                    <div className="grid-line h-line" ref={el => addToRefs(el, gridLinesRef)}></div>
                    <div className="grid-line h-line bottom" ref={el => addToRefs(el, gridLinesRef)}></div>
                    <div className="grid-line v-line left" ref={el => addToRefs(el, gridLinesRef)}></div>
                    <div className="grid-line v-line center" style={{ left: '50%' }} ref={el => addToRefs(el, gridLinesRef)}></div>
                    <div className="grid-line v-line right" ref={el => addToRefs(el, gridLinesRef)}></div>

                    {/* Left Column */}
                    <div className="form-cell" style={{ paddingLeft: 0 }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', marginBottom: '1.5rem', color: 'var(--text)' }} ref={el => addToRefs(el, textStaggerRef)}>
                            01. <span className="accent-text">{c.step1}</span>
                        </h3>
                        <div className="command-form">
                            <div className="input-group" ref={el => addToRefs(el, textStaggerRef)}>
                                <label>{lb(0)}</label>
                                <select value={selectedProduct} onChange={e => setSelectedProduct(e.target.value)}
                                    style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--subtext)', padding: '0.8rem', fontFamily: 'var(--font-main)', fontSize: '0.9rem' }}>
                                    {c.products.map(pr => (
                                        <option key={pr.value} value={pr.value}>{pr.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="input-group" ref={el => addToRefs(el, textStaggerRef)}>
                                <label>{lb(1)}</label>
                                <select value={sizeMM} onChange={e => setSizeMM(e.target.value)}
                                    style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--subtext)', padding: '0.8rem', fontFamily: 'var(--font-main)', fontSize: '0.9rem' }}>
                                    <option value="">Select Size</option>
                                    {[8,10,12,16,20,22,25,28,32,40,50].map(s => <option key={s} value={s}>{s}mm</option>)}
                                </select>
                            </div>
                            <div className="input-group" ref={el => addToRefs(el, textStaggerRef)}>
                                <label>{lb(2)}</label>
                                <input type="number" placeholder="Enter Ton" value={quantityTon} onChange={e => setQuantityTon(e.target.value)} />
                            </div>
                        </div>
                    </div>

                    {/* Right Column */}
                    <div className="form-cell" style={{ paddingLeft: '2rem' }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', marginBottom: '1.5rem', color: 'var(--text)' }} ref={el => addToRefs(el, textStaggerRef)}>
                            02. <span className="accent-text">{c.step2}</span>
                        </h3>
                        <div className="command-form">
                            <div className="form-row">
                                <div className="input-group" style={{ flex: 1 }} ref={el => addToRefs(el, textStaggerRef)}>
                                    <label>{lb(5)}</label>
                                    <input type="text" placeholder="Business Name" value={businessName} onChange={e => setBusinessName(e.target.value)} />
                                </div>
                                <div className="input-group" style={{ flex: 1 }} ref={el => addToRefs(el, textStaggerRef)}>
                                    <label>{lb(6)}</label>
                                    <input type="text" placeholder="Full Name" value={fullName} onChange={e => setFullName(e.target.value)} />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="input-group" style={{ flex: 1 }} ref={el => addToRefs(el, textStaggerRef)}>
                                    <label>{lb(7)}</label>
                                    <input type="email" placeholder="Enter your email" value={email} onChange={e => setEmail(e.target.value)} />
                                </div>
                                <div className="input-group" style={{ flex: 1 }} ref={el => addToRefs(el, textStaggerRef)}>
                                    <label>{lb(8)}</label>
                                    <input type="tel" placeholder="Enter your mobile number" value={mobile} onChange={e => setMobile(e.target.value)} />
                                </div>
                            </div>
                            <div className="input-group" ref={el => addToRefs(el, textStaggerRef)}>
                                <label>{lb(9)}</label>
                                <input type="text" placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} />
                            </div>
                            <div className="form-row">
                                <div className="input-group" style={{ flex: 1 }} ref={el => addToRefs(el, textStaggerRef)}>
                                    <label>{lb(10)}</label>
                                    <input type="text" placeholder="Enter police station" value={policeStation} onChange={e => setPoliceStation(e.target.value)} />
                                </div>
                                <div className="input-group" style={{ flex: 1 }} ref={el => addToRefs(el, textStaggerRef)}>
                                    {/* লেবেল হার্ডকোড — অ্যাডমিন কনটেন্টের ভুল ওভাররাইড থেকে বাঁচাতে */}
                                    <label>SELECT DIVISION</label>
                                    <select value={division} onChange={e => { setDivision(e.target.value); setDistrict(""); }}
                                        style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--subtext)', padding: '0.8rem', fontFamily: 'var(--font-main)', fontSize: '0.9rem' }}>
                                        <option value="">Select Division</option>
                                        {DIVISIONS.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="input-group" ref={el => addToRefs(el, textStaggerRef)}>
                                {/* বিভাগ বাছার পর সেই বিভাগের জেলা দেখায় (cascading) */}
                                <label>SELECT DISTRICT</label>
                                <select value={district} onChange={e => setDistrict(e.target.value)} disabled={!division}
                                    style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--subtext)', padding: '0.8rem', fontFamily: 'var(--font-main)', fontSize: '0.9rem', opacity: division ? 1 : 0.6, cursor: division ? 'pointer' : 'not-allowed' }}>
                                    <option value="">{division ? 'Select District' : 'Select Division first'}</option>
                                    {(DISTRICTS[division] || []).map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                            <div className="input-group" ref={el => addToRefs(el, textStaggerRef)}>
                                <label>{lb(12)}</label>
                                <textarea rows="2" placeholder="Enter your message" value={message} onChange={e => setMessage(e.target.value)}></textarea>
                            </div>
                        </div>
                    </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '2rem' }} ref={el => addToRefs(el, textStaggerRef)}>
                    <button className="command-submit-btn"
                        style={{ padding: '1rem 4rem', fontSize: '1rem', opacity: submitting ? 0.6 : 1, cursor: submitting ? 'not-allowed' : 'pointer' }}
                        onClick={handleSubmit} disabled={submitting}>
                        <span className="btn-text">{submitting ? 'SUBMITTING...' : c.submit}</span>
                        <span className="shine"></span>
                    </button>
                </div>
            </div>

            <style>{`
                .quote-grid option { background-color: var(--primary); color: var(--text); }
                .form-row { display: flex; gap: 1rem; }
                @media (max-width: 900px) {
                    .quote-grid { grid-template-columns: 1fr !important; padding: 1.5rem !important; }
                    .quote-grid .form-cell { padding-left: 0 !important; margin-top: 1rem; }
                    .quote-grid .v-line.center { display: none; }
                    .form-row { flex-direction: column; gap: 0; }
                }
            `}</style>
        </div>
    );
};

export default QuoteModal;


