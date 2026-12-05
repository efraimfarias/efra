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

const COACH_TABS = [
  {
    id: 'planner',
    badge: 'PLANEJADOR DE EVENTO IA',
    title: 'Ciclo completo até o dia da prova',
    desc: 'Informe sua prova, meta de tempo ou distância. A IA monta semanas progressivas respeitando seu nível atual, sem saltos irreais — com longos nos fins de semana e simulados Brick no triatlo.',
    image: '/images/coach-cycling.jpg',
    imageAlt: 'Ciclista em estrada ao amanhecer',
    highlightTitle: 'Corrida 10K • Periodização Pronta',
    highlightSub: 'Progressão gradual • Longos aos fins de semana',
    highlightTag: '4 treinos/sem',
    progressDemo: 35,
    statusItems: [
      { label: 'Sem 1–2', value: 'Base aeróbia leve', tone: 'text-emerald-700 bg-emerald-50' },
      { label: 'Sem 3–5', value: 'Construção Z3–Z4', tone: 'text-amber-700 bg-amber-50' },
      { label: 'Prova', value: 'Polimento & pico', tone: 'text-[#EA580C] bg-orange-50' }
    ]
  },
  {
    id: 'replan',
    badge: 'REAJUSTE INTELIGENTE',
    title: 'Parou, viajou ou adoeceu? Recalibre só o futuro',
    desc: 'Se passou a data ou faltou treinos, clique em Redefinir Próximos Treinos. A IA lê tudo o que você realizou, perdeu ou relatou nas notas e adapta apenas as próximas sessões.',
    image: '/images/recovery-wellness.jpg',
    imageAlt: 'Atleta em alongamento e recuperação ativa',
    highlightTitle: 'Histórico Analisado Automaticamente',
    highlightSub: 'Preserva treinos feitos • Ajusta apenas os futuros',
    highlightTag: 'Retorno Seguro',
    progressDemo: 64,
    statusItems: [
      { label: 'Concluídos', value: 'Mantidos no histórico', tone: 'text-emerald-700 bg-emerald-50' },
      { label: 'Sinais', value: 'RPE / Notas / Faltas', tone: 'text-cyan-700 bg-cyan-50' },
      { label: 'Futuro', value: 'Carga dosada por IA', tone: 'text-[#EA580C] bg-orange-50' }
    ]
  },
  {
    id: 'tracking',
    badge: 'EVOLUÇÃO EM TEMPO REAL',
    title: 'Acompanhe cada passo até os 100%',
    desc: 'Conclua treinos com um toque, registre feedback de 1 a 5, acompanhe o comparativo Planejado × Realizado e veja a barra de Loading do seu evento avançar na hora.',
    image: '/images/swim-endurance.jpg',
    imageAlt: 'Nadador em treino técnico na piscina',
    highlightTitle: 'Loading do Evento ao Vivo',
    highlightSub: 'Atualização instantânea a cada sessão concluída',
    highlightTag: '72% concluído',
    progressDemo: 72,
    statusItems: [
      { label: 'Treinos', value: '16 de 22 concluídos', tone: 'text-emerald-700 bg-emerald-50' },
      { label: 'Volume', value: '118 / 164 km', tone: 'text-slate-700 bg-slate-100' },
      { label: 'Recordes', value: 'Novo RP detectado', tone: 'text-amber-700 bg-amber-50' }
    ]
  }
];

