import type { ReactNode } from 'react';
import { IconButton } from './Button';

export function GameHeader({ onBack, backLabel, title, meta, actions, className = 'game-head' }: {
  onBack: () => void;
  backLabel: string;
  title: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return <header className={className}>
    <IconButton icon="back" onClick={onBack} label={backLabel} />
    <div className="game-title">
      {meta && <span className="stage-no">{meta}</span>}
      <h1>{title}</h1>
    </div>
    {actions && <div className="head-actions">{actions}</div>}
  </header>;
}
