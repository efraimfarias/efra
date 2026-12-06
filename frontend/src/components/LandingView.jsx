import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  BarChart2,
  CheckCircle2,
  HeartPulse,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trophy
} from './GoogleIcon';
import GoogleIcon from './GoogleIcon';
import LanguageSelector from './LanguageSelector';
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
  const { t } = useI18n();
  const [activeCoachTab, setActiveCoachTab] = useState('planner');
  const [selectedSport, setSelectedSport] = useState('RUN_WALK');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [scrollY, setScrollY] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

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
    }
  ];

  const modalityShowcase = [
    { id: 'RUN_WALK', icon: 'directions_run', image: '/images/hero-runner.jpg', pillTone: 'text-rose-700 bg-rose-50 border-rose-200/80' },
    { id: 'CYCLING', icon: 'directions_bike', image: '/images/coach-cycling.jpg', pillTone: 'text-emerald-700 bg-emerald-50 border-emerald-200/80' },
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

  const scrolledHeader = scrollY > 48;
  const heroBgY = Math.min(90, scrollY * 0.24);
  const heroBgScale = 1.03 + Math.min(0.11, scrollY * 0.00018);
  const heroCardParallaxY = Math.max(-34, -scrollY * 0.07);

  return (
    <div className="min-h-screen bg-white text-[#111827] font-['Inter'] overflow-x-hidden selection:bg-orange-100 selection:text-[#EA580C]">
      {/* 1. Floating Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolledHeader
            ? 'bg-white/88 backdrop-blur-xl border-b border-slate-200/75 shadow-xs text-[#111827]'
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
                scrolledHeader ? 'text-[#111827]' : 'text-white'
              }`}>
                efr
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] to-[#FDBA74] font-black">
                  AI
                </span>
              </div>
              <div className={`text-[9px] font-['IBM_Plex_Mono'] tracking-[0.14em] transition-colors ${
                scrolledHeader ? 'text-slate-400' : 'text-white/75'
              }`}>
                HEALTH &amp; SPORTS
              </div>
            </div>
          </div>

          <nav className={`hidden md:flex items-center gap-7 text-sm font-medium transition-colors ${
            scrolledHeader ? 'text-slate-600' : 'text-white/90'
          }`}>
            <a href="#treinador" className={scrolledHeader ? 'hover:text-[#111827] transition' : 'hover:text-white transition'}>{t('landing.navCoach')}</a>
            <a href="#saude-banner" className={scrolledHeader ? 'hover:text-[#111827] transition' : 'hover:text-white transition'}>{t('landing.navHealth')}</a>
            <a href="#modalidades" className={scrolledHeader ? 'hover:text-[#111827] transition' : 'hover:text-white transition'}>{t('landing.navSports')}</a>
            <a href="#duvidas" className={scrolledHeader ? 'hover:text-[#111827] transition' : 'hover:text-white transition'}>{t('landing.navFaq')}</a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <LanguageSelector variant={scrolledHeader ? 'light' : 'transparent'} />

            <button
              type="button"
              onClick={onNavigateToRegister}
              className={`px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                scrolledHeader
                  ? 'text-slate-700 hover:bg-slate-100'
                  : 'text-white/95 hover:bg-white/15'
              }`}
            >
              {t('landing.createAccount')}
            </button>
            <button
              type="button"
              onClick={onNavigateToLogin}
              className={`text-xs sm:text-sm font-semibold font-['Outfit'] px-3.5 sm:px-5 py-2 rounded-full transition-all duration-200 flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap ${
                scrolledHeader
                  ? 'bg-[#111827] hover:bg-[#F97316] text-white'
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
      <section className="relative min-h-[680px] sm:min-h-[88vh] pt-24 pb-14 sm:pt-32 sm:pb-24 px-4 sm:px-6 flex items-center overflow-hidden bg-[#0F172A]">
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

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1120]/88 via-[#0B1120]/55 to-[#0B1120]/20" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/70 via-transparent to-[#0B1120]/25" />

        <div className="max-w-6xl mx-auto w-full relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6 text-center lg:text-left animate-fade-in">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-[11px] font-['IBM_Plex_Mono'] font-semibold text-white/95">
              <Sparkles className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
              <span>{t('landing.heroPill')}</span>
            </div>

            <h1 className="text-[34px] sm:text-5xl lg:text-[58px] font-extrabold font-['Outfit'] tracking-tight text-white leading-[1.06]">
              {t('landing.heroTitlePrefix')}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] via-amber-300 to-[#FDBA74]">
                {t('landing.heroTitleAccent')}
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl mx-auto lg:mx-0">
              {t('landing.heroDesc')}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1">
              <button
                type="button"
                onClick={onNavigateToLogin}
                className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] text-sm sm:text-base px-7 py-3.5 rounded-full transition-all duration-200 flex items-center gap-2 shadow-xl shadow-orange-950/30 hover:-translate-y-0.5 cursor-pointer"
              >
                <span>{t('landing.ctaPrimary')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onNavigateToRegister}
                className="w-full sm:w-auto justify-center bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold font-['Outfit'] text-sm sm:text-base px-7 py-3.5 rounded-full border border-white/30 transition cursor-pointer"
              >
                {t('landing.ctaSecondary')}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-200/95">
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
            className="lg:col-span-5 flex flex-col gap-3.5 items-stretch sm:items-end transition-transform duration-150 max-sm:!transform-none"
            style={{ transform: `translate3d(0, ${heroCardParallaxY.toFixed(1)}px, 0)` }}
          >
            <div className="sm:animate-float-slow w-full sm:max-w-[300px] bg-white/92 backdrop-blur-xl rounded-2xl p-4 border border-white/70 shadow-2xl">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-['Outfit'] font-bold text-[#111827] truncate">
                  <Trophy className="w-4 h-4 text-[#F97316] shrink-0" />
                  {t('landing.demoEvent')}
                </span>
                <span className="font-['IBM_Plex_Mono'] text-xs font-black text-[#EA580C]">68%</span>
              </div>
              <div className="relative h-2.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F97316] via-amber-500 to-emerald-500 relative overflow-hidden"
                  style={{ width: '68%' }}
                >
                  <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent event-loading-shimmer" />
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] font-['IBM_Plex_Mono'] text-slate-500">
                <span>{t('landing.demoEventWorkouts')}</span>
                <span>84 / 120 km</span>
              </div>
            </div>

            <div className="w-full sm:max-w-[280px] bg-white/95 backdrop-blur-xl rounded-2xl overflow-hidden border border-white/80 shadow-2xl">
              <div className="bg-[#86EFAC] text-[#064E3B] px-3 py-1.5 grid grid-cols-3 items-center">
                <GoogleIcon name="check_circle" filled className="w-4 h-4 text-[#15803D]" />
                <div className="flex justify-center">
                  <GoogleIcon name="directions_run" className="w-5 h-5 text-[#111827]" />
                </div>
                <div className="flex justify-end">
                  <GoogleIcon name="sentiment_satisfied" filled className="w-4 h-4 text-emerald-700" />
                </div>
              </div>
              <div className="px-3 py-1.5 border-b border-slate-100 text-xs font-bold font-['Outfit'] text-center text-[#111827]">
                {t('landing.demoCardTitle')}
              </div>
              <div className="p-3 space-y-1.5 font-['IBM_Plex_Mono'] text-[11px] tabular-nums">
                <div className="grid grid-cols-[1fr_24px_1fr] items-center text-center">
                  <span className="font-semibold text-[#111827]">8.0 km</span>
                  <GoogleIcon name="add_road" filled className="w-4 h-4 mx-auto text-[#111827]" />
                  <span className="text-[#15803D] font-bold">8.2 km</span>
                </div>
                <div className="grid grid-cols-[1fr_24px_1fr] items-center text-center">
                  <span className="text-[#111827]">04:15/km</span>
                  <GoogleIcon name="bolt" filled className="w-4 h-4 mx-auto text-yellow-500" />
                  <span className="text-[#15803D] font-bold">04:08/km</span>
                </div>
                <div className="grid grid-cols-[1fr_24px_1fr] items-center text-center">
                  <span className="font-semibold text-[#111827]">{t('landing.demoIntensity')}</span>
                  <GoogleIcon name="favorite" filled className="w-4 h-4 mx-auto text-red-500" />
                  <span className="font-semibold text-[#111827]">168 bpm</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Modular Feature Tabs */}
      <section id="treinador" className="py-16 sm:py-24 px-4 sm:px-6 bg-white">
        <div className="max-w-6xl mx-auto space-y-10">
          <Reveal className="max-w-2xl space-y-2.5">
            <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] uppercase tracking-wider">
              {t('landing.coachSectionEyebrow')}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold font-['Outfit'] tracking-tight text-[#111827] leading-tight">
              {t('landing.coachSectionTitle')}
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 items-center">
            <Reveal variant="left" className="lg:col-span-5 space-y-3">
              {coachTabs.map((tab) => {
                const isActive = tab.id === activeCoachTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCoachTab(tab.id)}
                    className={`w-full text-left p-5 rounded-3xl border transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-[#F6F5F1] border-slate-300/90 shadow-sm'
                        : 'bg-white border-transparent hover:bg-slate-50/80 hover:border-slate-200/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className={`text-[10px] font-['IBM_Plex_Mono'] font-bold tracking-wider uppercase ${
                        isActive ? 'text-[#EA580C]' : 'text-slate-400'
                      }`}>
                        {tab.badge}
                      </span>
                      {tab.id === 'replan' && (
                        <RefreshCw className={`w-3.5 h-3.5 ${isActive ? 'text-[#F97316]' : 'text-slate-300'}`} />
                      )}
                    </div>
                    <h3 className="text-base sm:text-lg font-bold font-['Outfit'] text-[#111827]">
                      {tab.title}
                    </h3>
                    <p className={`text-sm leading-relaxed mt-1.5 transition-colors ${
                      isActive ? 'text-slate-600' : 'text-slate-500 line-clamp-2'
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
                className="animate-fade-in bg-[#F6F5F1] rounded-[32px] p-3 sm:p-4 border border-slate-200/70 shadow-sm space-y-3"
              >
                <div className="relative h-56 sm:h-80 rounded-[24px] overflow-hidden group">
                  <img
                    src={currentTab.image}
                    alt={currentTab.imageAlt}
                    className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent" />
                  <div className="absolute bottom-3.5 left-3.5 right-3.5 bg-white/95 backdrop-blur-md rounded-2xl p-3.5 border border-slate-200/80 shadow-md">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold font-['Outfit'] text-[#111827] truncate">
                          {currentTab.highlightTitle}
                        </div>
                        <div className="text-[11px] font-['IBM_Plex_Mono'] text-slate-500 truncate">
                          {currentTab.highlightSub}
                        </div>
                      </div>
                      <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-1 rounded-full bg-orange-100 text-[#EA580C] shrink-0">
                        {currentTab.highlightTag}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-200/80 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#F97316] via-amber-500 to-emerald-500 transition-all duration-700"
                        style={{ width: `${currentTab.progressDemo}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {currentTab.statusItems.map((item) => (
                    <div
                      key={item.label}
                      className="bg-white rounded-2xl px-3.5 py-2.5 border border-slate-200/70 flex sm:flex-col items-center sm:items-start justify-between gap-1"
                    >
                      <span className="text-[10px] font-['IBM_Plex_Mono'] uppercase text-slate-400 font-bold">
                        {item.label}
                      </span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${item.tone}`}>
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 4. Full-Bleed Story Band */}
      <ParallaxPhotoBand
        id="saude-banner"
        imageSrc="/images/recovery-wellness.jpg"
        imageAlt={t('landing.healthBannerTitle')}
        minHeightClass="min-h-[460px] sm:min-h-[560px]"
        overlayClass="bg-gradient-to-r from-[#0B1120]/85 via-[#0B1120]/55 to-[#0B1120]/30"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-2xl space-y-5 text-white">
            <Reveal>
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-[11px] font-['IBM_Plex_Mono'] font-semibold text-white">
                <HeartPulse className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                {t('landing.healthBannerBadge')}
              </span>
            </Reveal>

            <Reveal delayMs={80}>
              <h2 className="text-3xl sm:text-5xl font-extrabold font-['Outfit'] tracking-tight leading-[1.08]">
                {t('landing.healthBannerTitle')}
              </h2>
            </Reveal>

            <Reveal delayMs={150}>
              <p className="text-sm sm:text-lg text-slate-200 leading-relaxed">
                {t('landing.healthBannerDesc')}
              </p>
            </Reveal>

            <Reveal delayMs={220} className="flex flex-wrap gap-2.5 pt-2">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-xs font-semibold">
                <Stethoscope className="w-4 h-4 text-rose-300" />
                {t('landing.pillParq')}
              </span>
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-xs font-semibold">
                <Lock className="w-4 h-4 text-cyan-300" />
                {t('landing.pillIsolated')}
              </span>
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-xs font-semibold">
                <BarChart2 className="w-4 h-4 text-amber-300" />
                {t('landing.pillRecords')}
              </span>
            </Reveal>
          </div>
        </div>
      </ParallaxPhotoBand>

      {/* 5. Sport Switcher */}
      <section id="modalidades" className="py-16 sm:py-24 px-4 sm:px-6 bg-[#F6F5F1]/80 border-b border-slate-200/60">
        <div className="max-w-6xl mx-auto space-y-8">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] uppercase tracking-wider">
              {t('landing.sportsEyebrow')}
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold font-['Outfit'] tracking-tight text-[#111827]">
              {t('landing.sportsTitle')}
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              {t('landing.sportsSubtitle')}
            </p>
          </Reveal>

          <Reveal delayMs={60} className="flex flex-wrap justify-center gap-2">
            {modalityShowcase.map((m) => {
              const active = m.id === selectedSport;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedSport(m.id)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold font-['Outfit'] flex items-center gap-2 border transition-all duration-200 cursor-pointer ${
                    active
                      ? 'bg-[#111827] text-white border-[#111827] shadow-sm scale-[1.02]'
                      : 'bg-white text-slate-700 border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <GoogleIcon name={m.icon} className={`w-4 h-4 ${active ? 'text-[#F97316]' : 'text-slate-500'}`} />
                  {m.label}
                </button>
              );
            })}
          </Reveal>

          <Reveal delayMs={110}>
            <div
              key={activeSport.id}
              className="animate-fade-in bg-white border border-slate-200/80 rounded-[32px] overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12 max-w-5xl mx-auto"
            >
              <div className="lg:col-span-5 relative h-52 sm:h-72 lg:h-auto overflow-hidden group">
                <img
                  src={activeSport.image}
                  alt={activeSport.label}
                  className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/45 via-transparent to-transparent" />
                <span className={`absolute bottom-3.5 left-3.5 inline-flex items-center gap-1.5 text-[11px] font-['IBM_Plex_Mono'] font-bold px-3 py-1 rounded-full border backdrop-blur-md ${activeSport.pillTone}`}>
                  <GoogleIcon name={activeSport.icon} className="w-4 h-4" />
                  {activeSport.label.toUpperCase()}
                </span>
              </div>

              <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-5">
                <div className="space-y-2">
                  <h3 className="text-xl sm:text-3xl font-bold font-['Outfit'] text-[#111827] leading-snug">
                    {activeSport.headline}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {activeSport.desc}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeSport.metrics.map((metric) => (
                    <span
                      key={metric}
                      className="inline-flex items-center gap-1.5 bg-[#F6F5F1] border border-slate-200/80 rounded-full px-3.5 py-1.5 font-['IBM_Plex_Mono'] text-xs font-semibold text-[#111827]"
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
      <section id="duvidas" className="py-14 sm:py-22 px-4 sm:px-6 bg-white">
        <div className="max-w-3xl mx-auto space-y-7">
          <Reveal className="text-center space-y-2">
            <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase tracking-wider">
              {t('landing.faqEyebrow')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-['Outfit'] text-[#111827]">
              {t('landing.faqTitle')}
            </h2>
          </Reveal>

          <Reveal delayMs={80} className="space-y-3">
            {faqItems.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className="bg-[#F6F5F1]/75 rounded-2xl border border-slate-200/80 overflow-hidden transition-shadow hover:shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-['Outfit'] font-bold text-sm sm:text-base text-[#111827]">
                      {item.q}
                    </span>
                    <GoogleIcon
                      name="expand_more"
                      className={`w-5 h-5 text-slate-500 transition-transform duration-300 ${isOpen ? 'rotate-180 text-[#F97316]' : ''}`}
                    />
                  </button>
                  <div
                    className={`grid transition-all duration-300 ease-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-200/60 pt-3">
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
        imageSrc="/images/coach-cycling.jpg"
        imageAlt={t('landing.finalTitle')}
        minHeightClass="min-h-[420px] sm:min-h-[500px]"
        overlayClass="bg-gradient-to-t from-[#0B1120]/88 via-[#0B1120]/60 to-[#0B1120]/45"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center space-y-5 text-white">
          <Reveal>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-['IBM_Plex_Mono'] font-bold text-orange-200 uppercase tracking-wider bg-white/12 backdrop-blur-md px-3.5 py-1 rounded-full border border-white/20">
              <ShieldCheck className="w-3.5 h-3.5 text-[#F97316]" />
              {t('landing.finalBadge')}
            </span>
          </Reveal>

          <Reveal delayMs={80}>
            <h2 className="text-3xl sm:text-5xl font-extrabold font-['Outfit'] tracking-tight leading-tight max-w-2xl mx-auto">
              {t('landing.finalTitle')}
            </h2>
          </Reveal>

          <Reveal delayMs={140}>
            <p className="text-sm sm:text-lg text-slate-200 max-w-xl mx-auto">
              {t('landing.finalDescPrefix')}
              <strong className="text-white">
                efr<span className="text-[#F97316]">AI</span>
              </strong>
              {t('landing.finalDescSuffix')}
            </p>
          </Reveal>

          <Reveal delayMs={200} className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] px-8 py-3.5 rounded-full transition flex items-center gap-2 shadow-xl shadow-orange-950/30 hover:-translate-y-0.5 cursor-pointer"
            >
              <span>{t('landing.finalCta1')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onNavigateToRegister}
              className="w-full sm:w-auto justify-center bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold font-['Outfit'] px-8 py-3.5 rounded-full border border-white/30 transition cursor-pointer"
            >
              {t('landing.finalCta2')}
            </button>
          </Reveal>
        </div>
      </ParallaxPhotoBand>

      {/* 8. Minimalist Footer */}
      <footer className="bg-[#F6F5F1] border-t border-slate-200/80 py-7 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="font-['IBM_Plex_Mono'] font-medium">
            efr<span className="text-[#EA580C] font-bold">AI</span> • {t('landing.footerTag')}
          </div>
          <div className="flex items-center gap-5 font-medium">
            <a href="#treinador" className="hover:text-[#111827] transition">{t('landing.navCoach')}</a>
            <a href="#saude-banner" className="hover:text-[#111827] transition">{t('landing.navHealth')}</a>
            <a href="#modalidades" className="hover:text-[#111827] transition">{t('landing.navSports')}</a>
            <button type="button" onClick={onNavigateToLogin} className="hover:text-[#111827] transition cursor-pointer">
              {t('landing.signIn')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
