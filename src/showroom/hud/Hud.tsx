import { useEffect, useState, useSyncExternalStore } from 'react';
import { COPY, CONTACT } from '../../i18n';
import { useShowroom, type StoryId } from '../store';
import { WORLDS, WORLD_ORDER, type WorldId } from '../worlds';
import { cancelDirector, runStory } from '../scene/director';
import { elevatorSim } from '../scene/elevator/sim';

const ELEVATOR_WORLDS: WorldId[] = ['office', 'hospital', 'hotel', 'cargo'];

function useSim() {
  return useSyncExternalStore(
    (cb) => { const un = elevatorSim.subscribe(cb); return () => { un(); }; },
    () => `${elevatorSim.floor}|${elevatorSim.direction}`,
  );
}

export function Hud() {
  const s = useShowroom();
  const t = COPY[s.locale];
  const world = WORLDS[s.world];
  const [panelOpen, setPanelOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768);
  const simKey = useSim();
  const [floor, dir] = simKey.split('|').map(Number);
  const isElevator = world.product === 'elevator';
  const product = isElevator ? 0 : s.focus === 'walkway' ? 2 : 1;
  const model = world.elevator?.model ?? world.escalator?.model ?? '';

  useEffect(() => { document.documentElement.lang = s.locale; }, [s.locale]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (s.modal) s.set({ modal: null }); else if (s.story) cancelDirector(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s]);

  const go = (w: WorldId) => { cancelDirector(); s.setWorld(w); const u = new URL(window.location.href); u.searchParams.set('world', w); window.history.replaceState(null, '', u.toString()); };
  const pickProduct = (i: number) => {
    if (i === 0) go(isElevator ? s.world : 'office');
    if (i === 1) go('mall');
    if (i === 2) { go('transit'); setTimeout(() => useShowroom.getState().setFocus('walkway'), 50); }
  };
  const story = (id: StoryId) => { void runStory(id); };
  const share = () => {
    const msg = t.shareText(world.title[s.locale], model);
    window.open(`${CONTACT.whatsappLink}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  };

  return (
    <div className={`hud ${s.story ? 'is-story' : ''}`}>
      <header className="hud-top">
        <div className="hud-brand">
          <a className="hud-back" href="/">← {t.overview}</a>
          <span className="hud-lockup">{t.brand}</span>
        </div>
        <nav className="hud-seg" aria-label="Product">
          {t.products.map((p, i) => (
            <button key={p} className={product === i ? 'on' : ''} onClick={() => pickProduct(i)}>{p}</button>
          ))}
        </nav>
        <div className="hud-right">
          <div className="hud-pill" role="group" aria-label="Camera">
            <button className={s.cameraMode === 'walk' ? 'on' : ''} onClick={() => { cancelDirector(); s.setCameraMode('walk'); }}>{t.walk}</button>
            <button className={s.cameraMode !== 'walk' ? 'on' : ''} onClick={() => { cancelDirector(); s.setCameraMode('orbit'); }}>{t.orbit}</button>
          </div>
          <div className="hud-pill" role="group" aria-label="Language">
            <button className={s.locale === 'en' ? 'on' : ''} onClick={() => s.setLocale('en')}>EN</button>
            <button className={s.locale === 'id' ? 'on' : ''} onClick={() => s.setLocale('id')}>ID</button>
          </div>
          <button className="hud-theme" aria-label={t.theme} title={t.theme} onClick={() => s.setTheme(s.theme === 'light' ? 'dark' : 'light')}><span className={`sw ${s.theme}`} aria-hidden />{t.theme}</button>
        </div>
      </header>

      <button className="hud-panel-toggle" onClick={() => setPanelOpen((v) => !v)} aria-expanded={panelOpen}>{t.panel} {panelOpen ? '−' : '+'}</button>
      <aside className={`hud-panel ${panelOpen ? 'open' : ''}`}>
        <section>
          <h3>{t.worlds}</h3>
          <div className="hud-worlds">
            {WORLD_ORDER.map((id, i) => (
              <button key={id} className={s.world === id ? 'on' : ''} onClick={() => go(id)}>
                <span className="num">{String(i + 1).padStart(2, '0')}</span>
                <span>{WORLDS[id].title[s.locale]}</span>
              </button>
            ))}
          </div>
          <p className="hud-tag">{world.tag[s.locale]}</p>
        </section>

        <section>
          <h3>{t.stories}</h3>
          <div className="hud-stories">
            {(['ride', 'ard', 'seismic'] as StoryId[]).map((id) => (
              <button key={id} className={s.story === id ? 'on' : ''} onClick={() => (s.story === id ? cancelDirector() : story(id))}>
                <span className="dot" aria-hidden />{t.storyNames[id]}
              </button>
            ))}
          </div>
          {s.story && isElevator ? (
            <div className="hud-live">
              <span>{t.storyLive[s.story]}</span>
              <span className="mono">{t.floor} {String(floor).padStart(2, '0')} {dir > 0 ? '▲' : dir < 0 ? '▼' : '■'}</span>
            </div>
          ) : null}
        </section>

        <section>
          <h3>{t.explorer}</h3>
          {isElevator ? (
            <div className="hud-grid">
              <button className={s.xray ? 'on' : ''} onClick={() => s.setXray(!s.xray)}>{t.xray}</button>
              <div className="hud-pill small">
                <span className="lbl">{t.machine}</span>
                <button className={s.machine === 'MRL' ? 'on' : ''} onClick={() => { s.setMachine('MRL'); if (!s.xray) s.setXray(true); }}>MRL</button>
                <button className={s.machine === 'MRA' ? 'on' : ''} onClick={() => { s.setMachine('MRA'); if (!s.xray) s.setXray(true); }}>MRA</button>
              </div>
              <button onClick={() => s.setDoorOpen(!s.doorOpen)}>{t.doors}: {s.doorOpen ? t.close : t.open_}</button>
              <button className={s.focus === 'cop' ? 'on' : ''} onClick={() => s.setFocus(s.focus === 'cop' ? 'home' : 'cop')}>{t.copView}</button>
            </div>
          ) : (
            <div className="hud-grid">
              <button className={s.running ? 'on' : ''} onClick={() => s.setRunning(!s.running)}>{s.running ? `❚❚ ${t.pause}` : `▶ ${t.play}`}</button>
              <button className={s.focus === 'comb' ? 'on' : ''} onClick={() => s.setFocus(s.focus === 'comb' ? 'home' : 'comb')}>{t.combView}</button>
              {world.escalator?.walk ? <button className={s.focus === 'walkway' ? 'on' : ''} onClick={() => s.setFocus(s.focus === 'walkway' ? 'home' : 'walkway')}>{t.walkway}</button> : null}
              <button onClick={() => s.setFocus('home')}>{t.home}</button>
            </div>
          )}
        </section>

        <section className="hud-actions">
          <button onClick={() => s.set({ modal: 'process' })}>{t.howBuild}</button>
          <button onClick={() => window.dispatchEvent(new Event('sjec:snapshot'))}>{t.snapshot}</button>
          <button className="primary" onClick={share}>{t.share}</button>
          <p className="hud-note">{t.disclaimer}</p>
        </section>
      </aside>

      {s.hint && !s.story ? (
        <div className="hud-hint">
          <span>{s.cameraMode === 'walk' ? t.hint : t.hintOrbit}</span>
          <button aria-label={t.dismiss} onClick={() => s.set({ hint: false })}>×</button>
        </div>
      ) : null}

      {s.modal === 'process' ? (
        <div className="hud-modal" role="dialog" aria-modal="true" aria-label={t.craftTitle} onClick={() => s.set({ modal: null })}>
          <div className="hud-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="hud-modal-head">
              <h2>{t.craftTitle}</h2>
              <button onClick={() => s.set({ modal: null })} aria-label={t.closeModal}>×</button>
            </div>
            <ol>
              {t.steps.map(([n, h, p]) => (
                <li key={n}><span className="num">{n}</span><div><strong>{h}</strong><p>{p}</p></div></li>
              ))}
            </ol>
            <p className="hud-note">{t.disclaimer}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export { ELEVATOR_WORLDS };
