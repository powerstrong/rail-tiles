import { IconButton } from './primitives/Button';
import { useSyncExternalStore } from 'react';
import { currentTheme, setTheme, subscribeTheme } from '../theme';

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, currentTheme);
  const label = theme === 'light' ? '어두운 화면으로' : '밝은 화면으로';
  return <IconButton icon={theme === 'light' ? 'moon' : 'sun'} className="theme-toggle" label={label}
    title={label} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} />;
}
