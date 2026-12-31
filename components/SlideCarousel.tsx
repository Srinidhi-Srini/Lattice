"use client";

import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Slides } from "@/lib/types";
import { MathBlock } from "./MathBlock";

const slideLabels = {
  hook: "Research question",
  context: "Context",
  idea: "Central idea",
  method: "Method",
  theorem: "Theorem",
  evidence: "Evidence",
  result: "Result",
  takeaway: "Takeaway",
};

export function SlideCarousel({ slides, title }: { slides: Slides; title: string }) {
  const [current, setCurrent] = useState(0);
  const activeIndex = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);
  const count = slides.length;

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
    if (!element || index < 0 || index >= count) return;
    element.scrollTo({
      left: index * element.clientWidth,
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
      element.scrollTo({ left: activeIndex.current * width, behavior: "instant" });
    });

    resize.observe(element);
    return () => resize.disconnect();
  }, []);

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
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
            <span className="slide-label">{slideLabels[slide.type]}</span>
            <h3>{slide.heading}</h3>
            <p>{slide.body}</p>
            {slide.latex && <MathBlock latex={slide.latex} active={index === current} />}
            <span className="slide-source"><FileText size={13} aria-hidden />{slide.sourceLabel}</span>
          </div>
        ))}
      </div>
      <div className="slide-controls">
        <button type="button" className="arrow-control" aria-label="Previous slide"
          onClick={() => goTo(current - 1)} disabled={current === 0}><ChevronLeft size={18} aria-hidden /></button>
        <div className="slide-dots" role="group" aria-label="Choose slide">
          {slides.map((slide, index) => (
            <button type="button" key={slide.heading} aria-label={`Go to slide ${index + 1}`}
              aria-current={index === current ? "true" : undefined} onClick={() => goTo(index)}>
              <span />
            </button>
          ))}
        </div>
        <span className="slide-count" aria-live="polite" aria-atomic="true">
          <span className="sr-only">Slide </span>{current + 1} / {count}
        </span>
        <button type="button" className="arrow-control" aria-label="Next slide"
          onClick={() => goTo(current + 1)} disabled={current === count - 1}><ChevronRight size={18} aria-hidden /></button>
      </div>
    </section>
  );
}
