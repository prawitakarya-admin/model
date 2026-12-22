import { useAppStore } from '../../store/useAppStore';
import { ArdSequence } from './ArdSequence';
import { SeismicSequence } from './SeismicSequence';

export function SimController() {
  const simMode = useAppStore((s) => s.simMode);
  const productMode = useAppStore((s) => s.productMode);
  if (productMode !== 'elevator' || simMode === 'idle') return null;
  if (simMode === 'ard') return <ArdSequence />;
  return <SeismicSequence />;
}
