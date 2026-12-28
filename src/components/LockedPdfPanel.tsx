import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfPageTab {
  pageNumber: number;
  label: string;
  caption: string;
}

interface LockedPdfPanelProps {
  pdfUrl: string;
  title: string;
  documentMeta: string;
  tabs: ReadonlyArray<PdfPageTab>;
  defaultPage?: number;
}

export const LockedPdfPanel: React.FC<LockedPdfPanelProps> = ({
  pdfUrl,
  title,
  documentMeta,
  tabs,
  defaultPage,
}) => {
  const initialPage = defaultPage ?? tabs[0]?.pageNumber ?? 1;
  const [activePage, setActivePage] = useState<number>(initialPage);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(tabs.length);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(true);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fullscreen locked viewer modal
  const [zoomOpen, setZoomOpen] = useState<boolean>(false);
  const [zoomScale, setZoomScale] = useState<number>(1.25);
  const [modalRendering, setModalRendering] = useState<boolean>(false);

  const inlineCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inlineContainerRef = useRef<HTMLDivElement | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inlineRenderTaskRef = useRef<RenderTask | null>(null);
  const modalRenderTaskRef = useRef<RenderTask | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  // Load PDF document once
  useEffect(() => {
    let cancelled = false;
    setLoadingDoc(true);
    setErrorMsg(null);

    const loadingTask = getDocument({
      url: pdfUrl,
      disableFontFace: false,
    });

    loadingTask.promise
      .then((doc) => {
        if (cancelled) {
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setLoadingDoc(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Gagal memuat dokumen PDF:', err);
        setErrorMsg('Dokumen PDF tidak dapat dimuat saat ini. Silakan muat ulang halaman.');
        setLoadingDoc(false);
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy();
    };
  }, [pdfUrl]);

  // Track inline container width for sharp canvas rendering
  useEffect(() => {
    const el = inlineContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.floor(el.clientWidth);
      if (next > 0) setContainerWidth(next);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Render inline page onto locked canvas
  const renderPageToCanvas = useCallback(
    async (
      doc: PDFDocumentProxy,
      pageNum: number,
      canvas: HTMLCanvasElement,
      targetCssWidth: number,
      taskRef: React.MutableRefObject<RenderTask | null>,
      setBusy: (busy: boolean) => void
    ) => {
      if (pageNum < 1 || pageNum > doc.numPages) return;
      if (taskRef.current) {
        try {
          taskRef.current.cancel();
        } catch {
          // ignore cancellation race
        }
        taskRef.current = null;
      }

      setBusy(true);
      try {
        const page = await doc.getPage(pageNum);
        const baseViewport = page.getViewport({ scale: 1 });
        const cssScale = Math.max(0.25, targetCssWidth / baseViewport.width);
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const renderViewport = page.getViewport({ scale: cssScale * dpr });

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = `${Math.floor(baseViewport.width * cssScale)}px`;
        canvas.style.height = `${Math.floor(baseViewport.height * cssScale)}px`;

        const renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport: renderViewport,
        });
        taskRef.current = renderTask;

        await renderTask.promise;
        if (taskRef.current === renderTask) {
          taskRef.current = null;
        }
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name !== 'RenderingCancelledException') {
          console.error('Gagal merender halaman PDF:', err);
        }
      } finally {
        setBusy(false);
      }
    },
    []
  );

  // Trigger inline render when document, activePage, or width changes
  useEffect(() => {
    if (!pdfDoc || !inlineCanvasRef.current || containerWidth <= 0) return;
    void renderPageToCanvas(
      pdfDoc,
      activePage,
      inlineCanvasRef.current,
      containerWidth,
      inlineRenderTaskRef,
      setRenderingPage
    );

    return () => {
      if (inlineRenderTaskRef.current) {
        try {
          inlineRenderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, activePage, containerWidth, renderPageToCanvas]);

  // Trigger modal render when zoom modal is open
  useEffect(() => {
    if (!zoomOpen || !pdfDoc || !modalCanvasRef.current) return;
    const baseWidth = Math.min(Math.max(window.innerWidth - 96, 640), 1120);
    const targetWidth = Math.floor(baseWidth * zoomScale);
    void renderPageToCanvas(
      pdfDoc,
      activePage,
      modalCanvasRef.current,
      targetWidth,
      modalRenderTaskRef,
      setModalRendering
    );

    return () => {
      if (modalRenderTaskRef.current) {
        try {
          modalRenderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [zoomOpen, pdfDoc, activePage, zoomScale, renderPageToCanvas]);

  // Lock Escape / Ctrl+S / Ctrl+P when fullscreen modal is open
  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomOpen(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen]);

  const blockAction = (e: React.SyntheticEvent) => {
    e.preventDefault();
  };

  const activeIndex = tabs.findIndex((t) => t.pageNumber === activePage);
  const currentTab = activeIndex >= 0 ? tabs[activeIndex] : null;
  const prevTab = activeIndex > 0 ? tabs[activeIndex - 1] : null;
  const nextTab = activeIndex >= 0 && activeIndex < tabs.length - 1 ? tabs[activeIndex + 1] : null;

  return (
    <div
      className="bg-white border border-slate-200 rounded-xl overflow-hidden select-none"
      onContextMenu={blockAction}
      onDragStart={blockAction}
    >
      {/* Clean Viewer Control Header */}
      <div className="px-4 sm:px-6 py-3.5 bg-[#0B1426] text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Document Page Tabs */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Halaman dokumen resmi"
        >
          {tabs.map((tab) => {
            const isActive = tab.pageNumber === activePage;
            return (
              <button
                key={tab.pageNumber}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActivePage(tab.pageNumber)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#0B1426]'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Zoom Button */}
        <div className="flex items-center justify-end gap-4">
          <button
            type="button"
            disabled={loadingDoc || Boolean(errorMsg)}
            onClick={() => {
              setZoomScale(1.15);
              setZoomOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Perbesar</span>
          </button>
        </div>
      </div>

      {/* Locked Canvas Document Frame (hidden on print) */}
      <div className="p-3 sm:p-5 bg-slate-100/80 print:hidden">
        <div
          ref={inlineContainerRef}
          className={`relative w-full bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm ${
            loadingDoc || errorMsg ? 'aspect-[297/210]' : ''
          }`}
        >
          {errorMsg ? (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
              <p className="text-sm text-slate-600">{errorMsg}</p>
            </div>
          ) : (
            <>
              <canvas
                ref={inlineCanvasRef}
                aria-label={`${title} — ${currentTab?.label ?? `Halaman ${activePage}`}`}
                className="block w-full h-auto pointer-events-none select-none"
                draggable={false}
              />

              {/* Transparent protective shield preventing save/drag while allowing zoom on click */}
              <button
                type="button"
                onClick={() => {
                  if (!loadingDoc && !errorMsg) {
                    setZoomScale(1.15);
                    setZoomOpen(true);
                  }
                }}
                onContextMenu={blockAction}
                onDragStart={blockAction}
                aria-label={`Perbesar ${currentTab?.label ?? `halaman ${activePage}`}`}
                className="absolute inset-0 w-full h-full bg-transparent cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1426] focus-visible:ring-inset"
              />

              {(loadingDoc || renderingPage) && (
                <div
                  className="absolute inset-0 flex items-center justify-center bg-white/85 pointer-events-none"
                  aria-live="polite"
                >
                  <div className="w-6 h-6 rounded-full border-2 border-slate-200 border-t-[#0B1426] animate-spin" />
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Caption & Pager */}
        <div className="mt-3.5 px-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="min-w-0">
            <p className="font-semibold text-[#0B1426] truncate">
              {currentTab?.caption ?? title}
            </p>
            <p className="font-mono text-[11px] text-slate-500 mt-0.5">
              {documentMeta} · Halaman {activePage} dari {numPages}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!prevTab}
              onClick={() => prevTab && setActivePage(prevTab.pageNumber)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={!nextTab}
              onClick={() => nextTab && setActivePage(nextTab.pageNumber)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Halaman berikutnya"
            >
              <span className="hidden sm:inline">Berikutnya</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Print Fallback Notice */}
      <div className="hidden print:block p-8 text-center text-sm text-slate-700">
        Dokumen resmi ini bersifat hanya baca (terkunci) dan hanya dapat dilihat langsung melalui portal.
      </div>

      {/* Fullscreen Locked Viewer Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-[2px] flex flex-col select-none print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau Terkunci: ${title}`}
          onContextMenu={blockAction}
          onDragStart={blockAction}
          onClick={() => setZoomOpen(false)}
        >
          {/* Modal Toolbar */}
          <div
            className="shrink-0 px-4 sm:px-6 py-3 bg-[#0B1426] border-b border-white/10 text-white flex flex-wrap items-center justify-between gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <div className="flex items-center gap-1">
                {tabs.map((tab) => (
                  <button
                    key={tab.pageNumber}
                    type="button"
                    onClick={() => setActivePage(tab.pageNumber)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                      tab.pageNumber === activePage
                        ? 'bg-white text-[#0B1426]'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={zoomScale <= 0.75}
                onClick={() => setZoomScale((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
                className="p-2 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer disabled:opacity-40"
                aria-label="Perkecil"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="font-mono text-xs text-slate-200 w-12 text-center tabular-nums">
                {Math.round(zoomScale * 100)}%
              </span>
              <button
                type="button"
                disabled={zoomScale >= 2.25}
                onClick={() => setZoomScale((z) => Math.min(2.25, +(z + 0.25).toFixed(2)))}
                className="p-2 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer disabled:opacity-40"
                aria-label="Perbesar"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="ml-2 p-2 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Locked Canvas Area */}
          <div
            className="flex-1 overflow-auto p-4 sm:p-8 flex items-start justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-white rounded-md shadow-2xl overflow-hidden">
              <canvas
                ref={modalCanvasRef}
                className="block pointer-events-none select-none"
                draggable={false}
              />
              {/* Protective transparent overlay */}
              <div
                className="absolute inset-0 bg-transparent"
                onContextMenu={blockAction}
                onDragStart={blockAction}
                aria-hidden="true"
              />
              {modalRendering && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/75 pointer-events-none">
                  <div className="w-7 h-7 rounded-full border-2 border-slate-200 border-t-[#0B1426] animate-spin" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
