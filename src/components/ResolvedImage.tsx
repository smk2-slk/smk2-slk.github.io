import React, { useEffect, useState } from 'react';
import { fetchSiteMediaUrl, getCachedImageSrc } from '../services/mediaService';
import { extractMediaId } from '../utils/safeUrl';

interface ResolvedImageProps {
  imageRef?: string | null;
  fallbackSrc: string;
  alt: string;
  className?: string;
  fallbackNode?: React.ReactNode;
}

/**
 * Renders an image from either a direct http(s) URL, a Firestore media:<id> reference,
 * or a bundled fallback asset. Never renders a broken image icon.
 */
export const ResolvedImage: React.FC<ResolvedImageProps> = ({
  imageRef,
  fallbackSrc,
  alt,
  className = '',
  fallbackNode,
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string>(() =>
    getCachedImageSrc(imageRef, fallbackSrc)
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const trimmed = (imageRef || '').trim();
    if (!trimmed) {
      setResolvedSrc(fallbackSrc);
      return;
    }

    const mediaId = extractMediaId(trimmed);
    if (!mediaId) {
      setResolvedSrc(getCachedImageSrc(trimmed, fallbackSrc));
      return;
    }

    const cached = getCachedImageSrc(trimmed, '');
    if (cached) {
      setResolvedSrc(cached);
      return;
    }

    let active = true;
    setResolvedSrc(fallbackSrc);
    fetchSiteMediaUrl(mediaId).then((url) => {
      if (!active) return;
      if (url) {
        setResolvedSrc(url);
        setFailed(false);
      } else {
        setResolvedSrc(fallbackSrc);
      }
    });
    return () => {
      active = false;
    };
  }, [imageRef, fallbackSrc]);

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
      onError={() => {
        if (resolvedSrc !== fallbackSrc && fallbackSrc) {
          setResolvedSrc(fallbackSrc);
        } else {
          setFailed(true);
        }
      }}
      className={className}
    />
  );
};
