'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import styles from './HeroSlideshow.module.css';

interface HeroSlide {
  src: string;
  alt: string;
  noHalftone?: boolean;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    src: '/imagens/HERO/hero-orange-vitoria-bw.png',
    alt: 'AVA Sem Limites — Vitória',
  },
  {
    src: '/imagens/HERO/Chuva_Help.PNG',
    alt: 'AVA Sem Limites — Good Goes On (Chuva)',
  },
  {
    src: '/imagens/HERO/Skate_Help.PNG',
    alt: 'AVA Sem Limites — Good Goes On (Skate)',
  },
  {
    src: '/imagens/HERO/hero-gola-ava-natural.jpg',
    alt: 'AVA Sem Limites — Detalhe Gola Algodão Fio 30.1',
    noHalftone: true,
  },
];

const AUTOPLAY_INTERVAL_MS = 6000;

export default function HeroSlideshow() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  return (
    <div
      className={styles.slidesLayer}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      aria-roledescription="carousel"
      aria-label="Destaques AVA Sem Limites"
    >
      {HERO_SLIDES.map((slide, idx) => {
        const isActive = idx === activeIndex;
        return (
          <div
            key={slide.src}
            className={`${styles.slide} ${isActive ? styles.slideActive : ''} ${isActive && slide.noHalftone ? styles.slideActiveNoHalftone : ''}`}
            aria-hidden={!isActive}
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              priority={idx === 0}
              sizes="(max-width: 768px) 0vw, 100vw"
              className={styles.slideImage}
            />
          </div>
        );
      })}

      <button
        type="button"
        onClick={goPrev}
        className={`${styles.navArrow} ${styles.navPrev}`}
        aria-label="Slide anterior"
      >
        ‹
      </button>

      <button
        type="button"
        onClick={goNext}
        className={`${styles.navArrow} ${styles.navNext}`}
        aria-label="Próximo slide"
      >
        ›
      </button>

      <div className={styles.dotsBar} role="tablist" aria-label="Selecionar banner">
        {HERO_SLIDES.map((slide, idx) => (
          <button
            key={slide.src}
            type="button"
            role="tab"
            aria-selected={idx === activeIndex}
            aria-label={`Ver banner ${idx + 1} de ${HERO_SLIDES.length}`}
            onClick={() => setActiveIndex(idx)}
            className={`${styles.dot} ${idx === activeIndex ? styles.dotActive : ''}`}
          />
        ))}
      </div>
    </div>
  );
}
