import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  HeartPulse,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trophy,
  Zap
} from './GoogleIcon';
import GoogleIcon from './GoogleIcon';
import LanguageSelector from './LanguageSelector';
import ThemeToggle from './ThemeToggle';
import { useI18n } from '../i18n/I18nContext';

function Reveal({ children, variant = 'up', delayMs = 0, className = '' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const baseClass =
    variant === 'left'
      ? 'scroll-reveal-left'
      : variant === 'right'
        ? 'scroll-reveal-right'
        : 'scroll-reveal';

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`${baseClass} ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

function ParallaxPhotoBand({
  imageSrc,
  imageAlt,
  id,
  minHeightClass = 'min-h-[480px] sm:min-h-[580px]',
  overlayClass = 'bg-gradient-to-r from-[#0B1120]/80 via-[#0B1120]/45 to-[#0B1120]/25',
  children
}) {
  const sectionRef = useRef(null);
  const [progress, setProgress] = useState(0.5);

  useEffect(() => {
    let rafId = null;
    const update = () => {
      rafId = null;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = (vh - rect.top) / (vh + rect.height);
      const clamped = Math.max(0, Math.min(1, raw));
      setProgress(clamped);
    };

    const onScroll = () => {
      if (rafId == null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId != null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const translateY = (progress - 0.5) * -88;
  const scale = 1.05 + progress * 0.08;

  return (
    <section
      id={id}
      ref={sectionRef}
      className={`relative w-full ${minHeightClass} overflow-hidden flex items-center`}
    >
      <div
        className="pointer-events-none absolute -inset-y-16 inset-x-0 will-change-transform"
        style={{
          transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`
        }}
      >
        <img
          src={imageSrc}
          alt={imageAlt}
          className="w-full h-full object-cover object-center"
        />
      </div>
      <div className={`pointer-events-none absolute inset-0 ${overlayClass}`} />
      <div className="relative z-10 w-full">{children}</div>
    </section>
  );
}

