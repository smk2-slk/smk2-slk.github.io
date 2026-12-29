import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import {
  fetchSiteMediaUrl,
  getCachedImageSrc,
  hasRevalidatedMedia,
  isCachedVersionFresh,
  readCachedSiteMedia,
} from '../services/mediaService';
import { extractMediaId } from '../utils/safeUrl';

interface ResolvedImageProps {
  imageRef?: string | null;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackNode?: React.ReactNode;
  /** When true (e.g. parent config/list still fetching), render a neutral loading indicator. */
  isLoading?: boolean;
  /** Optional timestamp/version (e.g. updatedAt.getTime()) used to skip redundant network reads when cached. */
  version?: number | null;
}

function isInlineDataUrl(url: string): boolean {
  return /^data:image\//i.test(url);
}

/**
 * Renders an image from either a direct http(s) URL or a Firestore media:<id> reference.
 * Uses IndexedDB + memory cache for instant repeat loads, shows a spinner only while actively
 * loading, and never traps already-decoded data/cached URLs behind a gray overlay.
 */
export const ResolvedImage: React.FC<ResolvedImageProps> = ({
  imageRef,
  fallbackSrc = '',
  alt,
  className = '',
  fallbackNode,
  isLoading = false,
  version,
}) => {
  const imgElRef = useRef<HTMLImageElement | null>(null);
  const [retryToken, setRetryToken] = useState(0);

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

  const [imgLoaded, setImgLoaded] = useState<boolean>(() => {
    if (isLoading) return false;
    const trimmed = (imageRef || '').trim();
    if (!trimmed) return Boolean(fallbackSrc && isInlineDataUrl(fallbackSrc));
    const initial = extractMediaId(trimmed)
      ? getCachedImageSrc(trimmed, '')
      : getCachedImageSrc(trimmed, fallbackSrc);
    return isInlineDataUrl(initial);
  });

  const [failed, setFailed] = useState(false);

  const prevSrcRef = useRef<string>(resolvedSrc);

  useEffect(() => {
    let active = true;
    setFailed(false);

    if (isLoading) {
      prevSrcRef.current = '';
      setResolvedSrc('');
      setFetching(true);
      setImgLoaded(false);
      return () => {
        active = false;
      };
    }

    const trimmed = (imageRef || '').trim();
    if (!trimmed) {
      prevSrcRef.current = fallbackSrc;
      setResolvedSrc(fallbackSrc);
      setFetching(false);
      setImgLoaded(Boolean(fallbackSrc && isInlineDataUrl(fallbackSrc)));
      return () => {
        active = false;
      };
    }

    const mediaId = extractMediaId(trimmed);
    if (!mediaId) {
      const nextUrl = getCachedImageSrc(trimmed, fallbackSrc);
      const changed = prevSrcRef.current !== nextUrl;
      prevSrcRef.current = nextUrl;
      setResolvedSrc(nextUrl);
      setFetching(false);
      if (isInlineDataUrl(nextUrl)) {
        setImgLoaded(true);
      } else if (changed) {
        setImgLoaded(false);
      }
      return () => {
        active = false;
      };
    }

    // 1. Check synchronous memory cache first
    const memCached = getCachedImageSrc(trimmed, '');
    if (memCached && retryToken === 0) {
      prevSrcRef.current = memCached;
      setResolvedSrc(memCached);
      setFetching(false);
      setImgLoaded(true);

      // Only revalidate if version changed / cache expired and not yet checked this session
      const needsRefresh =
        !hasRevalidatedMedia(mediaId) && !isCachedVersionFresh(mediaId, version);
      if (needsRefresh) {
        fetchSiteMediaUrl(mediaId, { version }).then((freshUrl) => {
          if (!active) return;
          if (freshUrl && freshUrl !== prevSrcRef.current) {
            prevSrcRef.current = freshUrl;
            setResolvedSrc(freshUrl);
            setFailed(false);
            setImgLoaded(true);
          } else if (freshUrl === null) {
            prevSrcRef.current = '';
            setResolvedSrc('');
            setFailed(true);
          }
        });
      }
      return () => {
        active = false;
      };
    }

    // 2. Check IndexedDB cache (bounded timeout) for instant repeat loads, then fetch from Firestore if missing/stale
    const forceRefresh = retryToken > 0;
    setFetching(true);
    if (!memCached) {
      prevSrcRef.current = '';
      setResolvedSrc('');
      setImgLoaded(false);
    }

    (async () => {
      let showedLocal = Boolean(memCached);

      if (!forceRefresh && !showedLocal) {
        const diskCached = await readCachedSiteMedia(mediaId, version);
        if (!active) return;
        if (diskCached) {
          showedLocal = true;
          prevSrcRef.current = diskCached.dataUrl;
          setResolvedSrc(diskCached.dataUrl);
          setImgLoaded(true);
          setFetching(false);
          if (diskCached.isFresh || hasRevalidatedMedia(mediaId)) {
            return;
          }
        }
      }

      if (showedLocal && hasRevalidatedMedia(mediaId) && !forceRefresh) {
        return;
      }

      const freshUrl = await fetchSiteMediaUrl(mediaId, { forceRefresh, version });
      if (!active) return;

      if (freshUrl) {
        if (prevSrcRef.current !== freshUrl) {
          prevSrcRef.current = freshUrl;
          setResolvedSrc(freshUrl);
        }
        setFailed(false);
        setImgLoaded(isInlineDataUrl(freshUrl));
        setFetching(false);
      } else if (fallbackSrc) {
        prevSrcRef.current = fallbackSrc;
        setResolvedSrc(fallbackSrc);
        setFailed(false);
        setImgLoaded(isInlineDataUrl(fallbackSrc));
        setFetching(false);
      } else if (!fallbackSrc) {
        prevSrcRef.current = '';
        setResolvedSrc('');
        setFetching(false);
        setFailed(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [imageRef, fallbackSrc, isLoading, retryToken, version]);

  // Catch browser-cached images that completed before React attached onLoad
  useLayoutEffect(() => {
    const el = imgElRef.current;
    if (!el || !resolvedSrc) return;
    if (isInlineDataUrl(resolvedSrc)) {
      if (!imgLoaded) setImgLoaded(true);
      return;
    }
    if (el.complete && el.naturalWidth > 0 && !imgLoaded) {
      setImgLoaded(true);
    }
  }, [resolvedSrc, imgLoaded]);

  const handleRetry = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFailed(false);
    setRetryToken((prev) => prev + 1);
  }, []);

  const isAutoSized = /\b(h-auto|w-auto)\b/.test(className);
  const trimmedRef = (imageRef || '').trim();
  const hasAttemptableRef = Boolean(trimmedRef);

  // Clean neutral gray surface with spinner while config or Firestore media is still loading
  if (isLoading || fetching) {
    return (
      <div
        className={`w-full ${isAutoSized ? 'min-h-[180px]' : 'h-full'} bg-slate-200 flex flex-col items-center justify-center gap-2 text-slate-500 px-3 text-center`}
        aria-live="polite"
      >
        <Loader2 className="w-5 h-5 animate-spin text-slate-500 shrink-0" aria-hidden="true" />
        <span className="text-xs font-medium leading-tight">Memuat gambar...</span>
      </div>
    );
  }

  if (failed || !resolvedSrc) {
    if (fallbackNode) return <>{fallbackNode}</>;
    if (hasAttemptableRef && failed) {
      return (
        <div
          className={`w-full ${isAutoSized ? 'min-h-[160px]' : 'h-full'} bg-slate-200 flex flex-col items-center justify-center gap-2 text-slate-600 px-3 text-center`}
        >
          <span className="text-xs font-medium leading-tight">Gambar gagal dimuat</span>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/90 hover:bg-white border border-slate-300 text-[11px] font-medium text-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Coba lagi</span>
          </button>
        </div>
      );
    }
    return <div className={`w-full ${isAutoSized ? 'min-h-[160px]' : 'h-full'} bg-slate-200`} aria-hidden="true" />;
  }

  const inlineData = isInlineDataUrl(resolvedSrc);
  const showOverlay = !inlineData && !imgLoaded;

  return (
    <div
      className={
        isAutoSized
          ? 'relative w-full flex items-center justify-center'
          : 'relative w-full h-full'
      }
    >
      {showOverlay && (
        <div
          className="absolute inset-0 bg-slate-200 flex flex-col items-center justify-center gap-2 text-slate-500 px-3 text-center"
          aria-live="polite"
        >
          <Loader2 className="w-5 h-5 animate-spin text-slate-500 shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium leading-tight">Memuat gambar...</span>
        </div>
      )}
      <img
        ref={imgElRef}
        src={resolvedSrc}
        alt={alt}
        referrerPolicy={inlineData ? undefined : 'no-referrer'}
        onLoad={() => setImgLoaded(true)}
        onError={() => {
          if (resolvedSrc !== fallbackSrc && fallbackSrc) {
            prevSrcRef.current = fallbackSrc;
            setResolvedSrc(fallbackSrc);
            setImgLoaded(isInlineDataUrl(fallbackSrc));
          } else {
            setFailed(true);
          }
        }}
        className={`${className} ${
          inlineData
            ? 'opacity-100'
            : `transition-opacity duration-200 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`
        }`}
      />
    </div>
  );
};
