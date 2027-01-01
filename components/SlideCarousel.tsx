"use client";

import { ChevronLeft, ChevronRight, ExternalLink, FileText, Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import type { VisualSummary } from "@/lib/types";
import { VisualExplainer } from "./VisualExplainer";
import { MathBlock } from "./MathBlock";
import { PostActions } from "./PostActions";

const slideLabels = {
  finding: "Key finding",
  context: "Context",
  method: "How it works",
  reasoning: "Reasoning",
  evidence: "Evidence",
  limits: "Limits",
};

function slideLeft(viewport: HTMLDivElement, slide: Element) {
  return viewport.scrollLeft + slide.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
}

const subscribeToHydration = () => () => {};

export function SlideCarousel({ summary, title, paperId, href, detail = false, initialSlide = 0 }: {
  summary: VisualSummary; title: string; paperId: string; href: string; detail?: boolean; initialSlide?: number;
}) {
  const { slides, evidence, sourceRefs, sourceScope } = summary;
  const [current, setCurrent] = useState(initialSlide);
  const [dialogKind, setDialogKind] = useState<"source" | "graphic">("source");
  const [zoom, setZoom] = useState(1);
  const interactive = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const activeIndex = useRef(initialSlide);
  const viewport = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogTitle = useId();
  const count = slides.length;
  const selected = slides[current];
  const cited = evidence.filter((entry) => selected.evidenceIds.includes(entry.id));
  const illustrative = sourceScope.startsWith("demo-");
  const abstractOnly = sourceScope === "abstract" || sourceScope === "demo-abstract";

  function openDialog(kind: "source" | "graphic") {
    setDialogKind(kind);
    setZoom(1);
    dialog.current?.showModal();
  }

  function syncCurrent() {
    const element = viewport.current;
    if (!element?.clientWidth) return;
    const index = Math.min(count - 1, Math.max(0, Math.round(element.scrollLeft / element.clientWidth)));
    if (index === activeIndex.current) return;
    activeIndex.current = index;
    setCurrent(index);
  }

  function goTo(index: number) {
    const element = viewport.current;
    const slide = element?.children[index];
    if (!element || !slide) return;
    element.scrollTo({
      left: slideLeft(element, slide),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    let width = element.clientWidth;
    const resize = new ResizeObserver(() => {
      if (width === element.clientWidth) return;
      width = element.clientWidth;
      const slide = element.children[activeIndex.current];
      if (slide) element.scrollTo({ left: slideLeft(element, slide), behavior: "instant" });
    });

    resize.observe(element);
    return () => resize.disconnect();
  }, []);

  useLayoutEffect(() => {
    const element = viewport.current;
    const slide = element?.children[initialSlide];
    if (element && slide) element.scrollTo({ left: slideLeft(element, slide), behavior: "instant" });
  }, [initialSlide]);

  useLayoutEffect(() => {
    const element = viewport.current;
    const slide = element?.children[current];
    if (!element || !slide) return;
    const fit = () => {
      if (Math.abs(element.scrollLeft - slideLeft(element, slide)) > 1) return;
      element.style.height = `${Math.ceil(slide.getBoundingClientRect().height)}px`;
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(slide);
    element.addEventListener("scroll", fit, { passive: true });
    return () => {
      resize.disconnect();
      element.removeEventListener("scroll", fit);
    };
  }, [current]);

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (dialog.current?.open || (event.target instanceof HTMLElement && event.target.closest("input, textarea, [contenteditable]"))) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

    event.preventDefault();
    goTo(current + (event.key === "ArrowLeft" ? -1 : 1));
  }

  return (
    <section className="carousel" aria-label={`Slides for ${title}`} aria-roledescription="carousel"
      onKeyDown={handleKeys}>
      <div className="slide-viewport" role="group" aria-label="Slide viewport" tabIndex={0}
        ref={viewport} onScroll={syncCurrent}>
        {slides.map((slide, index) => (
          <div key={slide.heading} className="slide" role="group" aria-roledescription="slide"
            aria-label={`${index + 1} of ${count}`} aria-hidden={index !== current}>
            <div className="slide-kicker">
              <span className="slide-label">{slideLabels[slide.role]}</span>
              {abstractOnly && <span className="abstract-scope">Abstract only</span>}
            </div>
            <VisualExplainer slide={slide} evidence={evidence} illustrative={illustrative} legacy={summary.formatVersion === 1} active={index === current} />
            {slide.latex && <MathBlock latex={slide.latex} active={index === current} />}
          </div>
        ))}
      </div>
      <div className="slide-controls">
        <button type="button" className="arrow-control" aria-label="Previous slide"
          onClick={() => goTo(current - 1)} disabled={!interactive || current === 0}><ChevronLeft size={18} aria-hidden /></button>
        <div className="slide-dots" role="group" aria-label="Choose slide">
          {slides.map((slide, index) => (
            <button type="button" key={slide.heading} aria-label={`Go to slide ${index + 1}`}
              aria-current={index === current ? "true" : undefined} disabled={!interactive} onClick={() => goTo(index)}>
              <span />
            </button>
          ))}
        </div>
        <span className="slide-count" aria-live="polite" aria-atomic="true">
          <span className="sr-only">Slide </span>{current + 1} / {count}
        </span>
        <button type="button" className="arrow-control" aria-label="Next slide"
          onClick={() => goTo(current + 1)} disabled={!interactive || current === count - 1}><ChevronRight size={18} aria-hidden /></button>
      </div>
      <PostActions id={paperId} href={href} slide={current + 1} demo={illustrative} />
      <div className="visual-tools">
        <button className="card-action" type="button" disabled={!interactive} onClick={() => openDialog("source")}>
          <FileText size={15} aria-hidden /> View source
        </button>
        {detail && <button className="card-action" type="button" disabled={!interactive} onClick={() => openDialog("graphic")}>
          <Maximize2 size={15} aria-hidden /> Enlarge graphic
        </button>}
      </div>
      <dialog ref={dialog} className="visual-dialog" aria-labelledby={dialogTitle}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="visual-dialog-inner">
          <div className="visual-dialog-header">
            <h3 id={dialogTitle}>{dialogKind === "source" ? "Source evidence" : selected.heading}</h3>
            <button type="button" className="card-action" aria-label="Close" onClick={() => dialog.current?.close()}><X size={20} aria-hidden /></button>
          </div>
          {dialogKind === "graphic"
            ? <>
                <div className="graphic-zoom" role="group" aria-label="Graphic zoom">
                  <button type="button" className="card-action" aria-label="Zoom out"
                    disabled={zoom === 1} onClick={() => setZoom((value) => value - 0.5)}><ZoomOut size={17} aria-hidden /></button>
                  <output aria-label="Zoom level">{Math.round(zoom * 100)}%</output>
                  <button type="button" className="card-action" aria-label="Zoom in"
                    disabled={zoom === 2} onClick={() => setZoom((value) => value + 0.5)}><ZoomIn size={17} aria-hidden /></button>
                </div>
                <div className="graphic-pan" role="group" aria-label="Enlarged graphic" tabIndex={zoom > 1 ? 0 : undefined}>
                  <div style={{ width: `${zoom * 100}%` }}>
                    <div style={{ width: `${100 / zoom}%`, zoom }}>
                      <VisualExplainer slide={selected} evidence={evidence} illustrative={illustrative} enlarged legacy={summary.formatVersion === 1} />
                    </div>
                  </div>
                </div>
              </>
            : <ul className="source-list">
                {cited.map((entry) => {
                  const source = sourceRefs.find((reference) => reference.id === entry.sourceRefId);
                  return (
                    <li key={entry.id}>
                      <p>{entry.claim}</p>
                      {source?.url
                        ? <a href={source.url} target="_blank" rel="noreferrer noopener">{source.label} <ExternalLink size={14} aria-hidden /></a>
                        : <span>{source?.label}</span>}
                    </li>
                  );
                })}
              </ul>}
        </div>
      </dialog>
    </section>
  );
}
