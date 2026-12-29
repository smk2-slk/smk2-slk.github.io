import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { fetchSiteMediaUrl, getCachedImageSrc } from '../services/mediaService';
import { extractMediaId } from '../utils/safeUrl';

interface ResolvedImageProps {
  imageRef?: string | null;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackNode?: React.ReactNode;
  /** When true (e.g. parent config/list still fetching), render an empty placeholder instead of fallbackSrc. */
  isLoading?: boolean;
}

/**
 * Renders an image from either a direct http(s) URL, a Firestore media:<id> reference,
 * or a bundled fallback asset. Shows an empty background while loading instead of flashing fallbackSrc.
 */
export const ResolvedImage: React.FC<ResolvedImageProps> = ({
  imageRef,
  fallbackSrc = '',
  alt,
  className = '',
  fallbackNode,
  isLoading = false,
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => {
    if (isLoading) return '';
    const trimmed = (imageRef || '').trim();
    if (!trimmed) return fallbackSrc;
    const mediaId = extractMediaId(trimmed);
    if (mediaId) return getCachedImageSrc(trimmed, '');
    return getCachedImageSrc(trimmed, fallbackSrc);
  });
  const [fetching, setFetching] = useState<boolean>(() => {
    if (isLoading) return true;
    const trimmed = (imageRef || '').trim();
    if (!trimmed) return false;
    const mediaId = extractMediaId(trimmed);
    return Boolean(mediaId && !getCachedImageSrc(trimmed, ''));
  });
  const [imgLoaded, setImgLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);

    if (isLoading) {
      setResolvedSrc('');
      setFetching(true);
      setImgLoaded(false);
      return;
    }

    const trimmed = (imageRef || '').trim();
    if (!trimmed) {
      setResolvedSrc(fallbackSrc);
      setFetching(false);
      setImgLoaded(false);
      return;
    }

    const mediaId = extractMediaId(trimmed);
    if (!mediaId) {
      const nextUrl = getCachedImageSrc(trimmed, fallbackSrc);
      setResolvedSrc((prev) => {
        if (prev !== nextUrl) setImgLoaded(false);
        return nextUrl;
      });
      setFetching(false);
      return;
    }

    const cached = getCachedImageSrc(trimmed, '');
    if (cached) {
      setResolvedSrc(cached);
      setFetching(false);
      setImgLoaded(true);
      return;
    }

    let active = true;
    setResolvedSrc('');
    setFetching(true);
    setImgLoaded(false);

    fetchSiteMediaUrl(mediaId).then((url) => {
      if (!active) return;
      if (url) {
        setResolvedSrc(url);
        setFailed(false);
      } else {
        setResolvedSrc(fallbackSrc);
      }
      setFetching(false);
    });

    return () => {
      active = false;
    };
  }, [imageRef, fallbackSrc, isLoading]);

  // Clean neutral gray surface with spinner while config or Firestore media is still loading
  if (isLoading || fetching) {
    return (
      <div
        className="w-full h-full bg-slate-200 flex flex-col items-center justify-center gap-2 text-slate-500 px-3 text-center"
        aria-live="polite"
      >
        <Loader2 className="w-5 h-5 animate-spin text-slate-500 shrink-0" aria-hidden="true" />
        <span className="text-xs font-medium leading-tight">Memuat gambar...</span>
      </div>
    );
  }

  if (failed || !resolvedSrc) {
    if (fallbackNode) return <>{fallbackNode}</>;
    return <div className="w-full h-full bg-slate-200" aria-hidden="true" />;
  }

  return (
    <div className="relative w-full h-full">
      {!imgLoaded && (
        <div
          className="absolute inset-0 bg-slate-200 flex flex-col items-center justify-center gap-2 text-slate-500 px-3 text-center"
          aria-live="polite"
        >
          <Loader2 className="w-5 h-5 animate-spin text-slate-500 shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium leading-tight">Memuat gambar...</span>
        </div>
      )}
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setImgLoaded(true)}
        onError={() => {
          if (resolvedSrc !== fallbackSrc && fallbackSrc) {
            setResolvedSrc(fallbackSrc);
            setImgLoaded(false);
          } else {
            setFailed(true);
          }
        }}
        className={`${className} transition-opacity duration-200 ${
          imgLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
