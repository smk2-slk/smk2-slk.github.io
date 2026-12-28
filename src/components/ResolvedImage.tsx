import React, { useEffect, useState } from 'react';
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

  // Empty clean surface while config or custom image is still loading
  if (isLoading || fetching) {
    return <div className="w-full h-full" aria-hidden="true" />;
  }

  if (failed || !resolvedSrc) {
    if (fallbackNode) return <>{fallbackNode}</>;
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#0B1426] via-[#172540] to-[#060C18] flex items-center justify-center p-6 text-center text-white/80 text-sm font-medium ${className}`}
      >
        {alt}
      </div>
    );
  }

  return (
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
  );
};
