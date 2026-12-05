import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  Award,
  BarChart2,
  Check,
  CheckCircle2,
  Cpu,
  HeartPulse,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trophy
} from './GoogleIcon';
import GoogleIcon from './GoogleIcon';

const MODALITY_SHOWCASE = [
  {
    id: 'RUN_WALK',
    label: 'Corrida',
    icon: 'directions_run',
    image: '/images/hero-runner.jpg',
    accent: 'text-rose-600 bg-rose-50 border-rose-200',
    headline: 'Pace, distância, tiros e elevação sob medida',
    desc: 'Prescrições para 5K, 10K, Meia Maratona e Maratona com ajuste automático de zonas cardíacas Z1–Z5 e proteção clínica articular.',
    metrics: ['5 km • Meta 20:00', 'Pace 04:00 /km', 'VO2 & Limiar Z4–Z5']
  },
  {
    id: 'CYCLING',
    label: 'Ciclismo',
    icon: 'directions_bike',
    image: '/images/coach-cycling.jpg',
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    headline: 'Potência em Watts (FTP), cadência e altimetria',
    desc: 'Treinos de rolo estruturados, Sweet Spot, velocidade média e Gran Fondo com monitoramento preciso de carga TSS.',
    metrics: ['FTP 265 W • 3.9 W/kg', 'Cadência 90 rpm', 'Altimetria Acumulada']
  },
  {
    id: 'SWIMMING',
    label: 'Natação',
    icon: 'pool',
    image: '/images/swim-endurance.jpg',
    accent: 'text-cyan-700 bg-cyan-50 border-cyan-200',
    headline: 'Piscina, águas abertas e pace CSS /100m',
    desc: 'Controle exato por metragem, estilo de nado, séries intervaladas na borda e evolução de ritmo por 100 metros.',
    metrics: ['CSS 01:38 /100m', 'Piscina 25m / 50m', 'Metragem por Sessão']
  },
  {
    id: 'GYM_STRENGTH',
    label: 'Força',
    icon: 'fitness_center',
    image: '/images/recovery-wellness.jpg',
    accent: 'text-amber-700 bg-amber-50 border-amber-200',
    headline: 'Séries, repetições, carga (kg) e tonelagem',
    desc: 'Construtor de blocos de fortalecimento, prevenção de lesões e acompanhamento de recordes em Agachamento, Terra e Supino.',
    metrics: ['1RM & Tonelagem', 'Core & Prevenção', 'Escala Borg / RPE']
  },
  {
    id: 'MULTISPORT',
    label: 'Triathlon',
    icon: 'emoji_events',
    image: '/images/coach-cycling.jpg',
    accent: 'text-[#EA580C] bg-orange-50 border-orange-200',
    headline: 'Provas combinadas e treinos Brick com T1/T2',
    desc: 'Planejamento para Sprint, Olímpico, Half 70.3 e Full 140.6 integrando natação, ciclismo e corrida no mesmo ciclo.',
    metrics: ['Formato 70.3 / Sprint', 'Simulados Brick', 'Transições T1 & T2']
  }
];

// Reusable IntersectionObserver Scroll Reveal Wrapper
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
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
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

