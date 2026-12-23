import { prefetchShowroom } from '../router';

/** Placeholder landing (replaced in Task 3). Zero WebGL. */
export default function Landing() {
  return (
    <main style={{ padding: 48, fontFamily: 'system-ui' }}>
      <h1>PT Prawita Karya × SJEC</h1>
      <a href="/showroom" onPointerEnter={() => void prefetchShowroom()}>Enter 3D Showroom</a>
    </main>
  );
}
