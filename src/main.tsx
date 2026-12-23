import './styles/base.css';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { resolveRoute, prefetchShowroom } from './router';
import Landing from './landing/Landing';

const Showroom = lazy(() => prefetchShowroom() as Promise<{ default: React.ComponentType }>);
const route = resolveRoute();
document.documentElement.dataset.route = route;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {route === 'showroom' ? (
      <Suspense fallback={<div className="boot">Loading showroom…</div>}>
        <Showroom />
      </Suspense>
    ) : (
      <Landing />
    )}
  </StrictMode>,
);
