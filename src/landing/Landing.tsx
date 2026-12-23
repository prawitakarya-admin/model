import { useEffect, useRef, useState } from 'react';
import { COPY, CONTACT, type Lang } from '../i18n';
import { prefetchShowroom } from '../router';
import './landing.css';

const WORLDS = [
  { id: 'office', en: 'Grade-A Office Lobby', idn: 'Lobi Kantor Grade-A', model: 'M300 · MRL' },
  { id: 'hospital', en: 'Hospital Bed-Lift Wing', idn: 'Sayap Lift Ranjang RS', model: 'M670 · Mini-MR' },
  { id: 'hotel', en: 'Boutique Hotel Foyer', idn: 'Foyer Hotel Butik', model: 'M670 · walnut' },
  { id: 'mall', en: 'Retail Atrium', idn: 'Atrium Ritel', model: 'FES-302 · atrium' },
  { id: 'transit', en: 'Metro Concourse', idn: 'Konkurs Stasiun', model: 'FEH20 · FEW' },
  { id: 'cargo', en: 'Logistics Loading Bay', idn: 'Area Bongkar Muat', model: 'A100 · freight' },
] as const;

const TECH_LINKS: Record<string, string> = {
  machine: '/showroom?world=hospital&focus=xray',
  xray: '/showroom?world=office&focus=xray',
  ard: '/showroom?world=office&story=ard',
  seismic: '/showroom?world=hospital&story=seismic',
  comb: '/showroom?world=mall&focus=comb',
};

const SECTIONS = ['top', 'worlds', 'craft', 'tech', 'proof'] as const;
const FLOORS = ['G', 'L1', 'L2', 'L3', 'L4'];

function readLang(): Lang {
  try { return localStorage.getItem('pk-lang') === 'id' ? 'id' : 'en'; } catch { return 'en'; }
}

