import type { JSX } from 'react';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

/**
 * Two-button language group with aria-pressed per language. The frozen
 * `locale-toggle` test hook stays on the inactive language button so a single
 * click always switches locale in either direction.
 */
export function LocaleSwitch({
  className = '',
}: {
  className?: string;
}): JSX.Element {
  const t = useT();
  const locale = t.locale;
  const setLocale = useAppStore((s) => s.setLocale);

  return (
    <div
      className={`locale-group ${className}`.trim()}
      role="group"
      aria-label={t('locale.label')}
    >
      <button
        type="button"
        data-testid={locale === 'en' ? undefined : 'locale-toggle'}
        aria-pressed={locale === 'en'}
        onClick={() => setLocale('en')}
        className="locale-opt"
      >
        EN
      </button>
      <span className="locale-divider" aria-hidden="true" />
      <button
        type="button"
        data-testid={locale === 'id' ? undefined : 'locale-toggle'}
        aria-pressed={locale === 'id'}
        onClick={() => setLocale('id')}
        className="locale-opt"
      >
        ID
      </button>
    </div>
  );
}