export default function LandingView({ onNavigateToLogin, onNavigateToRegister }) {
  const { t, L } = useI18n();
  const [activeCoachTab, setActiveCoachTab] = useState('planner');
  const [selectedSport, setSelectedSport] = useState('RUN_WALK');
  const [selectedTelemetryZone, setSelectedTelemetryZone] = useState('Z2');
  const [openFaqIdx, setOpenFaqIdx] = useState(-1);
  const [scrollY, setScrollY] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [mobileSlide, setMobileSlide] = useState(0);
  const [mobileAutoPlay, setMobileAutoPlay] = useState(true);
  const [mobileFullLanding, setMobileFullLanding] = useState(false);
  const touchStartXRef = useRef(null);

  const coachTabs = [
    {
      id: 'planner',
      badge: t('landing.tabs.plannerBadge'),
      title: t('landing.tabs.plannerTitle'),
      desc: t('landing.tabs.plannerDesc'),
      image: '/images/coach-cycling.jpg',
      imageAlt: t('landing.tabs.plannerTitle'),
      highlightTitle: t('landing.tabs.plannerHiTitle'),
      highlightSub: t('landing.tabs.plannerHiSub'),
      highlightTag: t('landing.tabs.plannerHiTag'),
      progressDemo: 35,
      statusItems: [
        { label: t('landing.tabs.plannerS1L'), value: t('landing.tabs.plannerS1V'), tone: 'text-emerald-700 bg-emerald-50' },
        { label: t('landing.tabs.plannerS2L'), value: t('landing.tabs.plannerS2V'), tone: 'text-amber-700 bg-amber-50' },
        { label: t('landing.tabs.plannerS3L'), value: t('landing.tabs.plannerS3V'), tone: 'text-[#EA580C] bg-orange-50' }
      ]
    },
    {
      id: 'replan',
      badge: t('landing.tabs.replanBadge'),
      title: t('landing.tabs.replanTitle'),
      desc: t('landing.tabs.replanDesc'),
      image: '/images/recovery-wellness.jpg',
      imageAlt: t('landing.tabs.replanTitle'),
      highlightTitle: t('landing.tabs.replanHiTitle'),
      highlightSub: t('landing.tabs.replanHiSub'),
      highlightTag: t('landing.tabs.replanHiTag'),
      progressDemo: 64,
      statusItems: [
        { label: t('landing.tabs.replanS1L'), value: t('landing.tabs.replanS1V'), tone: 'text-emerald-700 bg-emerald-50' },
        { label: t('landing.tabs.replanS2L'), value: t('landing.tabs.replanS2V'), tone: 'text-cyan-700 bg-cyan-50' },
        { label: t('landing.tabs.replanS3L'), value: t('landing.tabs.replanS3V'), tone: 'text-[#EA580C] bg-orange-50' }
      ]
    },
    {
      id: 'load',
      badge: t('landing.tabs.loadBadge'),
      title: t('landing.tabs.loadTitle'),
      desc: t('landing.tabs.loadDesc'),
      image: '/images/hero-runner.jpg',
      imageAlt: t('landing.tabs.loadTitle'),
      highlightTitle: t('landing.tabs.loadHiTitle'),
      highlightSub: t('landing.tabs.loadHiSub'),
      highlightTag: t('landing.tabs.loadHiTag'),
      progressDemo: 78,
      statusItems: [
        { label: t('landing.tabs.loadS1L'), value: t('landing.tabs.loadS1V'), tone: 'text-amber-700 bg-amber-50' },
        { label: t('landing.tabs.loadS2L'), value: t('landing.tabs.loadS2V'), tone: 'text-sky-700 bg-sky-50' },
        { label: t('landing.tabs.loadS3L'), value: t('landing.tabs.loadS3V'), tone: 'text-emerald-700 bg-emerald-50' }
      ]
    },
    {
      id: 'tracking',
      badge: t('landing.tabs.trackBadge'),
      title: t('landing.tabs.trackTitle'),
      desc: t('landing.tabs.trackDesc'),
      image: '/images/swim-endurance.jpg',
      imageAlt: t('landing.tabs.trackTitle'),
      highlightTitle: t('landing.tabs.trackHiTitle'),
      highlightSub: t('landing.tabs.trackHiSub'),
      highlightTag: t('landing.tabs.trackHiTag'),
      progressDemo: 72,
      statusItems: [
        { label: t('landing.tabs.trackS1L'), value: t('landing.tabs.trackS1V'), tone: 'text-emerald-700 bg-emerald-50' },
        { label: t('landing.tabs.trackS2L'), value: t('landing.tabs.trackS2V'), tone: 'text-slate-700 bg-slate-100' },
        { label: t('landing.tabs.trackS3L'), value: t('landing.tabs.trackS3V'), tone: 'text-amber-700 bg-amber-50' }
      ]
    },
    {
      id: 'garmin',
      badge: t('landing.tabs.garminBadge'),
      title: t('landing.tabs.garminTitle'),
      desc: t('landing.tabs.garminDesc'),
      image: '/images/bike-real.jpg',
      imgClass: 'object-[50%_54%]',
      imageAlt: t('landing.tabs.garminTitle'),
      highlightTitle: t('landing.tabs.garminHiTitle'),
      highlightSub: t('landing.tabs.garminHiSub'),
      highlightTag: t('landing.tabs.garminHiTag'),
      progressDemo: 92,
      statusItems: [
        { label: t('landing.tabs.garminS1L'), value: t('landing.tabs.garminS1V'), tone: 'text-cyan-700 bg-cyan-50' },
        { label: t('landing.tabs.garminS2L'), value: t('landing.tabs.garminS2V'), tone: 'text-[#EA580C] bg-orange-50' },
        { label: t('landing.tabs.garminS3L'), value: t('landing.tabs.garminS3V'), tone: 'text-emerald-700 bg-emerald-50' }
      ]
    }
  ];

  const modalityShowcase = [
    { id: 'RUN_WALK', icon: 'directions_run', image: '/images/hero-runner.jpg', pillTone: 'text-rose-700 bg-rose-50 border-rose-200/80' },
    { id: 'CYCLING', icon: 'directions_bike', image: '/images/bike-real.jpg', imgClass: 'object-[50%_58%]', pillTone: 'text-emerald-700 bg-emerald-50 border-emerald-200/80' },
    { id: 'SWIMMING', icon: 'pool', image: '/images/swim-endurance.jpg', pillTone: 'text-cyan-700 bg-cyan-50 border-cyan-200/80' },
    { id: 'GYM_STRENGTH', icon: 'fitness_center', image: '/images/recovery-wellness.jpg', pillTone: 'text-amber-700 bg-amber-50 border-amber-200/80' },
    { id: 'MULTISPORT', icon: 'emoji_events', image: '/images/coach-cycling.jpg', pillTone: 'text-[#EA580C] bg-orange-50 border-orange-200/80' }
  ].map((item) => ({
    ...item,
    label: t(`landing.sports.${item.id}.label`),
    headline: t(`landing.sports.${item.id}.headline`),
    desc: t(`landing.sports.${item.id}.desc`),
    metrics: [
      t(`landing.sports.${item.id}.m1`),
      t(`landing.sports.${item.id}.m2`),
      t(`landing.sports.${item.id}.m3`)
    ]
  }));

  const faqItems = Array.isArray(t('landing.faq')) ? t('landing.faq') : [];
  const highlightItems = Array.isArray(t('landing.highlights')) ? t('landing.highlights') : [];

  const currentTab = coachTabs.find((tb) => tb.id === activeCoachTab) || coachTabs[0];
  const activeSport = modalityShowcase.find((m) => m.id === selectedSport) || modalityShowcase[0];

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY || 0;
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        setScrollY(y);
        setScrollProgress(Math.min(100, Math.round((y / max) * 100)));
        ticking = false;
      });
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const mobileSlides = [
    {
      id: 'pace',
      image: '/images/hero-runner.jpg',
      imgClass: 'object-center',
      eyebrow: L('CORRIDA • TRIATLO • FORÇA', 'RUN • TRIATHLON • STRENGTH', 'CARRERA • TRIATLÓN • FUERZA'),
      title: L('Seu plano de treino, no seu ritmo real.', 'Your training plan, at your real pace.', 'Tu plan de entrenamiento, a tu ritmo real.'),
      subtitle: L('Periodização inteligente adaptada à sua rotina e evolução.', 'Smart periodization tailored to your routine and progress.', 'Periodización inteligente adaptada a tu rutina y progreso.'),
      chip: L('8.2 km • 04:08/km • 168 bpm', '8.2 km • 04:08/km • 168 bpm', '8.2 km • 04:08/km • 168 bpm')
    },
    {
      id: 'bike',
      image: '/images/bike-real.jpg',
      imgClass: 'object-[50%_54%]',
      eyebrow: L('GARMIN CONNECT (.FIT) + GPS', 'GARMIN CONNECT (.FIT) + GPS', 'GARMIN CONNECT (.FIT) + GPS'),
      title: L('Cada pedal, corrida e nado no radar.', 'Every ride, run and swim tracked.', 'Cada rodada, carrera y nado bajo control.'),
      subtitle: L('Importe do relógio com mapas gratuitos, splits e zonas.', 'Sync from your watch with free maps, splits and zones.', 'Sincroniza desde tu reloj con mapas gratis, splits y zonas.'),
      chip: L('FTP • Zonas FC • Mapas GPS', 'FTP • HR Zones • GPS Maps', 'FTP • Zonas FC • Mapas GPS')
    },
    {
      id: 'health',
      image: '/images/recovery-wellness.jpg',
      imgClass: 'object-center',
      eyebrow: L('CARGA ACWR • SAÚDE • COACH IA', 'ACWR LOAD • HEALTH • AI COACH', 'CARGA ACWR • SALUD • COACH IA'),
      title: L('Evolua forte sem passar do limite.', 'Build strength without burning out.', 'Progresa fuerte sin pasarte del límite.'),
      subtitle: L('Monitor de fadiga e ajuste automático se perder um treino.', 'Fatigue monitor and auto-replan whenever life gets busy.', 'Monitor de fatiga y ajuste automático si pierdes una sesión.'),
      chip: L('ATL / CTL • PAR-Q+ • Reajuste', 'ATL / CTL • PAR-Q+ • Replan', 'ATL / CTL • PAR-Q+ • Reajuste')
    },
    {
      id: 'badges',
      image: '/images/swim-endurance.jpg',
      imgClass: 'object-center',
      eyebrow: L('205 BADGES • RECORDES PESSOAIS', '205 BADGES • PERSONAL RECORDS', '205 INSIGNIAS • RÉCORDS'),
      title: L('Da primeira volta aos 226 km.', 'From your first lap to 226 km.', 'Desde tu primera vuelta hasta los 226 km.'),
      subtitle: L('Conquiste medalhas, quebre recordes e acompanhe o Dashboard.', 'Unlock badges, beat PRs and track progress in your Dashboard.', 'Desbloquea insignias, rompe marcas y sigue tu Dashboard.'),
      chip: L('205 Conquistas • RPs Auto', '205 Badges • Auto PRs', '205 Logros • Récords')
    }
  ];

  useEffect(() => {
    if (!mobileAutoPlay || mobileFullLanding) return undefined;
    const timer = window.setInterval(() => {
      setMobileSlide((prev) => (prev + 1) % mobileSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [mobileAutoPlay, mobileFullLanding, mobileSlides.length]);

  const handleMobileTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleMobileTouchEnd = (e) => {
    if (touchStartXRef.current == null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (endX == null) return;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 42) return;
    setMobileAutoPlay(false);
    setMobileSlide((prev) =>
      delta < 0
        ? (prev + 1) % mobileSlides.length
        : (prev - 1 + mobileSlides.length) % mobileSlides.length
    );
  };

  const scrolledHeader = scrollY > 48;
  const heroBgY = Math.min(90, scrollY * 0.24);
  const heroBgScale = 1.03 + Math.min(0.11, scrollY * 0.00018);
  const heroCardParallaxY = Math.max(-34, -scrollY * 0.07);
  const activeMobileSlide = mobileSlides[mobileSlide] || mobileSlides[0];

  return (
    <div className="min-h-[100dvh] bg-white dark:bg-[#0B1120] text-[#111827] dark:text-slate-100 font-['Inter'] overflow-x-clip selection:bg-orange-100 dark:selection:bg-orange-500/30 selection:text-[#EA580C] dark:selection:text-orange-300 transition-colors">
      {/* Mobile Native-App Onboarding (< md, unless user expands full presentation) */}
      {!mobileFullLanding && (
        <section
          onTouchStart={handleMobileTouchStart}
          onTouchEnd={handleMobileTouchEnd}
          className="md:hidden relative min-h-[100dvh] h-[100dvh] w-full overflow-hidden bg-[#0B1120] text-white flex flex-col justify-between select-none"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          {/* Full-Bleed Slide Photos with Crossfade */}
          {mobileSlides.map((slide, idx) => (
            <img
              key={slide.id}
              src={slide.image}
              alt={slide.title}
              className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${slide.imgClass} transition-all duration-700 ease-out ${
                idx === mobileSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
              }`}
            />
          ))}

          {/* Atmospheric Scrims (clear photo center, high legibility top & bottom) */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B1120]/75 via-transparent to-[#0B1120]/95" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-[#0B1120] via-[#0B1120]/82 to-transparent" />

          {/* Top Bar: Clean Brand + Language Selector */}
          <div className="relative z-10 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] space-y-2.5">
            {/* Stories-style 4-segment progress track */}
            <div className="grid grid-cols-4 gap-1.5">
              {mobileSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`${idx + 1}`}
                  onClick={() => {
                    setMobileAutoPlay(false);
                    setMobileSlide(idx);
                  }}
                  className="h-1 rounded-full bg-white/25 overflow-hidden cursor-pointer"
                >
                  {idx < mobileSlide && <div className="h-full w-full bg-[#F97316]" />}
                  {idx === mobileSlide && (
                    <div
                      key={`${slide.id}-${mobileAutoPlay ? 'play' : 'pause'}`}
                      className={`h-full w-full bg-[#F97316] ${mobileAutoPlay ? 'story-progress-fill' : ''}`}
                    />
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#111827]/90 backdrop-blur-md border border-white/20 flex items-center justify-center font-bold font-['Outfit'] text-[#F97316] text-lg shadow-sm">
                  E
                </div>
                <div className="leading-tight">
                  <div className="font-['Outfit'] font-extrabold tracking-tight text-lg leading-none flex items-baseline text-white">
                    efr
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] to-[#FDBA74] font-black">
                      a
                    </span>
                  </div>
                  <div className="text-[10px] font-medium tracking-[0.12em] text-white/75">
                    HEALTH &amp; SPORTS
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <ThemeToggle variant="transparent" className="w-8 h-8" />
                <LanguageSelector variant="transparent" />
              </div>
            </div>
          </div>

          {/* Bottom Onboarding Dock (Thumb Zone — clean CTA with room for athlete photo) */}
          <div className="relative z-10 px-5 pb-[calc(1.1rem+env(safe-area-inset-bottom))] space-y-3.5">
            {/* Metric Chip + Subtle Prev/Next Slide Controls */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-white/95 tabular-nums">
                {activeMobileSlide.chip}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={L('Anterior', 'Previous', 'Anterior')}
                  onClick={() => {
                    setMobileAutoPlay(false);
                    setMobileSlide((prev) => (prev - 1 + mobileSlides.length) % mobileSlides.length);
                  }}
                  className="w-7 h-7 rounded-full bg-white/12 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white/90 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label={L('Próximo', 'Next', 'Siguiente')}
                  onClick={() => {
                    setMobileAutoPlay(false);
                    setMobileSlide((prev) => (prev + 1) % mobileSlides.length);
                  }}
                  className="w-7 h-7 rounded-full bg-white/12 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white/90 transition cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Concise Headline & Single-Line Subtitle */}
            <div key={activeMobileSlide.id} className="space-y-1.5 animate-fade-in">
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#FDBA74]">
                {activeMobileSlide.eyebrow}
              </div>
              <h1 className="text-[26px] font-extrabold font-['Outfit'] tracking-tight text-white leading-[1.12]">
                {activeMobileSlide.title}
              </h1>
              <p className="text-[14px] text-slate-200 leading-snug">
                {activeMobileSlide.subtitle}
              </p>
            </div>

            {/* Primary CTA + Compact Secondary Action */}
            <div className="space-y-2 pt-0.5">
              <button
                type="button"
                onClick={onNavigateToLogin}
                className="w-full min-h-[48px] bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.99] text-white font-semibold font-['Outfit'] text-[15px] px-6 py-3 rounded-2xl transition flex items-center justify-center gap-2 shadow-xl shadow-orange-950/35 cursor-pointer"
              >
                <span>{t('landing.ctaPrimary')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={onNavigateToRegister}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/18 border border-white/20 text-[13px] font-medium text-white transition cursor-pointer"
                >
                  {L('Criar conta grátis', 'Free account', 'Cuenta gratis')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileFullLanding(true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-xs font-medium text-white/75 hover:text-white transition cursor-pointer py-2 px-2"
                >
                  {L('Apresentação completa ↓', 'Full overview ↓', 'Ver completo ↓')}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Desktop Full Presentation (or Mobile Expanded Mode) */}
      <div className={mobileFullLanding ? 'block' : 'hidden md:block'}>
        {mobileFullLanding && (
          <div className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
            <button
              type="button"
              onClick={() => {
                setMobileFullLanding(false);
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}
              className="px-4 py-2 rounded-full bg-[#111827]/95 text-white text-xs font-semibold border border-white/20 shadow-xl backdrop-blur-md cursor-pointer"
            >
              {L('← Voltar ao resumo app', '← Back to app intro', '← Volver al resumen app')}
            </button>
          </div>
        )}
      {/* 1. Floating Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 pt-[env(safe-area-inset-top)] transition-all duration-300 ${
          scrolledHeader
            ? 'bg-white/88 dark:bg-[#0B1120]/90 backdrop-blur-xl border-b border-slate-200/75 dark:border-slate-800/80 shadow-xs text-[#111827] dark:text-white'
            : 'bg-gradient-to-b from-black/50 via-black/20 to-transparent border-b border-transparent text-white'
        }`}
      >
        <div
          className="h-[2px] bg-gradient-to-r from-[#F97316] via-amber-400 to-emerald-500 transition-[width] duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#111827] border border-white/15 flex items-center justify-center font-bold font-['Outfit'] text-[#F97316] text-base sm:text-lg shadow-xs">
              E
            </div>
            <div className="leading-tight">
              <div className={`font-['Outfit'] font-extrabold tracking-tight text-base sm:text-lg leading-none flex items-baseline transition-colors ${
                scrolledHeader ? 'text-[#111827] dark:text-white' : 'text-white'
              }`}>
                efr
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] to-[#FDBA74] font-black">
                  a
                </span>
              </div>
              <div className={`hidden min-[380px]:block text-[10px] font-medium tracking-[0.12em] transition-colors ${
                scrolledHeader ? 'text-slate-500 dark:text-slate-400' : 'text-white/80'
              }`}>
                HEALTH &amp; SPORTS
              </div>
            </div>
          </div>

          <nav className={`hidden md:flex items-center gap-6 text-sm font-medium transition-colors ${
            scrolledHeader ? 'text-slate-600 dark:text-slate-300' : 'text-white/90'
          }`}>
            <a href="#treinador" className={scrolledHeader ? 'hover:text-[#111827] dark:hover:text-white transition' : 'hover:text-white transition'}>{t('landing.navCoach')}</a>
            <a href="#telemetria" className={scrolledHeader ? 'hover:text-[#111827] dark:hover:text-white transition' : 'hover:text-white transition'}>{t('landing.navTelemetry')}</a>
            <a href="#saude-banner" className={scrolledHeader ? 'hover:text-[#111827] dark:hover:text-white transition' : 'hover:text-white transition'}>{t('landing.navHealth')}</a>
            <a href="#modalidades" className={scrolledHeader ? 'hover:text-[#111827] dark:hover:text-white transition' : 'hover:text-white transition'}>{t('landing.navSports')}</a>
            <a href="#duvidas" className={scrolledHeader ? 'hover:text-[#111827] dark:hover:text-white transition' : 'hover:text-white transition'}>{t('landing.navFaq')}</a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 select-none [-webkit-tap-highlight-color:transparent]">
            <ThemeToggle variant={scrolledHeader ? 'light' : 'transparent'} className="w-8 h-8" />
            <LanguageSelector variant={scrolledHeader ? 'light' : 'transparent'} />

            <button
              type="button"
              onClick={onNavigateToRegister}
              className={`min-h-[38px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full text-[13px] sm:text-sm font-medium sm:font-semibold transition active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                scrolledHeader
                  ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  : 'text-white/95 hover:bg-white/15'
              }`}
            >
              {t('landing.createAccount')}
            </button>
            <button
              type="button"
              onClick={onNavigateToLogin}
              className={`min-h-[38px] text-[13px] sm:text-sm font-semibold font-['Outfit'] px-3.5 sm:px-5 py-2 rounded-full transition-all duration-200 active:scale-[0.98] flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap ${
                scrolledHeader
                  ? 'bg-[#111827] dark:bg-[#F97316] hover:bg-[#F97316] dark:hover:bg-[#EA580C] text-white'
                  : 'bg-[#F97316] hover:bg-[#EA580C] text-white'
              }`}
            >
              <span>{t('landing.signIn')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Full-Bleed Hero */}
      <section className="relative min-h-[460px] sm:min-h-[88vh] pt-[calc(5rem+env(safe-area-inset-top))] pb-8 sm:pt-32 sm:pb-24 px-4 sm:px-6 flex items-center overflow-hidden bg-[#0F172A]">
        <div
          className="pointer-events-none absolute -top-12 -bottom-24 inset-x-0 will-change-transform"
          style={{
            transform: `translate3d(0, ${heroBgY.toFixed(1)}px, 0) scale(${heroBgScale.toFixed(3)})`
          }}
        >
          <img
            src="/images/hero-runner.jpg"
            alt={t('landing.heroTitleAccent')}
            className="w-full h-full object-cover object-center"
          />
        </div>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1120]/88 via-[#0B1120]/58 to-[#0B1120]/25" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/75 via-transparent to-[#0B1120]/25" />

        <div className="max-w-6xl mx-auto w-full relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-4 sm:space-y-6 text-center lg:text-left animate-fade-in">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-xs sm:text-[13px] font-medium text-white/95">
              <Sparkles className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
              <span>{t('landing.heroPill')}</span>
            </div>

            <h1 className="text-[28px] sm:text-5xl lg:text-[58px] font-bold sm:font-extrabold font-['Outfit'] tracking-[-0.025em] text-white leading-[1.12] text-balance">
              {t('landing.heroTitlePrefix')}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] via-amber-300 to-[#FDBA74]">
                {t('landing.heroTitleAccent')}
              </span>
            </h1>

            <p className="text-sm sm:text-lg text-slate-200 leading-[1.58] max-w-xl mx-auto lg:mx-0 text-pretty">
              {t('landing.heroDesc')}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-2.5 sm:gap-3 pt-1 select-none [-webkit-tap-highlight-color:transparent]">
              <button
                type="button"
                onClick={onNavigateToLogin}
                className="w-full sm:w-auto min-h-[48px] justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-semibold font-['Outfit'] text-[15px] sm:text-base px-7 py-3 rounded-2xl sm:rounded-full transition-all duration-200 active:scale-[0.99] flex items-center gap-2 shadow-xl shadow-orange-950/30 hover:-translate-y-0.5 cursor-pointer"
              >
                <span>{t('landing.ctaPrimary')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onNavigateToRegister}
                className="w-full sm:w-auto min-h-[48px] justify-center bg-white/14 hover:bg-white/24 backdrop-blur-md text-white font-medium sm:font-semibold font-['Outfit'] text-[15px] sm:text-base px-7 py-3 rounded-2xl sm:rounded-full border border-white/25 transition active:scale-[0.99] cursor-pointer"
              >
                {t('landing.ctaSecondary')}
              </button>
            </div>

            <div className="hidden sm:flex flex-wrap items-center justify-center lg:justify-start gap-x-4 sm:gap-x-5 gap-y-2 pt-1 text-[13px] font-medium text-slate-100/95">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                {t('landing.check1')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                {t('landing.check2')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                {t('landing.check3')}
              </span>
            </div>
          </div>

          <div
            className="lg:col-span-5 flex flex-col gap-3 items-stretch sm:items-end transition-transform duration-150 max-sm:!transform-none max-w-md mx-auto w-full lg:max-w-none"
            style={{ transform: `translate3d(0, ${heroCardParallaxY.toFixed(1)}px, 0)` }}
          >
            <div className="hidden sm:block sm:animate-float-slow w-full sm:max-w-[310px] bg-white/95 dark:bg-[#111827]/95 backdrop-blur-xl rounded-2xl p-3.5 sm:p-4 border border-white/80 dark:border-slate-700/90 shadow-2xl">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-['Outfit'] font-semibold text-[#111827] dark:text-white truncate">
                  <Trophy className="w-4 h-4 text-[#F97316] shrink-0" />
                  {t('landing.demoEvent')}
                </span>
                <span className="font-sans tabular-nums text-xs font-bold text-[#EA580C]">68%</span>
              </div>
              <div className="relative h-2 w-full bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F97316] via-amber-500 to-emerald-500 relative overflow-hidden"
                  style={{ width: '68%' }}
                >
                  <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent event-loading-shimmer" />
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                <span>{t('landing.demoEventWorkouts')}</span>
                <span className="font-sans font-semibold text-slate-800 dark:text-slate-100">84 / 120 km</span>
              </div>
            </div>

            <div className="w-full sm:max-w-[300px] bg-white/95 dark:bg-[#111827]/95 backdrop-blur-xl rounded-2xl overflow-hidden border border-white/80 dark:border-slate-700/90 shadow-2xl">
              <div className="bg-gradient-to-br from-emerald-100 via-emerald-200/70 to-teal-100 dark:from-emerald-950/85 dark:via-emerald-900/60 dark:to-teal-950/80 text-emerald-950 dark:text-emerald-100 border-b border-emerald-200/90 dark:border-emerald-800/70 px-3 py-2 grid grid-cols-[1fr_auto_1fr] items-center">
                <div className="flex items-center justify-start">
                  <span className="p-1 rounded-lg bg-white/85 dark:bg-slate-900/80 border border-emerald-300/80 dark:border-emerald-700/70 text-emerald-800 dark:text-emerald-300 inline-flex items-center justify-center shadow-2xs">
                    <GoogleIcon name="done_all" className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="flex justify-center">
                  <GoogleIcon name="directions_run" className="w-9 h-9 text-[34px]! text-emerald-700 dark:text-emerald-400" style={{ lineHeight: 1 }} />
                </div>
                <div className="flex items-center justify-end gap-1">
                  <span className="p-1 rounded-lg bg-white/85 dark:bg-slate-900/80 border border-emerald-300/80 dark:border-emerald-700/70 text-emerald-800 dark:text-emerald-300 inline-flex items-center justify-center shadow-2xs">
                    <GoogleIcon name="info" className="w-3.5 h-3.5" />
                  </span>
                  <span className="p-1 rounded-lg bg-white/95 dark:bg-slate-900/85 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200 dark:ring-emerald-700/60 inline-flex items-center justify-center shadow-2xs">
                    <GoogleIcon name="sentiment_satisfied" filled className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
              <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 text-[13px] font-semibold font-sans tracking-tight text-center text-[#111827] dark:text-white truncate">
                {t('landing.demoCardTitle')}
              </div>
              <div className="px-3 pt-2 pb-2.5 space-y-1.5 font-sans text-[12px] tabular-nums">
                <div className="grid grid-cols-[1fr_24px_1fr] items-center text-center pb-0.5 border-b border-slate-100/80 dark:border-slate-800">
                  <span className="text-[9px] font-normal uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {L('Planejado', 'Planned', 'Planeado')}
                  </span>
                  <span />
                  <span className="text-[9px] font-normal uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {L('Realizado', 'Actual', 'Realizado')}
                  </span>
                </div>
                <div className="grid grid-cols-[1fr_24px_1fr] items-center text-center">
                  <span className="font-normal text-slate-700 dark:text-slate-300">8.0 km</span>
                  <GoogleIcon name="add_road" filled className="w-4 h-4 mx-auto text-[#8B4513] dark:text-amber-500" />
                  <span className="text-[#15803D] dark:text-emerald-400 font-bold">8.2 km</span>
                </div>
                <div className="grid grid-cols-[1fr_24px_1fr] items-center text-center">
                  <span className="font-normal text-slate-700 dark:text-slate-300">0:34:00</span>
                  <GoogleIcon name="timer" className="w-4 h-4 mx-auto text-blue-600 dark:text-sky-400" />
                  <span className="text-[#15803D] dark:text-emerald-400 font-bold">33:45</span>
                </div>
                <div className="grid grid-cols-[1fr_24px_1fr] items-center text-center">
                  <span className="font-normal text-slate-700 dark:text-slate-300">04:15/km</span>
                  <GoogleIcon name="bolt" filled className="w-4 h-4 mx-auto text-yellow-500" />
                  <span className="text-[#15803D] dark:text-emerald-400 font-bold">04:08/km</span>
                </div>
                <div className="grid grid-cols-[1fr_24px_1fr] items-center text-center">
                  <span className="font-normal text-slate-700 dark:text-slate-300">{t('landing.demoIntensity')}</span>
                  <GoogleIcon name="favorite" filled className="w-4 h-4 mx-auto text-red-500" />
                  <span className="font-semibold text-[#111827] dark:text-white">168 bpm</span>
                </div>
              </div>
              <div className="bg-slate-50/90 dark:bg-slate-800/70 border-t border-slate-100 dark:border-slate-800 px-3 py-1.5 space-y-1">
                <div className="w-full h-1 bg-slate-200/80 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full w-full bg-[#16A34A] rounded-full" />
                </div>
                <div className="flex items-center justify-between text-[10px] font-sans tabular-nums text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-0.5 font-bold text-[#111827] dark:text-slate-100">
                    <GoogleIcon name="bolt" filled className="w-3 h-3 text-[#F97316]" />
                    64 TSS <span className="text-[#15803D] dark:text-emerald-400 font-semibold">(+200m)</span>
                  </span>
                  <span className="font-semibold">3 {L('etapas', 'stages', 'etapas')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Modular Feature Tabs */}
      <section id="treinador" className="py-14 sm:py-24 px-4 sm:px-6 bg-white dark:bg-[#0B1120] transition-colors">
        <div className="max-w-6xl mx-auto space-y-8 sm:space-y-10">
          <Reveal className="max-w-2xl space-y-2.5">
            <span className="text-xs font-bold text-[#EA580C] uppercase tracking-[0.08em]">
              {t('landing.coachSectionEyebrow')}
            </span>
            <h2 className="text-[26px] sm:text-4xl font-extrabold font-['Outfit'] tracking-tight text-[#111827] dark:text-white leading-[1.15] text-balance">
              {t('landing.coachSectionTitle')}
            </h2>
          </Reveal>

          {/* Mobile compact tab selector (avoids long scrolling stack on phones) */}
          <div className="lg:hidden space-y-3">
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1 select-none [-webkit-tap-highlight-color:transparent]">
              {coachTabs.map((tab) => {
                const isActive = tab.id === activeCoachTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCoachTab(tab.id)}
                    className={`shrink-0 min-h-[38px] px-3.5 py-2 rounded-full text-xs font-semibold font-['Outfit'] border transition cursor-pointer ${
                      isActive
                        ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#111827] dark:border-[#F97316] shadow-xs'
                        : 'bg-[#F6F5F1] dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {tab.badge}
                  </button>
                );
              })}
            </div>
            <div className="bg-[#F6F5F1] dark:bg-[#111827] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <div className="text-xs font-bold text-[#EA580C] uppercase tracking-wider">
                {currentTab.badge}
              </div>
              <h3 className="text-lg font-bold font-['Outfit'] text-[#111827] dark:text-white leading-snug">
                {currentTab.title}
              </h3>
              <p className="text-[15px] text-slate-700 dark:text-slate-300 leading-[1.6] text-pretty">
                {currentTab.desc}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 items-center">
            <Reveal variant="left" className="hidden lg:block lg:col-span-5 space-y-2.5">
              {coachTabs.map((tab) => {
                const isActive = tab.id === activeCoachTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCoachTab(tab.id)}
                    className={`w-full text-left p-4 sm:p-5 rounded-3xl border transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-[#F6F5F1] dark:bg-[#111827] border-slate-300/90 dark:border-slate-700 shadow-sm'
                        : 'bg-white dark:bg-transparent border-transparent hover:bg-slate-50/80 dark:hover:bg-[#111827]/60 hover:border-slate-200/70 dark:hover:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`text-[11px] font-bold tracking-wider uppercase ${
                        isActive ? 'text-[#EA580C]' : 'text-slate-400 dark:text-slate-500'
                      }`}>
                        {tab.badge}
                      </span>
                      {tab.id === 'replan' && (
                        <RefreshCw className={`w-3.5 h-3.5 ${isActive ? 'text-[#F97316]' : 'text-slate-300 dark:text-slate-600'}`} />
                      )}
                      {tab.id === 'load' && (
                        <Activity className={`w-3.5 h-3.5 ${isActive ? 'text-[#F97316]' : 'text-slate-300 dark:text-slate-600'}`} />
                      )}
                      {tab.id === 'garmin' && (
                        <Zap className={`w-3.5 h-3.5 ${isActive ? 'text-[#06B6D4]' : 'text-slate-300 dark:text-slate-600'}`} />
                      )}
                    </div>
                    <h3 className="text-lg font-bold font-['Outfit'] text-[#111827] dark:text-white leading-snug">
                      {tab.title}
                    </h3>
                    <p className={`text-sm leading-relaxed mt-1.5 transition-colors ${
                      isActive ? 'text-slate-600 dark:text-slate-300' : 'text-slate-500 dark:text-slate-400 line-clamp-2'
                    }`}>
                      {tab.desc}
                    </p>
                  </button>
                );
              })}
            </Reveal>

            <Reveal variant="right" delayMs={80} className="lg:col-span-7">
              <div
                key={currentTab.id}
                className="animate-fade-in bg-[#F6F5F1] dark:bg-[#111827] rounded-[28px] sm:rounded-[32px] p-3 sm:p-4 border border-slate-200/70 dark:border-slate-800 shadow-sm space-y-3"
              >
                <div className="relative h-60 sm:h-80 rounded-[20px] sm:rounded-[24px] overflow-hidden group">
                  <img
                    src={currentTab.image}
                    alt={currentTab.imageAlt}
                    className={`w-full h-full object-cover ${currentTab.imgClass || 'object-center'} transition-transform duration-700 group-hover:scale-105`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/65 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 sm:bottom-3.5 sm:left-3.5 sm:right-3.5 bg-white/95 dark:bg-[#0B1120]/92 backdrop-blur-md rounded-2xl p-3.5 border border-slate-200/80 dark:border-slate-700/80 shadow-md">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <div className="text-[13px] sm:text-sm font-bold font-['Outfit'] text-[#111827] dark:text-white truncate">
                          {currentTab.highlightTitle}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                          {currentTab.highlightSub}
                        </div>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-orange-100 dark:bg-orange-500/20 text-[#EA580C] dark:text-orange-300 shrink-0 tabular-nums">
                        {currentTab.highlightTag}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#F97316] via-amber-500 to-emerald-500 transition-all duration-700"
                        style={{ width: `${currentTab.progressDemo}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                  {currentTab.statusItems.map((item) => (
                    <div
                      key={item.label}
                      className="bg-white dark:bg-[#1E293B] rounded-xl sm:rounded-2xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 border border-slate-200/70 dark:border-slate-700/70 flex flex-col items-start justify-between gap-1"
                    >
                      <span className="text-[10px] sm:text-[11px] uppercase text-slate-500 dark:text-slate-400 font-semibold tracking-wide truncate w-full">
                        {item.label}
                      </span>
                      <span className={`text-[11px] sm:text-[13px] font-bold px-2 py-0.5 rounded-full tabular-nums truncate max-w-full ${item.tone}`}>
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>

          {/* Updated System Capabilities Strip */}
          {highlightItems.length > 0 && (
            <div className="pt-4 sm:pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
                <div>
                  <span className="text-xs font-bold text-[#EA580C] uppercase tracking-[0.08em]">
                    {t('landing.highlightsEyebrow')}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#111827] dark:text-white">
                    {t('landing.highlightsTitle')}
                  </h3>
                </div>
              </div>
              <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-2 -mx-4 px-4 lg:grid lg:grid-cols-3 lg:gap-3.5 lg:overflow-visible lg:mx-0 lg:px-0 lg:pb-0 no-scrollbar">
                {highlightItems.map((item) => (
                  <div
                    key={item.title}
                    className="shrink-0 w-[215px] snap-start lg:w-auto bg-[#F6F5F1]/80 dark:bg-[#111827] hover:bg-white dark:hover:bg-[#1E293B] rounded-2xl p-3.5 sm:p-5 border border-slate-200/75 dark:border-slate-800 transition hover:shadow-sm space-y-1.5 sm:space-y-2"
                  >
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[#F97316] shadow-2xs">
                      <GoogleIcon name={item.icon} className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <h4 className="text-sm sm:text-base font-bold font-['Outfit'] text-[#111827] dark:text-white leading-snug">
                      {item.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3.5 Garmin Connect + Mapas GPS + ECharts Showcase */}
      <section id="telemetria" className="py-12 sm:py-20 px-4 sm:px-6 bg-[#F6F5F1]/70 dark:bg-[#0F172A] border-y border-slate-200/70 dark:border-slate-800 transition-colors">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <Reveal variant="left" className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0891B2] dark:text-[#22D3EE] uppercase tracking-[0.08em]">
              <Compass className="w-4 h-4 text-[#06B6D4]" />
              {t('landing.telemetrySection.eyebrow')}
            </span>
            <h2 className="text-[26px] sm:text-4xl font-extrabold font-['Outfit'] tracking-tight text-[#111827] dark:text-white leading-[1.15] text-balance">
              {t('landing.telemetrySection.title')}
            </h2>
            <p className="text-[15px] sm:text-base text-slate-600 dark:text-slate-300 leading-[1.6] text-pretty">
              {t('landing.telemetrySection.desc')}
            </p>
            <div className="space-y-2.5 pt-1 text-sm text-slate-700 dark:text-slate-200 font-medium">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{t('landing.telemetrySection.cardPoint1')}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" />
                <span>{t('landing.telemetrySection.cardPoint2')}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                <span>{t('landing.telemetrySection.cardPoint3')}</span>
              </div>
            </div>
          </Reveal>

          <Reveal variant="right" delayMs={80} className="lg:col-span-7">
            {(() => {
              const telemetryZones = {
                Z1: { name: L('Z1 Recuperação', 'Z1 Recovery', 'Z1 Recuperación'), pct: '12%', hr: '112–128 bpm', pace: '05:45 /km', pill: 'bg-slate-200/90 text-slate-800 border-slate-300', bar: '#94A3B8' },
                Z2: { name: L('Z2 Base Aeróbia', 'Z2 Aerobic Base', 'Z2 Base Aeróbica'), pct: '52%', hr: '129–144 bpm', pace: '04:48 /km', pill: 'bg-emerald-100 text-emerald-800 border-emerald-300', bar: '#10B981' },
                Z3: { name: L('Z3 Tempo / Ritmo', 'Z3 Tempo', 'Z3 Tempo'), pct: '21%', hr: '145–158 bpm', pace: '04:22 /km', pill: 'bg-blue-100 text-blue-800 border-blue-300', bar: '#06B6D4' },
                Z4: { name: L('Z4 Limiar Anaeróbio', 'Z4 Threshold', 'Z4 Umbral'), pct: '11%', hr: '159–171 bpm', pace: '04:02 /km', pill: 'bg-amber-100 text-amber-800 border-amber-300', bar: '#F59E0B' },
                Z5: { name: L('Z5 VO2 Máx', 'Z5 VO2 Max', 'Z5 VO2 Máx'), pct: '4%', hr: '172–185 bpm', pace: '03:42 /km', pill: 'bg-rose-100 text-rose-800 border-rose-300', bar: '#F43F5E' }
              };
              const activeZ = telemetryZones[selectedTelemetryZone] || telemetryZones.Z2;
  return (
            <div className="bg-white dark:bg-[#111827] rounded-[28px] p-4 sm:p-6 border border-slate-200/90 dark:border-slate-800 shadow-md space-y-4">
              {/* Live ACWR & Training Load Micro-Strip */}
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 text-center font-sans tabular-nums">
                <div className="rounded-xl bg-slate-50 dark:bg-[#1E293B] border border-slate-200/75 dark:border-slate-700/70 py-2 px-1">
                  <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-400">CTL (28d)</div>
                  <div className="text-sm sm:text-base font-bold text-[#111827] dark:text-white">59</div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-[#1E293B] border border-slate-200/75 dark:border-slate-700/70 py-2 px-1">
                  <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-400">ATL (7d)</div>
                  <div className="text-sm sm:text-base font-bold text-[#111827] dark:text-white">64</div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-[#1E293B] border border-slate-200/75 dark:border-slate-700/70 py-2 px-1">
                  <div className="text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-400">TSB</div>
                  <div className="text-sm sm:text-base font-bold text-emerald-600 dark:text-emerald-400">+5</div>
                </div>
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 py-2 px-1">
                  <div className="text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-400">ACWR</div>
                  <div className="text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-300">1.08</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                {/* Visual Map Card Preview */}
                <div className="sm:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#1E293B] p-3 space-y-2 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-sans font-semibold text-slate-500 dark:text-slate-400">
                    <span>{t('landing.telemetrySection.cardMapLabel')}</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">FREE</span>
                  </div>
                  <svg viewBox="0 0 220 140" className="w-full h-32 rounded-xl bg-[#EEF2F6] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-700">
                    <path d="M0 32 H220 M0 74 H220 M0 112 H220 M45 0 V140 M112 0 V140 M176 0 V140" stroke="currentColor" className="text-slate-300 dark:text-slate-800" strokeWidth="1.2" />
                    <path
                      d="M34 112 C48 92, 36 58, 66 44 C94 31, 118 68, 142 52 C164 38, 152 20, 184 30 C196 34, 198 76, 174 96 C152 114, 96 104, 62 114 Z"
                      fill="none"
                      stroke={activeZ.bar}
                      strokeOpacity="0.24"
                      strokeWidth="9"
                      strokeLinecap="round"
                    />
                    <path
                      d="M34 112 C48 92, 36 58, 66 44 C94 31, 118 68, 142 52 C164 38, 152 20, 184 30 C196 34, 198 76, 174 96 C152 114, 96 104, 62 114 Z"
                      fill="none"
                      stroke={activeZ.bar}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <circle cx="34" cy="112" r="6" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
                    <circle cx="142" cy="52" r="6" fill="#06B6D4" stroke="#FFFFFF" strokeWidth="2.5" />
                    <circle cx="62" cy="114" r="6" fill="#111827" stroke="#FFFFFF" strokeWidth="2" />
                  </svg>
                  <div className="flex items-center justify-between text-[11px] font-sans tabular-nums text-slate-600 dark:text-slate-300">
                    <span>GPS 1s (.FIT)</span>
                    <span className="font-semibold text-[#111827] dark:text-white">534 pts</span>
                  </div>
                </div>

                {/* Visual ECharts Curve Preview */}
                <div className="sm:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#1E293B] p-3 space-y-2 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-sans font-semibold text-slate-500 dark:text-slate-400">
                    <span>{t('landing.telemetrySection.cardChartLabel')}</span>
                    <span className="px-1.5 py-0.5 rounded bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold text-[10px]">ZOOM</span>
                  </div>
                  <svg viewBox="0 0 300 140" className="w-full h-32 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-700 p-1">
                    <path d="M12 115 L52 96 L98 84 L145 98 L196 64 L245 78 L288 106 L288 128 L12 128 Z" fill="rgba(16,185,129,0.16)" />
                    <path d="M12 115 L52 96 L98 84 L145 98 L196 64 L245 78 L288 106" fill="none" stroke="#10B981" strokeWidth="1.6" />
                    <path d="M12 72 Q52 54, 98 60 T196 42 T288 52" fill="none" stroke="#06B6D4" strokeWidth="2.4" />
                    <path d="M12 96 Q52 74, 98 52 T196 30 T288 38" fill="none" stroke="#F43F5E" strokeWidth="2.5" />
                    <line x1="196" y1="10" x2="196" y2="128" stroke="#94A3B8" strokeDasharray="3 3" />
                    <circle cx="196" cy="30" r="4" fill="#F43F5E" />
                    <circle cx="196" cy="42" r="4" fill="#06B6D4" />
                  </svg>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-sans tabular-nums">
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">{activeZ.hr}</span>
                    <span className="text-[#0891B2] dark:text-[#22D3EE] font-semibold">{activeZ.pace}</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{activeZ.pct}</span>
                  </div>
                </div>
              </div>

              {/* Interactive Zone Selector Strip */}
              <div className="bg-[#F6F5F1] dark:bg-[#1E293B] rounded-2xl px-3.5 py-2.5 space-y-2 text-xs font-sans tabular-nums text-slate-700 dark:text-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{activeZ.name}</span>
                  <div className="flex items-center gap-1.5">
                    {Object.keys(telemetryZones).map((zKey) => {
                      const isSel = selectedTelemetryZone === zKey;
                      const zObj = telemetryZones[zKey];
  return (
                        <button
                          key={zKey}
                          type="button"
                          onClick={() => setSelectedTelemetryZone(zKey)}
                          className={`px-2 py-0.5 rounded-md font-semibold border transition cursor-pointer ${
                            isSel
                              ? `${zObj.pill} ring-2 ring-[#111827]/15 dark:ring-white/25 shadow-2xs`
                              : 'bg-white/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-[#111827] dark:hover:text-white'
                          }`}
                        >
                          {zKey}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
              );
            })()}
          </Reveal>
        </div>
      </section>

      {/* 3.8 AI Workout Guide + 205 Badges Progression Showcase */}
      <section className="py-10 sm:py-16 px-4 sm:px-6 bg-white dark:bg-[#0B1120] border-b border-slate-100 dark:border-slate-800 transition-colors">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Card A: Por que este treino existe? */}
          <Reveal variant="left" className="bg-[#F6F5F1]/75 dark:bg-[#111827] rounded-[24px] p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                <GoogleIcon name="psychology" className="w-4 h-4" />
                {L('ENTENDA CADA PRESCRIÇÃO', 'UNDERSTAND EVERY WORKOUT', 'ENTIENDE CADA SESIÓN')}
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold font-['Outfit'] text-[#111827] dark:text-white leading-snug">
                {L('Por que este treino existe?', 'Why does this workout exist?', '¿Por qué existe esta sesión?')}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {L(
                  'Cada sessão traz a explicação fisiológica adaptada à sua fase, evento-alvo e carga recente — sem treinar no escuro.',
                  'Every session explains its physiological purpose based on your phase, race goal, and recent load.',
                  'Cada sesión explica su objetivo fisiológico según tu fase, prueba objetivo y carga reciente.'
                )}
              </p>
            </div>

            <div className="bg-white dark:bg-[#1E293B] rounded-2xl p-4 border border-slate-200/90 dark:border-slate-700/80 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-orange-50 dark:bg-orange-500/20 border border-orange-200 dark:border-orange-500/30 text-[#EA580C] dark:text-orange-300 flex items-center justify-center shrink-0">
                    <GoogleIcon name="directions_bike" className="w-4 h-4" />
                  </span>
                  <span className="font-semibold text-sm text-[#111827] dark:text-white truncate">
                    {L('Ciclismo Sprints 6×15s + Z2', 'Cycling 6×15s Sprints + Z2', 'Ciclismo Sprints 6×15s + Z2')}
                  </span>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shrink-0 tabular-nums">
                  56 TSS
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {L(
                  'Ativação neuromuscular alática antes do longão: recruta fibras rápidas com recuperação de 3 min sem gerar fadiga para o dia seguinte.',
                  'Alactic neuromuscular activation before your long ride: wakes up fast fibers with 3 min recovery and minimal fatigue.',
                  'Activación neuromuscular aláctica previa al rodaje largo: activa fibras rápidas sin acumular fatiga.'
                )}
              </p>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">Base 140W (Z2)</span>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">6×15s {L('alta cadência', 'high cadence', 'alta cadencia')}</span>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">3 min Z1</span>
              </div>
            </div>
          </Reveal>

          {/* Card B: 205 Badges Bronze -> Lendário & Recordes Pessoais */}
          <Reveal variant="right" delayMs={80} className="bg-[#0F172A] text-white rounded-[24px] p-5 sm:p-6 border border-slate-800 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FDBA74]">
                <Trophy className="w-4 h-4 text-[#F97316]" />
                {L('205 BADGES • PROGRESSÃO REAL', '205 BADGES • REAL PROGRESSION', '205 INSIGNIAS • PROGRESO REAL')}
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold font-['Outfit'] leading-snug">
                {L('Do primeiro km ao Centurião EFRA.', 'From your first mile to EFRA Centurion.', 'Del primer km al Centurión EFRA.')}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {L(
                  'Conquistas organizadas em famílias de evolução (Bronze, Prata, Ouro e Lendário) + detecção automática de Recordes Pessoais.',
                  'Achievements grouped by progression tiers (Bronze, Silver, Gold, Legendary) plus automatic PR detection.',
                  'Logros agrupados por nivel (Bronce, Plata, Oro y Legendario) más detección automática de récords.'
                )}
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { tier: 'Bronze', title: L('Primeiro 5K', 'First 5K', 'Primer 5K'), icon: 'directions_run', cls: 'from-amber-900/40 to-amber-800/20 border-amber-700/50 text-amber-300' },
                  { tier: L('Prata', 'Silver', 'Plata'), title: L('Maratonista', 'Marathoner', 'Maratonista'), icon: 'military_tech', cls: 'from-slate-700/60 to-slate-800/40 border-slate-500/50 text-slate-200' },
                  { tier: L('Ouro', 'Gold', 'Oro'), title: 'Finisher 226 km', icon: 'emoji_events', cls: 'from-yellow-500/25 to-amber-600/15 border-yellow-500/50 text-yellow-300' },
                  { tier: L('Lendário', 'Legendary', 'Legendario'), title: 'Centurião EFRA', icon: 'diamond', cls: 'from-orange-500/30 to-rose-500/20 border-orange-400/60 text-orange-200' }
                ].map((b) => (
                  <div key={b.title} className={`rounded-xl p-2.5 bg-gradient-to-br border flex flex-col items-center text-center gap-1 ${b.cls}`}>
                    <GoogleIcon name={b.icon} filled className="w-5 h-5" />
                    <span className="text-[11px] font-bold text-white leading-tight">{b.title}</span>
                    <span className="text-[9px] uppercase tracking-wider opacity-85">{b.tier}</span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-[#F97316] text-[#111827] px-3 py-1.5 flex items-center justify-between text-xs font-bold tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  {L('NOVO RP • 10K 41:18', 'NEW PR • 10K 41:18', 'NUEVO RP • 10K 41:18')}
                </span>
                <span className="text-[10px] uppercase tracking-wide">Garmin (.FIT)</span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 4. Full-Bleed Story Band */}
      <ParallaxPhotoBand
        id="saude-banner"
        imageSrc="/images/recovery-wellness.jpg"
        imageAlt={t('landing.healthBannerTitle')}
        minHeightClass="min-h-[440px] sm:min-h-[560px]"
        overlayClass="bg-gradient-to-r from-[#0B1120]/88 via-[#0B1120]/60 to-[#0B1120]/30"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-24">
          <div className="max-w-2xl space-y-5 text-white">
            <Reveal>
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-xs font-semibold text-white">
                <HeartPulse className="w-4 h-4 text-rose-400 shrink-0" />
                {t('landing.healthBannerBadge')}
              </span>
            </Reveal>

            <Reveal delayMs={80}>
              <h2 className="text-[28px] sm:text-5xl font-extrabold font-['Outfit'] tracking-tight leading-[1.1] text-balance">
                {t('landing.healthBannerTitle')}
              </h2>
            </Reveal>

            <Reveal delayMs={150}>
              <p className="text-[15px] sm:text-lg text-slate-200 leading-[1.6] text-pretty">
                {t('landing.healthBannerDesc')}
              </p>
            </Reveal>

            <Reveal delayMs={220} className="flex flex-wrap gap-2 sm:gap-2.5 pt-2">
              <span className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-xs sm:text-[13px] font-semibold">
                <Stethoscope className="w-4 h-4 text-rose-300" />
                {t('landing.pillParq')}
              </span>
              <span className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-xs sm:text-[13px] font-semibold">
                <Lock className="w-4 h-4 text-cyan-300" />
                {t('landing.pillIsolated')}
              </span>
              <span className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-[13px] font-semibold">
                <BarChart2 className="w-4 h-4 text-amber-300" />
                {t('landing.pillRecords')}
              </span>
              <span className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-[13px] font-semibold">
                <Zap className="w-4 h-4 text-cyan-300" />
                {t('landing.pillGarmin')}
              </span>
            </Reveal>
          </div>
        </div>
      </ParallaxPhotoBand>

      {/* 5. Sport Switcher */}
      <section id="modalidades" className="py-14 sm:py-24 px-4 sm:px-6 bg-[#F6F5F1]/80 dark:bg-[#0F172A] border-b border-slate-200/60 dark:border-slate-800 transition-colors">
        <div className="max-w-6xl mx-auto space-y-7 sm:space-y-8">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="text-xs font-bold text-[#EA580C] uppercase tracking-[0.08em]">
              {t('landing.sportsEyebrow')}
            </span>
            <h2 className="text-[26px] sm:text-4xl font-extrabold font-['Outfit'] tracking-tight text-[#111827] dark:text-white leading-[1.15] text-balance">
              {t('landing.sportsTitle')}
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-[15px] sm:text-base leading-relaxed">
              {t('landing.sportsSubtitle')}
            </p>
          </Reveal>

          <Reveal delayMs={60} className="flex sm:flex-wrap sm:justify-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1 select-none [-webkit-tap-highlight-color:transparent]">
            {modalityShowcase.map((m) => {
              const active = m.id === selectedSport;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedSport(m.id)}
                  className={`shrink-0 min-h-[40px] px-4 py-2 rounded-full text-[13px] sm:text-sm font-semibold font-['Outfit'] flex items-center gap-2 border transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                    active
                      ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#111827] dark:border-[#F97316] shadow-sm sm:scale-[1.02]'
                      : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <GoogleIcon name={m.icon} className={`w-4 h-4 ${active ? 'text-[#F97316] dark:text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                  {m.label}
                </button>
              );
            })}
          </Reveal>

          <Reveal delayMs={110}>
            <div
              key={activeSport.id}
              className="animate-fade-in bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 rounded-[28px] sm:rounded-[32px] overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12 max-w-5xl mx-auto"
            >
              <div className="lg:col-span-5 relative h-52 sm:h-72 lg:h-auto overflow-hidden group">
                <img
                  src={activeSport.image}
                  alt={activeSport.label}
                  className={`w-full h-full object-cover ${activeSport.imgClass || 'object-center'} transition-transform duration-700 group-hover:scale-105`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/45 via-transparent to-transparent" />
                <span className={`absolute bottom-3.5 left-3.5 inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border backdrop-blur-md ${activeSport.pillTone}`}>
                  <GoogleIcon name={activeSport.icon} className="w-4 h-4" />
                  {activeSport.label.toUpperCase()}
                </span>
              </div>

              <div className="lg:col-span-7 p-5 sm:p-10 flex flex-col justify-center space-y-4 sm:space-y-5">
                <div className="space-y-2">
                  <h3 className="text-xl sm:text-3xl font-bold font-['Outfit'] text-[#111827] dark:text-white leading-snug text-balance">
                    {activeSport.headline}
                  </h3>
                  <p className="text-[15px] sm:text-base text-slate-600 dark:text-slate-300 leading-[1.6] text-pretty">
                    {activeSport.desc}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeSport.metrics.map((metric) => (
                    <span
                      key={metric}
                      className="inline-flex items-center gap-1.5 bg-[#F6F5F1] dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100 tabular-nums"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                      {metric}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 6. FAQ Accordion */}
      <section id="duvidas" className="py-14 sm:py-22 px-4 sm:px-6 bg-white dark:bg-[#0B1120] transition-colors">
        <div className="max-w-3xl mx-auto space-y-7">
          <Reveal className="text-center space-y-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.08em]">
              {t('landing.faqEyebrow')}
            </span>
            <h2 className="text-[26px] sm:text-3xl font-extrabold font-['Outfit'] text-[#111827] dark:text-white leading-tight">
              {t('landing.faqTitle')}
            </h2>
          </Reveal>

          <Reveal delayMs={80} className="space-y-3">
            {faqItems.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className="bg-[#F6F5F1]/75 dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden transition-shadow hover:shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-['Outfit'] font-bold text-[15px] sm:text-base text-[#111827] dark:text-white leading-snug">
                      {item.q}
                    </span>
                    <GoogleIcon
                      name="expand_more"
                      className={`w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180 text-[#F97316]' : ''}`}
                    />
                  </button>
                  <div
                    className={`grid transition-all duration-300 ease-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-5 pb-4 text-[15px] text-slate-600 dark:text-slate-300 leading-[1.6] border-t border-slate-200/60 dark:border-slate-800 pt-3 text-pretty">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </Reveal>
        </div>
      </section>

      {/* 7. Full-Bleed Closing Photo CTA */}
      <ParallaxPhotoBand
        imageSrc="/images/swim-endurance.jpg"
        imageAlt={t('landing.finalTitle')}
        minHeightClass="min-h-[420px] sm:min-h-[500px]"
        overlayClass="bg-gradient-to-t from-[#0B1120]/88 via-[#0B1120]/60 to-[#0B1120]/45"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-24 text-center space-y-5 text-white">
          <Reveal>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-200 uppercase tracking-[0.08em] bg-white/12 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/20">
              <ShieldCheck className="w-3.5 h-3.5 text-[#F97316]" />
              {t('landing.finalBadge')}
            </span>
          </Reveal>

          <Reveal delayMs={80}>
            <h2 className="text-[28px] sm:text-5xl font-extrabold font-['Outfit'] tracking-tight leading-[1.1] max-w-2xl mx-auto text-balance">
              {t('landing.finalTitle')}
            </h2>
          </Reveal>

          <Reveal delayMs={140}>
            <p className="text-[15px] sm:text-lg text-slate-200 max-w-xl mx-auto leading-[1.6] text-pretty">
              {t('landing.finalDescPrefix')}
              <strong className="text-white">
                efr<span className="text-[#F97316]">a</span>
              </strong>
              {t('landing.finalDescSuffix')}
            </p>
          </Reveal>

          <Reveal delayMs={200} className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3 pt-2 select-none [-webkit-tap-highlight-color:transparent]">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className="w-full sm:w-auto min-h-[48px] justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-semibold font-['Outfit'] text-[15px] sm:text-base px-8 py-3 rounded-2xl sm:rounded-full transition active:scale-[0.99] flex items-center gap-2 shadow-xl shadow-orange-950/30 hover:-translate-y-0.5 cursor-pointer"
            >
              <span>{t('landing.finalCta1')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onNavigateToRegister}
              className="w-full sm:w-auto min-h-[48px] justify-center bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-medium sm:font-semibold font-['Outfit'] text-[15px] sm:text-base px-8 py-3 rounded-2xl sm:rounded-full border border-white/30 transition active:scale-[0.99] cursor-pointer"
            >
              {t('landing.finalCta2')}
            </button>
          </Reveal>
        </div>
      </ParallaxPhotoBand>

      {/* 8. Minimalist Footer */}
      <footer className="bg-[#F6F5F1] dark:bg-[#0F172A] border-t border-slate-200/80 dark:border-slate-800 py-7 px-4 sm:px-6 transition-colors">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-slate-600 dark:text-slate-400">
          <div className="font-medium text-center sm:text-left">
            <span className="font-['Outfit'] font-extrabold text-[#111827] dark:text-white">
              efr<span className="text-[#EA580C]">a</span>
            </span>{' '}
            • {t('landing.footerTag')}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5 font-medium">
            <a href="#treinador" className="hover:text-[#111827] dark:hover:text-white transition">{t('landing.navCoach')}</a>
            <a href="#telemetria" className="hover:text-[#111827] dark:hover:text-white transition">{t('landing.navTelemetry')}</a>
            <a href="#saude-banner" className="hover:text-[#111827] dark:hover:text-white transition">{t('landing.navHealth')}</a>
            <a href="#modalidades" className="hover:text-[#111827] dark:hover:text-white transition">{t('landing.navSports')}</a>
            <button type="button" onClick={onNavigateToLogin} className="hover:text-[#111827] dark:hover:text-white transition cursor-pointer">
              {t('landing.signIn')}
            </button>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
}