export default function LandingView({ onNavigateToLogin, onNavigateToRegister }) {
  const [selectedSport, setSelectedSport] = useState('RUN_WALK');
  const [scrollY, setScrollY] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

  const activeSport = MODALITY_SHOWCASE.find(m => m.id === selectedSport) || MODALITY_SHOWCASE[0];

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

  const heroParallaxY = Math.min(28, scrollY * 0.08);
  const heroCardParallaxY = Math.max(-22, -scrollY * 0.05);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827] font-['Inter'] overflow-x-hidden">
      {/* 1. Sticky Top Bar + Scroll Progress Indicator */}
      <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div
          className="h-[3px] bg-gradient-to-r from-[#F97316] via-amber-400 to-[#EA580C] transition-[width] duration-100"
          style={{ width: `${scrollProgress}%` }}
        />
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#111827] flex items-center justify-center font-bold font-['Outfit'] text-[#F97316] text-base sm:text-lg shadow-xs">
              E
            </div>
            <div>
              <div className="font-['Outfit'] font-black tracking-wide text-[#111827] text-sm sm:text-base leading-none flex items-center gap-1.5">
                EFRA
                <span className="text-[8px] sm:text-[9px] bg-[#F97316] text-white font-extrabold px-1.5 py-0.5 rounded uppercase">
                  PRO
                </span>
              </div>
              <div className="text-[8px] sm:text-[9px] font-['IBM_Plex_Mono'] tracking-[0.16em] sm:tracking-[0.2em] text-slate-400 font-semibold">
                HEALTH &amp; SPORTS
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#coach-ia" className="hover:text-[#111827] transition">Treinador IA</a>
            <a href="#modalidades" className="hover:text-[#111827] transition">Planilhas</a>
            <a href="#saude" className="hover:text-[#111827] transition">Saúde &amp; Anamnese</a>
            <a href="#conquistas" className="hover:text-[#111827] transition">Recordes &amp; Badges</a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={onNavigateToRegister}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer whitespace-nowrap"
            >
              Criar conta
            </button>
            <button
              type="button"
              onClick={onNavigateToLogin}
              className="bg-[#F97316] hover:bg-[#EA580C] text-white text-xs sm:text-sm font-bold font-['Outfit'] px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full transition flex items-center gap-1.5 shadow-sm hover:shadow cursor-pointer whitespace-nowrap"
            >
              <span>Entrar</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Hero Section with Photography + Parallax Floating Cards */}
      <section className="relative pt-7 pb-10 sm:pt-16 sm:pb-24 px-4 sm:px-6 overflow-hidden">
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] sm:w-[780px] h-[280px] sm:h-[360px] rounded-full bg-gradient-to-r from-orange-200/40 via-amber-100/40 to-cyan-200/40 blur-3xl" />

        <div className="max-w-7xl mx-auto relative grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 space-y-4 sm:space-y-6 text-center lg:text-left animate-fade-in">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-2xs text-[10px] sm:text-[11px] font-['IBM_Plex_Mono'] font-bold text-slate-700 whitespace-nowrap">
              <Sparkles className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
              <span className="sm:hidden">TREINADOR IA • SAÚDE &amp; ENDURANCE</span>
              <span className="hidden sm:inline">PERSONAL HEALTH &amp; PERFORMANCE COACH • COM IA GEMINI</span>
            </div>

            <h1 className="text-[28px] sm:text-5xl lg:text-6xl font-black font-['Outfit'] tracking-tight text-[#111827] leading-[1.12] sm:leading-[1.06]">
              Conheça seu novo{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] to-[#EA580C]">
                treinador pessoal
              </span>{' '}
              de saúde e endurance.
            </h1>

            <p className="text-[15px] sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto lg:mx-0">
              Conecte seus treinos de corrida, ciclismo, natação e força à sua anamnese clínica.
              Receba planilhas dosadas por Inteligência Artificial, acompanhe sua evolução e alcance
              novos recordes sem ultrapassar seus limites.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={onNavigateToLogin}
                className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] text-sm sm:text-base px-6 py-3 sm:px-7 sm:py-3.5 rounded-full transition flex items-center gap-2 shadow-lg shadow-orange-500/20 cursor-pointer"
              >
                <span>Acessar Plataforma</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onNavigateToRegister}
                className="w-full sm:w-auto justify-center bg-white hover:bg-slate-50 text-[#111827] font-bold font-['Outfit'] text-sm sm:text-base px-6 py-3 sm:px-7 sm:py-3.5 rounded-full border border-slate-300 transition cursor-pointer"
              >
                Criar Conta Gratuita
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 pt-1 text-[11px] sm:text-xs font-['IBM_Plex_Mono'] text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500 shrink-0" />
                Planilha Semanal &amp; Mensal
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500 shrink-0" />
                46 Recordes + 26 Badges
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500 shrink-0" />
                Segurança Clínica PAR-Q+
              </span>
            </div>
          </div>

          {/* Right Hero Photography + Floating UI Overlays (stacked cleanly on mobile so image stays clear) */}
          <div className="lg:col-span-6 relative pb-2 sm:pb-6 space-y-3 sm:space-y-0">
            <div
              className="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-xl sm:shadow-2xl border border-slate-200/80 aspect-[16/10] sm:aspect-[16/11] transition-transform duration-150 max-sm:!transform-none"
              style={{ transform: `translateY(${heroParallaxY}px)` }}
            >
              <img
                src="/images/hero-runner.jpg"
                alt="Atleta conferindo métricas no relógio durante treino ao amanhecer"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/75 via-[#111827]/10 to-transparent" />

              {/* Compact Badge on Mobile / Full Floating Coach Card on Desktop */}
              <div className="sm:hidden absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 bg-[#111827]/85 backdrop-blur-md text-white px-3 py-2 rounded-xl border border-white/15">
                <span className="flex items-center gap-1.5 text-[10px] font-['IBM_Plex_Mono'] text-[#F97316] font-bold uppercase">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  Coach Gemini • IA
                </span>
                <span className="text-[10px] font-['IBM_Plex_Mono'] text-emerald-300 font-bold">
                  Sub-20 nos 5km
                </span>
              </div>

              <div className="hidden sm:block animate-float-slow absolute top-4 left-4 right-auto max-w-xs bg-[#111827]/90 backdrop-blur-md text-white px-4 py-3 rounded-2xl border border-white/15 shadow-xl">
                <div className="flex items-center gap-1.5 text-[10px] font-['IBM_Plex_Mono'] text-[#F97316] font-bold uppercase">
                  <Sparkles className="w-3.5 h-3.5" />
                  Coach Gemini • Dosagem Inteligente
                </div>
                <p className="text-xs text-slate-200 mt-1 leading-snug">
                  “3 sessões-chave esta semana e 2 dias regenerativos para buscar o sub-20 nos 5km.”
                </p>
              </div>
            </div>

            {/* Bottom Card: clean standalone card on mobile, floating overlay on sm+ */}
            <div
              className="relative sm:absolute sm:-bottom-4 sm:right-4 w-full sm:w-64 bg-white/95 backdrop-blur-md rounded-2xl overflow-hidden shadow-lg sm:shadow-2xl border border-slate-200 transition-transform duration-150 max-sm:!transform-none"
              style={{ transform: `translateY(${heroCardParallaxY}px)` }}
            >
              <div className="bg-[#86EFAC] text-[#064E3B] px-3 py-1.5 grid grid-cols-3 items-center">
                <GoogleIcon name="check" className="w-4 h-4 font-bold" />
                <div className="flex justify-center">
                  <GoogleIcon name="directions_run" className="w-5 h-5 text-[#111827]" />
                </div>
                <div className="flex justify-end">
                  <GoogleIcon name="sentiment_satisfied" className="w-4 h-4" />
                </div>
              </div>
              <div className="px-3 py-1.5 border-b border-slate-100 text-xs font-bold font-['Outfit'] text-center">
                Tiros 10x400m Z5
              </div>
              <div className="bg-gradient-to-r from-amber-300 via-amber-400 to-[#F97316] text-[#111827] px-2 py-0.5 text-[9px] font-['IBM_Plex_Mono'] font-black flex items-center justify-center gap-1">
                <Trophy className="w-3 h-3" />
                <span>NOVO RP • 03:48 /km</span>
              </div>
              <div className="p-2.5 space-y-1 font-['IBM_Plex_Mono'] text-[11px]">
                <div className="grid grid-cols-[1fr_20px_1fr] items-center text-center">
                  <span className="font-semibold">8 km</span>
                  <GoogleIcon name="add_road" filled className="w-3.5 h-3.5 mx-auto" />
                  <span className="text-[#15803D] font-bold">8.0 km</span>
                </div>
                <div className="grid grid-cols-[1fr_20px_1fr] items-center text-center">
                  <span>0:42:00</span>
                  <GoogleIcon name="timer" className="w-3.5 h-3.5 mx-auto" />
                  <span className="text-[#15803D] font-bold">39:10</span>
                </div>
                <div className="grid grid-cols-[1fr_20px_1fr] items-center text-center">
                  <span>Forte</span>
                  <GoogleIcon name="favorite" filled className="w-3.5 h-3.5 mx-auto" />
                  <span className="font-semibold">171 bpm</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Section: Treinador IA para Eventos (Zig-Zag + Scroll Reveal) */}
      <section id="coach-ia" className="py-10 sm:py-22 px-4 sm:px-6 bg-white border-y border-slate-200/70 overflow-hidden">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 items-center">
          <Reveal variant="left" className="lg:col-span-6 order-2 lg:order-1">
            <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg sm:shadow-xl border border-slate-200 group bg-white">
              <div className="relative h-52 sm:h-96 overflow-hidden">
                <img
                  src="/images/coach-cycling.jpg"
                  alt="Ciclista subindo serra ao nascer do sol"
                  className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/75 via-[#111827]/15 to-transparent" />
              </div>

              <div className="relative sm:absolute sm:bottom-4 sm:left-4 sm:right-4 bg-white/95 backdrop-blur-md sm:rounded-2xl p-3.5 sm:p-4 border-t sm:border border-slate-200 sm:shadow-lg space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#F97316] text-white flex items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold font-['Outfit'] text-[#111827] truncate">Evento + IA • Periodização Pronta</div>
                      <div className="text-[10px] font-['IBM_Plex_Mono'] text-slate-500">5 km • Meta 20:00 (Atual 22:00)</div>
                    </div>
                  </div>
                  <span className="text-[9px] font-['IBM_Plex_Mono'] font-bold bg-[#111827] text-[#F97316] px-2 py-0.5 rounded-full shrink-0">
                    GEMINI IA
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono'] bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                  <span className="text-slate-600">Dose ideal recomendada:</span>
                  <strong className="text-[#EA580C]">4 sessões/sem • 3 dias off</strong>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal variant="right" delayMs={120} className="lg:col-span-6 order-1 lg:order-2 space-y-3 sm:space-y-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] uppercase tracking-wider">
              <Cpu className="w-4 h-4" />
              COACH INTELIGENTE • GEMINI
            </span>
            <h2 className="text-2xl sm:text-4xl font-black font-['Outfit'] text-[#111827] leading-tight">
              Orientação proativa baseada nos seus objetivos e no seu ritmo real.
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              Cadastre uma prova esportiva com data alvo, distância, pace ou tempo desejado.
              O Treinador IA monta toda a periodização semanal, mostra o resumo completo para sua
              aprovação e insere os treinos direto no seu calendário.
            </p>
            <ul className="space-y-2.5 text-sm text-slate-700 pt-1">
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#F97316] shrink-0" />
                <span>Resumo transparente antes de confirmar (<strong>Salvar ou Cancelar</strong>)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#F97316] shrink-0" />
                <span>Reorganização fácil: arraste cards entre os dias da semana</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#F97316] shrink-0" />
                <span>Alertas automáticos quando a execução passa de +20% do planejado</span>
              </li>
            </ul>
          </Reveal>
        </div>
      </section>

      {/* 4. Section: Planilhas Adaptativas & Foto Dinâmica por Modalidade */}
      <section id="modalidades" className="py-10 sm:py-22 px-4 sm:px-6 overflow-hidden">
        <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2.5 sm:space-y-3">
            <span className="text-[11px] sm:text-xs font-['IBM_Plex_Mono'] font-bold text-[#EA580C] uppercase tracking-wider">
              MULTI-MODALIDADE REAL
            </span>
            <h2 className="text-2xl sm:text-4xl font-black font-['Outfit'] text-[#111827] leading-tight">
              Planos e métricas específicas para cada esporte
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Selecione uma modalidade abaixo para visualizar métricas e cenários reais de treino.
            </p>
          </Reveal>

          {/* Interactive Sport Pills */}
          <Reveal delayMs={80} className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
            {MODALITY_SHOWCASE.map((m) => {
              const active = m.id === selectedSport;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedSport(m.id)}
                  className={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold font-['Outfit'] flex items-center gap-1.5 sm:gap-2 border transition cursor-pointer ${
                    active
                      ? 'bg-[#111827] text-white border-[#111827] shadow-md'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <GoogleIcon name={m.icon} className={`w-4 h-4 ${active ? 'text-[#F97316]' : 'text-slate-500'}`} />
                  {m.label}
                </button>
              );
            })}
          </Reveal>

          {/* Selected Sport Showcase Card with Photo */}
          <Reveal delayMs={140}>
            <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl overflow-hidden shadow-md grid grid-cols-1 lg:grid-cols-12 max-w-6xl mx-auto">
              <div className="lg:col-span-5 relative h-48 sm:h-64 lg:h-auto lg:min-h-[300px] overflow-hidden group">
                <img
                  key={activeSport.image}
                  src={activeSport.image}
                  alt={activeSport.label}
                  className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105 animate-fade-in"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/70 via-transparent to-transparent" />
                <span className={`absolute bottom-3 left-3 sm:bottom-4 sm:left-4 inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-['IBM_Plex_Mono'] font-bold px-2.5 sm:px-3 py-1 rounded-full border backdrop-blur-sm ${activeSport.accent}`}>
                  <GoogleIcon name={activeSport.icon} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  {activeSport.label.toUpperCase()}
                </span>
              </div>

              <div className="lg:col-span-7 p-4 sm:p-8 flex flex-col justify-center space-y-4 sm:space-y-5">
                <div className="space-y-2">
                  <h3 className="text-xl sm:text-3xl font-bold font-['Outfit'] text-[#111827] leading-snug">
                    {activeSport.headline}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {activeSport.desc}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {activeSport.metrics.map((metric) => (
                    <div
                      key={metric}
                      className="bg-[#F8FAFC] border border-slate-200 rounded-xl sm:rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 font-['IBM_Plex_Mono'] text-[11px] sm:text-xs font-bold text-[#111827]"
                    >
                      <span>{metric}</span>
                      <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Reveal>

          {/* 3-Photo Editorial Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5 pt-2 sm:pt-4">
            <Reveal delayMs={50} className="relative rounded-2xl overflow-hidden border border-slate-200 h-44 sm:h-56 group shadow-xs">
              <img src="/images/swim-endurance.jpg" alt="Natação de performance" className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/85 via-[#111827]/20 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 text-white">
                <div className="text-[10px] font-['IBM_Plex_Mono'] text-cyan-300 font-bold uppercase">NATAÇÃO &amp; CSS</div>
                <div className="text-sm font-bold font-['Outfit']">Metragem em piscina e águas abertas</div>
              </div>
            </Reveal>

            <Reveal delayMs={150} className="relative rounded-2xl overflow-hidden border border-slate-200 h-44 sm:h-56 group shadow-xs">
              <img src="/images/coach-cycling.jpg" alt="Ciclismo de estrada" className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/85 via-[#111827]/20 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 text-white">
                <div className="text-[10px] font-['IBM_Plex_Mono'] text-emerald-300 font-bold uppercase">CICLISMO &amp; WATTS</div>
                <div className="text-sm font-bold font-['Outfit']">Potência FTP, cadência e altimetria</div>
              </div>
            </Reveal>

            <Reveal delayMs={250} className="relative rounded-2xl overflow-hidden border border-slate-200 h-44 sm:h-56 group shadow-xs">
              <img src="/images/recovery-wellness.jpg" alt="Recuperação e bem-estar" className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/85 via-[#111827]/20 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 text-white">
                <div className="text-[10px] font-['IBM_Plex_Mono'] text-amber-300 font-bold uppercase">SAÚDE &amp; RECUPERAÇÃO</div>
                <div className="text-sm font-bold font-['Outfit']">Prevenção de lesões e força estrutural</div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 5. Section: Saúde Clínica, Recuperação & Pilares (Zig-Zag + Stagger Cards) */}
      <section id="saude" className="py-10 sm:py-22 px-4 sm:px-6 bg-white border-y border-slate-200/70 space-y-10 sm:space-y-14 overflow-hidden">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 items-center">
          <Reveal variant="left" className="lg:col-span-6 space-y-3 sm:space-y-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-['IBM_Plex_Mono'] font-bold text-rose-600 uppercase tracking-wider">
              <HeartPulse className="w-4 h-4" />
              SAÚDE EM PRIMEIRO LUGAR
            </span>
            <h2 className="text-2xl sm:text-4xl font-black font-['Outfit'] text-[#111827] leading-tight">
              Descanse melhor, recupere com segurança e evolua sem quebrar.
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              Seu histórico médico, dores articulares, nível de cansaço (Borg/RPE) e frequência
              cardíaca em repouso guiam cada ajuste de carga no calendário.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1 font-['IBM_Plex_Mono']">
              <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-3 sm:p-3.5">
                <div className="text-[10px] text-slate-400 font-bold uppercase">FC REPOUSO</div>
                <div className="text-lg sm:text-xl font-black text-[#111827] mt-0.5">46 bpm</div>
              </div>
              <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-3 sm:p-3.5">
                <div className="text-[10px] text-slate-400 font-bold uppercase">VO2 MAX</div>
                <div className="text-lg sm:text-xl font-black text-[#F97316] mt-0.5">58.4 ml/kg</div>
              </div>
            </div>
          </Reveal>

          <Reveal variant="right" delayMs={100} className="lg:col-span-6">
            <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg sm:shadow-xl border border-slate-200 group">
              <img
                src="/images/recovery-wellness.jpg"
                alt="Atleta realizando alongamento e recuperação pós-treino"
                className="w-full h-52 sm:h-96 object-cover object-center transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-slate-200 shadow-md flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-[#111827]">
                  PAR-Q+ &amp; Triagem Ativa
                </span>
              </div>
            </div>
          </Reveal>
        </div>

        {/* 3 Staggered Pillars */}
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          <Reveal delayMs={0}>
            <div className="h-full bg-[#F8FAFC] rounded-3xl p-6 border border-slate-200 space-y-3 hover:shadow-md transition">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
                <Stethoscope className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold font-['Outfit'] text-[#111827]">
                Anamnese &amp; Triagem PAR-Q+
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Registro clínico completo de histórico respiratório, cardíaco, cirurgias, dores atuais
                (escala EVA) e medicamentos contínuos — tudo considerado pela IA antes de prescrever.
              </p>
            </div>
          </Reveal>

          <Reveal delayMs={120}>
            <div className="h-full bg-[#F8FAFC] rounded-3xl p-6 border border-slate-200 space-y-3 hover:shadow-md transition">
              <div className="w-11 h-11 rounded-2xl bg-cyan-50 border border-cyan-200 text-cyan-700 flex items-center justify-center">
                <BarChart2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold font-['Outfit'] text-[#111827]">
                Dashboard de Evolução
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Filtre por dia, semana, mês, modalidade ou execução (treinado × não realizado) com
                gráficos de evolução temporal, rosca e barras comparativas.
              </p>
            </div>
          </Reveal>

          <Reveal delayMs={240}>
            <div id="conquistas" className="h-full bg-[#F8FAFC] rounded-3xl p-6 border border-slate-200 space-y-3 hover:shadow-md transition">
              <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-200 text-[#F97316] flex items-center justify-center">
                <Trophy className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold font-['Outfit'] text-[#111827]">
                46 Recordes &amp; 26 Badges
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Detecção automática de RPs em corrida, ciclismo, natação e força, selo visual nos
                cards da semana, XP por nível e conquistas progressivas.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 6. Closing Conversion CTA Banner */}
      <section className="py-10 sm:py-20 px-4 sm:px-6 overflow-hidden">
        <Reveal>
          <div className="max-w-5xl mx-auto bg-[#111827] text-white rounded-2xl sm:rounded-3xl p-6 sm:p-12 text-center space-y-4 sm:space-y-5 shadow-2xl relative overflow-hidden">
            <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#F97316]/20 blur-2xl" />
            <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-['IBM_Plex_Mono'] font-bold text-[#F97316] uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              PLATAFORMA PRONTA PARA VOCÊ
            </span>
            <h2 className="text-2xl sm:text-4xl font-black font-['Outfit'] leading-tight">
              Comece a treinar com inteligência hoje mesmo.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
              Entre com sua conta ou crie seu perfil de atleta para acessar o calendário semanal,
              o Dashboard e seu Treinador IA pessoal.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onNavigateToLogin}
                className="w-full sm:w-auto justify-center bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] px-8 py-3.5 rounded-full transition flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <span>Entrar Agora</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onNavigateToRegister}
                className="w-full sm:w-auto justify-center bg-slate-800 hover:bg-slate-700 text-white font-bold font-['Outfit'] px-8 py-3.5 rounded-full border border-slate-700 transition cursor-pointer"
              >
                Criar Nova Conta
              </button>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 px-4 sm:px-6 text-center text-xs font-['IBM_Plex_Mono'] text-slate-500">
        EFRA PRO SPORTS • Saúde Clínica, Telemetria &amp; Performance com IA
      </footer>
    </div>
  );
}
