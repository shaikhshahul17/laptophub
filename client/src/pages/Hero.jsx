import { useEffect, useRef } from 'react'; import { Link } from 'react-router-dom';
import Carousel from 'bootstrap/js/dist/carousel'; import { money, GIFT_MIN } from '../api';

// Edit the slides and highlights here. A "to" that starts with # scrolls down the home page; any other value opens that page.
const SLIDES = [
  { icon: 'bi-gift', tag: 'Free gift', title: `Free mouse or bag on orders above ${money(GIFT_MIN)}`, text: 'Add a premium laptop to your cart and your gift is included at checkout.', to: '#laptops', cta: 'Shop laptops', cls: 'slide-a' },
  { icon: 'bi-credit-card-2-front', tag: 'Easy EMI', title: 'Pay in easy monthly EMIs', text: 'Pick 3 to 24 months on any laptop page and see your monthly amount.', to: '#laptops', cta: 'See laptops', cls: 'slide-b' },
  { icon: 'bi-patch-check', tag: 'Trusted sellers', title: 'Verified dealers, genuine warranty', text: 'Every seller is approved before their laptops go live. Want to sell here?', to: '/login', cta: 'Sell on LaptopHub', cls: 'slide-c' },
];
const HIGHLIGHTS = [
  ['bi-shield-check', 'Genuine warranty', 'Official brand warranty and GST invoice'], ['bi-truck', 'Tracked delivery', 'Follow your order to your door'],
  ['bi-arrow-return-left', '7-day returns', 'On eligible items'], ['bi-headset', 'Support', 'Help when you need it'],
];
function Cta({ to, children }) {
  const cls = 'btn btn-light fw-semibold mt-2';
  return to.startsWith('#') ? <a href={to} className={cls}>{children}</a> : <Link to={to} className={cls}>{children}</Link>;
}

export default function Hero({ items = [] }) {
  const ref = useRef(null);
  useEffect(() => { // Bootstrap carousel, paused on hover and still for people who prefer reduced motion
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const c = new Carousel(ref.current, { interval: 4500, ride: calm ? false : 'carousel', pause: 'hover' });
    return () => c.dispose();
  }, []);
  const deal = items.length ? items[Math.floor(Date.now() / 86400000) % items.length] : null; // changes every day
  const others = items.filter((p) => p.id !== deal?.id);
  const top = others.filter((p) => p.reviews > 0).sort((a, b) => b.rating - a.rating)[0];
  const cheapest = [...others].sort((a, b) => Number(a.price) - Number(b.price))[0];
  const second = top ? ['Top rated', top] : cheapest ? ['Best price', cheapest] : null; // the second card is never empty
  const picks = [deal && ['Deal of the day', deal], second].filter(Boolean);

  return (<section className="mb-3">
    <div className="row g-3">
      <div className={picks.length ? 'col-lg-8' : 'col-12'}>
        <div id="homeCarousel" ref={ref} className="carousel slide carousel-fade" aria-label="Highlights">
          <div className="carousel-indicators">{SLIDES.map((s, i) => (
            <button key={s.tag} type="button" data-bs-target="#homeCarousel" data-bs-slide-to={i} className={i === 0 ? 'active' : ''} aria-label={`Slide ${i + 1}`} />))}</div>
          <div className="carousel-inner rounded-4">{SLIDES.map((s, i) => (
            <div key={s.tag} className={`carousel-item ${i === 0 ? 'active' : ''}`}><div className={`hero-slide ${s.cls}`}>
              <div><span className="slide-tag">{s.tag}</span><h2 className="mt-2">{s.title}</h2><p className="mb-1 opacity-75">{s.text}</p><Cta to={s.to}>{s.cta}</Cta></div>
              <i className={`bi ${s.icon} big-icon d-none d-sm-block`} aria-hidden="true" /></div></div>))}</div>
        </div>
      </div>
      {picks.length > 0 && <div className="col-lg-4 d-flex flex-column gap-3 deal-col">{picks.map(([label, p]) => (
        <Link key={label} to={`/product/${p.id}`} className="card deal-card text-reset text-decoration-none flex-fill">
          <div className="d-flex gap-3 align-items-center p-2 h-100">
            {p.image_url ? <img src={p.image_url} alt="" className="deal-img" /> : <div className="deal-img d-flex align-items-center justify-content-center"><i className="bi bi-laptop fs-3" aria-hidden="true" /></div>}
            <div style={{ minWidth: 0 }}><span className="deal-tag">{label}</span><div className="fw-semibold text-truncate mt-1">{p.name}</div>
              <div><strong>{money(p.price)}</strong>{Number(p.price) >= GIFT_MIN && <span className="small text-success ms-2">Free gift</span>}</div>
              <div className="small brand-link">View deal <i className="bi bi-arrow-right" aria-hidden="true" /></div></div></div></Link>))}</div>}
    </div>
    <div className="row g-2 mt-1 highlight-row">{HIGHLIGHTS.map(([icon, title, text]) => (
      <div key={title} className="col-6 col-lg-3"><div className="highlight d-flex align-items-center gap-2">
        <i className={`bi ${icon}`} aria-hidden="true" /><div><div className="fw-semibold small">{title}</div><div className="small text-body-secondary d-none d-md-block">{text}</div></div></div></div>))}</div>
  </section>);
}