export default function Landing() {
  const [lang, setLang] = useState<Lang>(readLang);
  const [floor, setFloor] = useState(0);
  const t = COPY[lang];
  const prefetch = () => void prefetchShowroom();
  const refs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => { document.documentElement.lang = lang; try { localStorage.setItem('pk-lang', lang); } catch { /* ignore */ } }, [lang]);
  useEffect(() => {
    // lift-shaft rail: the section nearest the upper third of the viewport is the current "floor"
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setFloor(Number((e.target as HTMLElement).dataset.floor));
    }, { rootMargin: '-35% 0px -60% 0px' });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const sec = (i: number) => (el: HTMLElement | null) => { refs.current[i] = el; };

  return (
    <div className="lp">
      <header className="lp-head">
        <a className="lp-lockup" href="#top" aria-label="PT Prawita Karya × SJEC">
          <span className="lp-mark" aria-hidden>PK</span>
          <span className="lp-name"><strong>PT Prawita Karya</strong> × SJEC</span>
          <span className="lp-badge">{t.badge}</span>
        </a>
        <nav className="lp-nav" aria-label="Sections">
          {t.nav.map((n, i) => (
            <a key={n} href={`#${SECTIONS[i + 1]}`} className={floor === i + 1 ? 'on' : ''}><span className="num">0{i + 1}</span> {n}</a>
          ))}
        </nav>
        <div className="lp-tools">
          <div className="lp-lang" role="group" aria-label="Language">
            <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
            <button className={lang === 'id' ? 'on' : ''} onClick={() => setLang('id')}>ID</button>
          </div>
          <a className="lp-ext" href={CONTACT.site} target="_blank" rel="noopener">{t.mainSite} ↗</a>
          <a className="lp-cta" href="/showroom" onPointerEnter={prefetch} onFocus={prefetch}>{t.enter}</a>
        </div>
      </header>

      <aside className="lp-rail" aria-hidden>
        <div className="lp-rail-line" />
        {FLOORS.map((f, i) => (
          <a key={f} href={`#${SECTIONS[i]}`} className={`lp-rail-stop ${floor === i ? 'on' : ''}`} style={{ top: `${i * 25}%` }}><span>{f}</span></a>
        ))}
        <div className="lp-rail-car" style={{ transform: `translateY(calc(${floor} * var(--rail-h) / 4))` }} />
      </aside>

      <main>
        <section id="top" className="lp-hero" ref={sec(0)} data-floor={0}>
          <div className="lp-hero-copy">
            <p className="lp-kicker mono">PT Prawita Karya · {lang === 'en' ? 'Sole Authorized Agent of SJEC in Indonesia since 2006' : 'Agen Tunggal Resmi SJEC di Indonesia sejak 2006'}</p>
            <h1>{t.heroTitle}</h1>
            <p className="lp-lede">{t.heroPitch}</p>
            <div className="lp-ctas">
              <a className="lp-cta big" href="#worlds" onPointerEnter={prefetch}>{t.ctaWorlds}</a>
              <a className="lp-ghost big" href="/showroom?kiosk=1" onPointerEnter={prefetch}>▶ {t.ctaTour}</a>
            </div>
          </div>
          <figure className="lp-hero-fig">
            <a href="/showroom?world=office" onPointerEnter={prefetch} aria-label={t.enter}>
              <img src="/images/worlds/hero.webp" alt={t.heroCaption} width={1600} height={1000} fetchPriority="high" />
            </a>
            <figcaption className="mono">{t.heroCaption}</figcaption>
          </figure>
        </section>

        <div className="lp-ribbon" role="list">
          {t.proof.map(([n, l]) => (
            <div key={l} role="listitem"><span className="num">{n}</span><span>{l}</span></div>
          ))}
        </div>

        <section id="worlds" className="lp-sec" ref={sec(1)} data-floor={1}>
          <div className="lp-sec-head">
            <p className="lp-kicker mono">{t.worldsKicker}</p>
            <h2>{t.worldsTitle}</h2>
            <p className="lp-lede">{t.worldsLede}</p>
          </div>
          <div className="lp-worlds">
            {WORLDS.map((w, i) => (
              <a key={w.id} className="lp-world" href={`/showroom?world=${w.id}`} onPointerEnter={prefetch} onFocus={prefetch}>
                <div className="lp-world-img"><img src={`/images/worlds/${w.id}.webp`} alt="" loading="lazy" width={1600} height={1000} /></div>
                <div className="lp-world-meta">
                  <span className="num">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <h3>{lang === 'en' ? w.en : w.idn}</h3>
                    <p className="mono">{w.model}</p>
                  </div>
                  <span className="lp-arrow">{t.open} →</span>
                </div>
              </a>
            ))}
          </div>
        </section>

        <section id="craft" className="lp-sec" ref={sec(2)} data-floor={2}>
          <div className="lp-sec-head">
            <p className="lp-kicker mono">{t.craftKicker}</p>
            <h2>{t.craftTitle}</h2>
            <p className="lp-lede">{t.craftLede}</p>
          </div>
          <ol className="lp-steps">
            {t.steps.map(([n, h, p]) => (
              <li key={n}>
                <span className="num">{n}</span>
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
          <div className="lp-craft-photos">
            <figure><img src="/images/pk/scaffolds.webp" alt="" loading="lazy" width={900} height={1220} /><figcaption className="mono">{lang === 'en' ? 'Installation scaffolding' : 'Perancah instalasi'}</figcaption></figure>
            <figure><img src="/images/pk/metallic-lift-panel.webp" alt="" loading="lazy" width={900} height={1220} /><figcaption className="mono">{lang === 'en' ? 'Hairline stainless landing doors' : 'Pintu lift stainless hairline'}</figcaption></figure>
            <figure className="wide"><img src="/images/pk/long-travelator.webp" alt="" loading="lazy" width={1600} height={750} /><figcaption className="mono">{lang === 'en' ? 'Moving walk, engineered to the concourse' : 'Moving walk, direkayasa untuk konkurs'}</figcaption></figure>
          </div>
        </section>

        <section id="tech" className="lp-sec" ref={sec(3)} data-floor={3}>
          <div className="lp-sec-head">
            <p className="lp-kicker mono">{t.techKicker}</p>
            <h2>{t.techTitle}</h2>
          </div>
          <div className="lp-tech">
            {t.tech.map(([h, p, link]) => (
              <a key={h} className="lp-tech-card" href={TECH_LINKS[link]} onPointerEnter={prefetch}>
                <h3>{h}</h3>
                <p>{p}</p>
                <span className="lp-live mono">● {t.liveDemo} →</span>
              </a>
            ))}
          </div>
        </section>

        <section id="proof" className="lp-sec" ref={sec(4)} data-floor={4}>
          <div className="lp-sec-head">
            <p className="lp-kicker mono">{t.proofKicker}</p>
            <h2>{t.proofTitle}</h2>
          </div>
          <div className="lp-proof">
            <div className="lp-tier">
              <h3>{t.indoTitle}</h3>
              <p className="lp-lede small">{t.indoLede}</p>
              <div className="lp-photos">
                <figure><img src="/images/pk/halim-station-elevator.webp" alt="KCIC Halim Station" loading="lazy" width={1600} height={900} /><figcaption className="mono">KCIC Halim Station</figcaption></figure>
                <figure><img src="/images/pk/halim-station-escalator.webp" alt="KCIC Halim Station" loading="lazy" width={900} height={1220} /><figcaption className="mono">KCIC Halim Station</figcaption></figure>
                <figure><img src="/images/pk/mall-artha-gading.webp" alt="Mall Artha Gading" loading="lazy" width={1600} height={900} /><figcaption className="mono">Mall Artha Gading</figcaption></figure>
              </div>
              <ul className="lp-refs">{t.indo.map((r) => <li key={r}>{r}</li>)}</ul>
              <div className="lp-stats">{t.indoStats.map(([n, l]) => <div key={l}><span className="num">{n}</span><span>{l}</span></div>)}</div>
            </div>
            <div className="lp-tier">
              <h3>{t.globalTitle}</h3>
              <p className="lp-lede small">{t.globalLede}</p>
              <ul className="lp-refs big">{t.global.map((r) => <li key={r}>{r}</li>)}</ul>
              <p className="lp-certs mono">{t.certs}</p>
              <p className="lp-certs mono">{t.localCerts}</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div>
          <strong>PT Prawita Karya</strong>
          <p>{t.hq}</p>
        </div>
        <div className="lp-contacts">
          <a href={CONTACT.whatsappLink} target="_blank" rel="noopener"><span className="mono">WhatsApp</span> {CONTACT.whatsapp}</a>
          <a href={CONTACT.telLink}><span className="mono">Tel</span> {CONTACT.tel}</a>
          <span><span className="mono">Fax</span> {CONTACT.fax}</span>
          <a href={CONTACT.site} target="_blank" rel="noopener">{CONTACT.siteLabel} ↗</a>
        </div>
        <div className="lp-foot-end">
          <a className="lp-kiosk mono" href="/showroom?kiosk=1">{t.kiosk} ↗</a>
          <p className="lp-disclaimer">{t.disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
