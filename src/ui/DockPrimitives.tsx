import type { JSX, ReactNode } from 'react';

export function DockSectionHeader({
  eyebrow,
  title,
  desc,
}: {
  eyebrow: string;
  title: string;
  desc: string;
}): JSX.Element {
  return (
    <header className="mb-3.5">
      <p className="ui-eyebrow">{eyebrow}</p>
      <h3 className="ui-section-title mt-1">{title}</h3>
      <p className="ui-section-desc mt-1">{desc}</p>
    </header>
  );
}

export function GroupHeader({
  title,
  value,
}: {
  title: string;
  value?: string;
}): JSX.Element {
  return (
    <div className="group-label mb-1.5">
      <span className="group-label-title">{title}</span>
      {value ? (
        <span className="group-label-value" title={value}>
          {value}
        </span>
      ) : null}
    </div>
  );
}

export function SpecRow({
  label,
  children,
  mono = false,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
}): JSX.Element {
  return (
    <div className="spec-row">
      <span className="spec-label">{label}</span>
      <span className={mono ? 'spec-value spec-value-mono' : 'spec-value'}>
        {children}
      </span>
    </div>
  );
}
