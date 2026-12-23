import { useEffect } from 'react';
import { Theater } from './scene/Theater';
import { Hud } from './hud/Hud';
import { useShowroom } from './store';
import { exitKiosk } from './scene/director';
import './showroom.css';

export default function Showroom() {
  const theme = useShowroom((s) => s.theme);
  const kiosk = useShowroom((s) => s.kiosk);
  const locale = useShowroom((s) => s.locale);
  const capture = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('capture') === '1';
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    if (!kiosk) return;
    const exit = () => exitKiosk();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') exit(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', exit);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', exit); };
  }, [kiosk]);
  return (
    <div className="showroom">
      <Theater />
      <p className="scene-label">{locale === 'id' ? 'Konsep Referensi Arsitektural' : 'Architectural Reference Concept'}</p>
      {!kiosk && !capture ? <Hud /> : null}
    </div>
  );
}
