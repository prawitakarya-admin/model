import { useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

export function TopBar() {
  const t = useT();
  const locale = useAppStore((s) => s.locale);
  const category = useAppStore((s) => s.productCategory);
  const experienceMode = useAppStore((s) => s.experienceMode);
  const setProductCategory = useAppStore((s) => s.setProductCategory);
  const setExperienceMode = useAppStore((s) => s.setExperienceMode);
  const setLocale = useAppStore((s) => s.setLocale);

  const activeGroup =
    category === 'escalator' ? 'escalator' : category === 'conveyor' ? 'conveyor' : 'elevator';

  return (
    <header className="topbar" aria-label={t('brand.subtitle')}>
      <div className="brand-lockup">
        <span className="brand-mark" aria-hidden="true">PK</span>
        <span className="brand-text">
          <span className="brand-name">{t('brand.name')}</span>
          <span className="brand-sub">{t('brand.subtitle')}</span>
        </span>
      </div>

      <nav className="product-pill" aria-label={t('product.navAria')}>
        <button
          type="button"
          className={activeGroup === 'elevator' ? 'is-active' : ''}
          aria-pressed={activeGroup === 'elevator'}
          onClick={() => {
            if (activeGroup !== 'elevator') setProductCategory('elevator');
          }}
        >
          {t('product.elevators')}
        </button>
        <button
          type="button"
          className={activeGroup === 'escalator' ? 'is-active' : ''}
          aria-pressed={activeGroup === 'escalator'}
          onClick={() => {
            if (activeGroup !== 'escalator') setProductCategory('escalator');
          }}
        >
          {t('product.escalators')}
        </button>
        <button
          type="button"
          className={activeGroup === 'conveyor' ? 'is-active' : ''}
          aria-pressed={activeGroup === 'conveyor'}
          onClick={() => {
            if (activeGroup !== 'conveyor') setProductCategory('conveyor');
          }}
        >
          {t('product.walks')}
        </button>
      </nav>

      <div className="topbar-right">
        <div className="segmented" role="group" aria-label={t('mode.guidedAria')}>
          <button
            type="button"
            className={experienceMode === 'guided' ? 'is-active' : ''}
            aria-pressed={experienceMode === 'guided'}
            onClick={() => setExperienceMode('guided')}
          >
            {t('mode.guided')}
          </button>
          <button
            type="button"
            className={experienceMode === 'engineer' ? 'is-active' : ''}
            aria-pressed={experienceMode === 'engineer'}
            onClick={() => setExperienceMode('engineer')}
          >
            {t('mode.engineer')}
          </button>
        </div>
        <div className="segmented compact" role="group" aria-label={t('lang.label')}>
          <button
            type="button"
            className={locale === 'en' ? 'is-active' : ''}
            aria-pressed={locale === 'en'}
            onClick={() => setLocale('en')}
          >
            {t('lang.en')}
          </button>
          <button
            type="button"
            className={locale === 'id' ? 'is-active' : ''}
            aria-pressed={locale === 'id'}
            onClick={() => setLocale('id')}
          >
            {t('lang.id')}
          </button>
        </div>
      </div>
    </header>
  );
}