const MODALITY_SHOWCASE = [
  {
    id: 'RUN_WALK',
    label: 'Corrida',
    icon: 'directions_run',
    image: '/images/hero-runner.jpg',
    pillTone: 'text-rose-700 bg-rose-50 border-rose-200/80',
    headline: 'Pace, zonas cardíacas e evolução segura',
    desc: 'Dos 5 km à maratona, com controle de pace, distância, altimetria e proteção articular.',
    metrics: ['5 km • Meta 20:00', 'Pace 04:00 /km', 'Zonas Z1–Z5']
  },
  {
    id: 'CYCLING',
    label: 'Ciclismo',
    icon: 'directions_bike',
    image: '/images/coach-cycling.jpg',
    pillTone: 'text-emerald-700 bg-emerald-50 border-emerald-200/80',
    headline: 'Potência em Watts (FTP), cadência e estrada',
    desc: 'Treinos de rolo, Sweet Spot e longões com controle preciso de carga TSS e velocidade média.',
    metrics: ['FTP 265 W', 'Cadência 90 rpm', 'Altimetria & TSS']
  },
  {
    id: 'SWIMMING',
    label: 'Natação',
    icon: 'pool',
    image: '/images/swim-endurance.jpg',
    pillTone: 'text-cyan-700 bg-cyan-50 border-cyan-200/80',
    headline: 'Piscina, águas abertas e ritmo CSS /100m',
    desc: 'Prescrição clara em metros para 25m, 50m ou mar aberto, com blocos de técnica e ritmo.',
    metrics: ['CSS 01:38 /100m', 'Piscina 25m / 50m', 'Metragem exata']
  },
  {
    id: 'GYM_STRENGTH',
    label: 'Força',
    icon: 'fitness_center',
    image: '/images/recovery-wellness.jpg',
    pillTone: 'text-amber-700 bg-amber-50 border-amber-200/80',
    headline: 'Blocos de força, core e prevenção de lesões',
    desc: 'Séries, cargas (kg), escala Borg (RPE) e evolução de marcas em força funcional.',
    metrics: ['Blocos & Carga', 'Prevenção Articular', 'Escala Borg / RPE']
  },
  {
    id: 'MULTISPORT',
    label: 'Multiesporte',
    icon: 'emoji_events',
    image: '/images/coach-cycling.jpg',
    pillTone: 'text-[#EA580C] bg-orange-50 border-orange-200/80',
    headline: 'Triathlon, Duathlon e simulados Brick com T1/T2',
    desc: 'Combine natação, bike e corrida em Sprint, Olímpico ou 70.3 dentro do mesmo calendário.',
    metrics: ['Transições T1 & T2', 'Simulados Brick', 'Longos no FDS']
  }
];

const FAQ_ITEMS = [
  {
    q: 'O que acontece se eu perder treinos, viajar ou ficar doente?',
    a: 'Você usa o botão "Redefinir Próximos Treinos" no calendário ou no evento. A plataforma preserva tudo o que já foi feito e recalibra apenas os treinos futuros considerando faltas, RPE, cansaço e suas observações.'
  },
  {
    q: 'Como acompanho minha evolução rumo à prova?',
    a: 'No topo do calendário semanal há uma barra de Loading da evolução do evento que avança em tempo real conforme você marca treinos como concluídos ou parciais, além de gráficos detalhados no Dashboard.'
  },
  {
    q: 'Outros usuários conseguem ver meus treinos ou dados médicos?',
    a: 'Não. Cada conta é totalmente isolada com autenticação própria no servidor. Seus treinos, anamnese clínica PAR-Q+, eventos e recordes ficam visíveis apenas para você.'
  },
  {
    q: 'Posso usar tanto no celular quanto no computador?',
    a: 'Sim. A interface foi pensada para abrir leve no navegador do celular e no desktop, com cards comparativos legíveis, gestos rápidos de status/feedback e calendário semanal ou mensal.'
  }
];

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

