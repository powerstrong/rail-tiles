import type { HTMLAttributes } from 'react';

export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={className ? `ui-panel ${className}` : 'ui-panel'} {...props} />;
}
