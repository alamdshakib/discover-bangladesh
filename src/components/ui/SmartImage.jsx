import { useLayoutEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';

function SmartImageInner({
  src,
  fallbackSrc,
  alt,
  className = '',
  imgClassName = '',
  loading = 'lazy',
  fetchPriority,
  sizes,
  onLoad,
}) {
  const imgRef = useRef(null);
  const [currentSrc, setCurrentSrc] = useState(src);
  const [status, setStatus] = useState('loading');

  // Guard against already-cached images where `onLoad` fired before React hydration/mount
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setStatus((prev) => (prev === 'loaded' ? prev : 'loaded'));
    }
  }, [currentSrc]);

  const handleError = () => {
    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
      return;
    }
    setStatus('error');
  };

  return (
    <div
      data-smart-image-status={status}
      className={`relative overflow-hidden bg-[#EFEAE0] dark:bg-[#14161B] ${className}`}
    >
      {status === 'error' ? (
        <div
          role="img"
          aria-label={alt}
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#EFEAE0] text-ink-soft dark:bg-[#14161B] dark:text-slate-300"
        >
          <ImageOff className="h-6 w-6" strokeWidth={1.5} />
          <span className="text-[11px] font-medium tracking-wide uppercase">Photo unavailable</span>
        </div>
      ) : (
        <div
          className={`h-full w-full transition-[opacity,transform] duration-500 ease-out ${
            status === 'loaded' ? 'scale-100 opacity-100' : 'scale-[1.02] opacity-0'
          }`}
        >
          <img
            ref={imgRef}
            src={currentSrc}
            alt={alt}
            loading={loading}
            decoding="async"
            fetchPriority={fetchPriority}
            sizes={sizes}
            draggable={false}
            referrerPolicy="no-referrer-when-downgrade"
            onLoad={(event) => {
              setStatus('loaded');
              onLoad?.(event);
            }}
            onError={handleError}
            className={imgClassName}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Image with clean tonal archival placeholder, cached-image decode guard,
 * smooth scale/opacity crossfade, fallback source, and graceful error state.
 * Remounts whenever `src` changes so state never leaks between photos.
 */
export function SmartImage(props) {
  return <SmartImageInner key={props.src} {...props} />;
}
