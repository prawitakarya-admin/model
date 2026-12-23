/** Tiny route spine: `/` = zero-WebGL landing, `/showroom` = lazy 3D theater. */
export type Route = 'landing' | 'showroom';

/** Deep links that must skip the landing page and boot the 3D theater directly. */
export function wantsShowroom(loc: Location = window.location): boolean {
  if (loc.pathname.replace(/\/+$/, '') === '/showroom') return true;
  const q = new URLSearchParams(loc.search);
  return q.has('world') || q.get('kiosk') === '1' || q.get('embed') === '1' || loc.hash.length > 1;
}

export function resolveRoute(): Route {
  if (!wantsShowroom()) return 'landing';
  const { pathname, search, hash } = window.location;
  if (pathname.replace(/\/+$/, '') !== '/showroom') {
    window.history.replaceState(null, '', `/showroom${search}${hash}`);
  }
  return 'showroom';
}

let showroomChunk: Promise<unknown> | null = null;
/** Silent prefetch of the 3D bundle (called on pointer hover from the landing page). */
export function prefetchShowroom(): Promise<unknown> {
  showroomChunk ??= import('./showroom/Showroom');
  return showroomChunk;
}