// Full-bleed background photography section with smooth scroll parallax + gentle scale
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
      // 0 when entering bottom, 0.5 at viewport center, 1 when leaving top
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

  // Drift -44px..+44px + subtle zoom 1.04..1.13 during scroll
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
  const [activeCoachTab, setActiveCoachTab] = useState('planner');
  const [selectedSport, setSelectedSport] = useState('RUN_WALK');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [scrollY, setScrollY] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

  const currentTab = COACH_TABS.find((t) => t.id === activeCoachTab) || COACH_TABS[0];
  const activeSport = MODALITY_SHOWCASE.find((m) => m.id === selectedSport) || MODALITY_SHOWCASE[0];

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
      {/* 1. Floating Header: Transparent over Hero Photo, Glass White on Scroll */}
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
            <a href="#treinador" className={scrolledHeader ? 'hover:text-[#111827] transition' : 'hover:text-white transition'}>Treinador IA</a>
            <a href="#saude-banner" className={scrolledHeader ? 'hover:text-[#111827] transition' : 'hover:text-white transition'}>Saúde &amp; Reajuste</a>
            <a href="#modalidades" className={scrolledHeader ? 'hover:text-[#111827] transition' : 'hover:text-white transition'}>Esportes</a>
            <a href="#duvidas" className={scrolledHeader ? 'hover:text-[#111827] transition' : 'hover:text-white transition'}>Dúvidas</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateToRegister}
              className={`px-3.5 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                scrolledHeader
                  ? 'text-slate-700 hover:bg-slate-100'
                  : 'text-white/95 hover:bg-white/15'
              }`}
            >
              Criar conta
            </button>
            <button
              type="button"
              onClick={onNavigateToLogin}
              className={`text-xs sm:text-sm font-semibold font-['Outfit'] px-4 sm:px-5 py-2 rounded-full transition-all duration-200 flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap ${
                scrolledHeader
                  ? 'bg-[#111827] hover:bg-[#F97316] text-white'
                  : 'bg-[#F97316] hover:bg-[#EA580C] text-white'
              }`}
            >
              <span>Entrar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Full-Bleed Hero Section with Edge-to-Edge Background Photo + Scroll Parallax */}
      <section className="relative min-h-[680px] sm:min-h-[88vh] pt-24 pb-14 sm:pt-32 sm:pb-24 px-4 sm:px-6 flex items-center overflow-hidden bg-[#0F172A]">
        {/* Full-bleed background photo with smooth parallax + gentle zoom */}
        <div
          className="pointer-events-none absolute -top-12 -bottom-24 inset-x-0 will-change-transform"
          style={{
            transform: `translate3d(0, ${heroBgY.toFixed(1)}px, 0) scale(${heroBgScale.toFixed(3)})`
          }}
        >
          <img
            src="/images/hero-runner.jpg"
            alt="Atleta treinando ao amanhecer"
            className="w-full h-full object-cover object-center"
          />
        </div>

        {/* Clean editorial scrim so typography pops without hiding the athlete */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1120]/88 via-[#0B1120]/55 to-[#0B1120]/20" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/70 via-transparent to-[#0B1120]/25" />

        <div className="max-w-6xl mx-auto w-full relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Hero Message */}
          <div className="lg:col-span-7 space-y-5 sm:space-y-6 text-center lg:text-left animate-fade-in">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-[11px] font-['IBM_Plex_Mono'] font-semibold text-white/95">
              <Sparkles className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
              <span>efrAI • Saúde, Telemetria &amp; Coach IA</span>
            </div>

            <h1 className="text-[34px] sm:text-5xl lg:text-[58px] font-extrabold font-['Outfit'] tracking-tight text-white leading-[1.06]">
              Seu plano de treino, adaptado ao seu{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] via-amber-300 to-[#FDBA74]">
                ritmo real.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl mx-auto lg:mx-0">
              Planeje corrida, ciclismo, natação, força e triatlo com dosagem inteligente.
              Acompanhe a evolução do seu evento ao vivo e recalibre os próximos treinos com um toque.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1">
              <button
                type="button"
                onClick={onNavigateToLogin}
                className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] text-sm sm:text-base px-7 py-3.5 rounded-full transition-all duration-200 flex items-center gap-2 shadow-xl shadow-orange-950/30 hover:-translate-y-0.5 cursor-pointer"
              >
                <span>Acessar Plataforma</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onNavigateToRegister}
                className="w-full sm:w-auto justify-center bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold font-['Outfit'] text-sm sm:text-base px-7 py-3.5 rounded-full border border-white/30 transition cursor-pointer"
              >
                Criar Conta Gratuita
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-200/95">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Multiesporte &amp; Brick
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Reajuste Inteligente
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Conta 100% Privada
              </span>
            </div>
          </div>

          {/* Right Floating Glass Cards with Scroll Counter-Parallax */}
          <div
            className="lg:col-span-5 flex flex-col gap-3.5 items-stretch sm:items-end transition-transform duration-150 max-sm:!transform-none"
            style={{ transform: `translate3d(0, ${heroCardParallaxY.toFixed(1)}px, 0)` }}
          >
            {/* Floating Glass Card 1: Live Event Loading Bar */}
            <div className="sm:animate-float-slow w-full sm:max-w-[300px] bg-white/92 backdrop-blur-xl rounded-2xl p-4 border border-white/70 shadow-2xl">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-['Outfit'] font-bold text-[#111827] truncate">
                  <Trophy className="w-4 h-4 text-[#F97316] shrink-0" />
                  Corrida 10K • Faltam 18d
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
                <span>15/22 treinos</span>
                <span>84 / 120 km</span>
              </div>
            </div>

            {/* Floating Glass Card 2: Weekly Workout Card Preview */}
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
                Intervalado 8x400m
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
                  <span className="font-semibold text-[#111827]">Forte</span>
                  <GoogleIcon name="favorite" filled className="w-4 h-4 mx-auto text-red-500" />
                  <span className="font-semibold text-[#111827]">168 bpm</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Modular Interactive Feature Tabs (White, Airy Canvas) */}
      <section id="treinador" className="py-16 sm:py-24 px-4 sm:px-6 bg-white">
        <div className="max-w-6xl mx-auto space-y-10">
          <Reveal className="max-w-2xl space-y-2.5">
            <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] uppercase tracking-wider">
              INTELIGÊNCIA QUE ACOMPANHA VOCÊ
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold font-['Outfit'] tracking-tight text-[#111827] leading-tight">
              Do planejamento inicial ao reajuste no meio do caminho.
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 items-center">
            <Reveal variant="left" className="lg:col-span-5 space-y-3">
              {COACH_TABS.map((tab) => {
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

      {/* 4. Immersive Full-Bleed Story Band (Scroll Parallax + Zoom Photo) */}
      <ParallaxPhotoBand
        id="saude-banner"
        imageSrc="/images/recovery-wellness.jpg"
        imageAlt="Atleta cuidando da saúde, recuperação e bem-estar"
        minHeightClass="min-h-[460px] sm:min-h-[560px]"
        overlayClass="bg-gradient-to-r from-[#0B1120]/85 via-[#0B1120]/55 to-[#0B1120]/30"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-2xl space-y-5 text-white">
            <Reveal>
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-[11px] font-['IBM_Plex_Mono'] font-semibold text-white">
                <HeartPulse className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                SAÚDE EM PRIMEIRO LUGAR • PRIVACIDADE TOTAL
              </span>
            </Reveal>

            <Reveal delayMs={80}>
              <h2 className="text-3xl sm:text-5xl font-extrabold font-['Outfit'] tracking-tight leading-[1.08]">
                Treine forte quando der. Descanse quando o corpo pedir.
              </h2>
            </Reveal>

            <Reveal delayMs={150}>
              <p className="text-sm sm:text-lg text-slate-200 leading-relaxed">
                A triagem clínica PAR-Q+, o histórico de dores (EVA) e seus sinais de cansaço guiam a
                IA antes de cada prescrição — em uma conta isolada onde só você enxerga seus dados.
              </p>
            </Reveal>

            <Reveal delayMs={220} className="flex flex-wrap gap-2.5 pt-2">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-xs font-semibold">
                <Stethoscope className="w-4 h-4 text-rose-300" />
                Anamnese PAR-Q+
              </span>
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-xs font-semibold">
                <Lock className="w-4 h-4 text-cyan-300" />
                Dados Isolados por Usuário
              </span>
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-xs font-semibold">
                <BarChart2 className="w-4 h-4 text-amber-300" />
                46 Recordes &amp; 26 Badges
              </span>
            </Reveal>
          </div>
        </div>
      </ParallaxPhotoBand>

      {/* 5. Clean Sport Switcher (5 Modalidades) */}
      <section id="modalidades" className="py-16 sm:py-24 px-4 sm:px-6 bg-[#F6F5F1]/80 border-b border-slate-200/60">
        <div className="max-w-6xl mx-auto space-y-8">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] uppercase tracking-wider">
              MULTI-MODALIDADE
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold font-['Outfit'] tracking-tight text-[#111827]">
              Um calendário feito para cada esporte
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Métricas específicas para corrida, bike, natação, força e provas combinadas.
            </p>
          </Reveal>

          <Reveal delayMs={60} className="flex flex-wrap justify-center gap-2">
            {MODALITY_SHOWCASE.map((m) => {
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

      {/* 6. Interactive FAQ Accordion (Clean White Canvas) */}
      <section id="duvidas" className="py-14 sm:py-22 px-4 sm:px-6 bg-white">
        <div className="max-w-3xl mx-auto space-y-7">
          <Reveal className="text-center space-y-2">
            <span className="text-xs font-['IBM_Plex_Mono'] font-bold text-slate-400 uppercase tracking-wider">
              PERGUNTAS FREQUENTES
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-['Outfit'] text-[#111827]">
              Tudo o que você precisa saber
            </h2>
          </Reveal>

          <Reveal delayMs={80} className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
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

      {/* 7. Full-Bleed Closing Photo CTA Banner (Parallax Scroll Photo) */}
      <ParallaxPhotoBand
        imageSrc="/images/coach-cycling.jpg"
        imageAlt="Ciclista em estrada aberta com foco no próximo objetivo"
        minHeightClass="min-h-[420px] sm:min-h-[500px]"
        overlayClass="bg-gradient-to-t from-[#0B1120]/88 via-[#0B1120]/60 to-[#0B1120]/45"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center space-y-5 text-white">
          <Reveal>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-['IBM_Plex_Mono'] font-bold text-orange-200 uppercase tracking-wider bg-white/12 backdrop-blur-md px-3.5 py-1 rounded-full border border-white/20">
              <ShieldCheck className="w-3.5 h-3.5 text-[#F97316]" />
              COMECE EM SEGUNDOS
            </span>
          </Reveal>

          <Reveal delayMs={80}>
            <h2 className="text-3xl sm:text-5xl font-extrabold font-['Outfit'] tracking-tight leading-tight max-w-2xl mx-auto">
              Seu próximo ciclo começa aqui, no seu ritmo.
            </h2>
          </Reveal>

          <Reveal delayMs={140}>
            <p className="text-sm sm:text-lg text-slate-200 max-w-xl mx-auto">
              Entre na sua conta ou crie seu perfil gratuito na{' '}
              <strong className="text-white">
                efr<span className="text-[#F97316]">AI</span>
              </strong>{' '}
              para planejar seu evento e acompanhar cada treino.
            </p>
          </Reveal>

          <Reveal delayMs={200} className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onNavigateToLogin}
              className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-bold font-['Outfit'] px-8 py-3.5 rounded-full transition flex items-center gap-2 shadow-xl shadow-orange-950/30 hover:-translate-y-0.5 cursor-pointer"
            >
              <span>Entrar Agora</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onNavigateToRegister}
              className="w-full sm:w-auto justify-center bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold font-['Outfit'] px-8 py-3.5 rounded-full border border-white/30 transition cursor-pointer"
            >
              Criar Conta Gratuita
            </button>
          </Reveal>
        </div>
      </ParallaxPhotoBand>

      {/* 8. Minimalist Google-style Footer (#F6F5F1) */}
      <footer className="bg-[#F6F5F1] border-t border-slate-200/80 py-7 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="font-['IBM_Plex_Mono'] font-medium">
            efr<span className="text-[#EA580C] font-bold">AI</span> • Saúde Clínica, Telemetria &amp; Coach IA
          </div>
          <div className="flex items-center gap-5 font-medium">
            <a href="#treinador" className="hover:text-[#111827] transition">Treinador IA</a>
            <a href="#saude-banner" className="hover:text-[#111827] transition">Saúde</a>
            <a href="#modalidades" className="hover:text-[#111827] transition">Esportes</a>
            <button type="button" onClick={onNavigateToLogin} className="hover:text-[#111827] transition cursor-pointer">
              Entrar
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
