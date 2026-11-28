import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { currentTheme, subscribeTheme } from '../../theme';
import { artFormats, artPath, type ArtFormat } from './manifest';

interface Props {
  id: string;
  format: ArtFormat;
  themed?: boolean;
  sizes: string;
  className?: string;
  style?: CSSProperties;
  alt?: string;
  focalPoint?: readonly [number, number];
  loading?: 'lazy' | 'eager';
  priority?: 'high' | 'low' | 'auto';
  fallback?: ReactNode;
}

export function ArtImage({ id, themed, ...props }: Props) {
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => 'light' as const);
  const variant = themed ? `${id}-${theme}` : id;
  return <ArtVariant key={variant} {...props} id={variant} />;
}

function ArtVariant({ id, format, sizes, className, style, alt = '', focalPoint, loading = 'lazy', priority, fallback }: Omit<Props, 'themed'>) {
  const [status, setStatus] = useState<'pending' | 'ready' | 'error'>('pending');
  const { width, height } = artFormats[format];
  const src = import.meta.env.BASE_URL + artPath(id, 1);
  const saveData = typeof navigator !== 'undefined' && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const srcSet = saveData ? undefined : `${src} ${width}w, ${import.meta.env.BASE_URL + artPath(id, 2)} ${width * 2}w`;
  return <span className={`art-image${className ? ` ${className}` : ''}`} data-art={status}
    style={{ aspectRatio: `${width}/${height}`, ...style }}>
    {status !== 'ready' && fallback}
    {status !== 'error' && (
      <img src={src} srcSet={srcSet} sizes={sizes} width={width} height={height} alt={alt}
        loading={loading} fetchPriority={priority} decoding="async"
        style={focalPoint ? { objectPosition: `${100 * focalPoint[0]}% ${100 * focalPoint[1]}%` } : undefined}
        onLoad={() => setStatus('ready')} onError={() => setStatus('error')} />
    )}
  </span>;
}
