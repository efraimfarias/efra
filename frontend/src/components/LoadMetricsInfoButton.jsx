import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, Info, X } from './GoogleIcon';
import { useI18n } from '../i18n/I18nContext';

const COPY = {
  pt: {
    buttonTitle: 'Entenda o Monitor de Carga (ATL, CTL, TSB e ACWR)',
    title: 'Entenda sua Carga de Treino',
    subtitle: 'Guia simples de fadiga, preparo físico e risco de lesão',
    close: 'Fechar',
    statusSummaries: {
      OPTIMAL: (r) => `Você está na Zona Ótima (ACWR ${r}): evoluindo com equilíbrio entre esforço e recuperação.`,
      WARNING: (r) => `Atenção (ACWR ${r}): sua carga dos últimos 7 dias está acima da média do último mês. Controle o ritmo se sentir cansaço.`,
      HIGH_RISK: (r) => `Risco Alto (ACWR ${r}): aumento brusco de carga recente. Priorize descanso e treinos leves antes de forçar.`,
      UNDERTRAINING: (r) => `Carga Baixa (ACWR ${r}): semana mais leve que sua média de 28 dias — normal em recuperação ou pós-prova.`,
      CALIBRATING: () => 'Em calibração: como você não teve histórico suficiente nas semanas anteriores (base CTL ainda baixa), o ACWR ainda não indica sobrecarga. Continue registrando para formar sua média de 28 dias.',
      NO_DATA: () => 'Registre mais treinos executados para calibrar sua base de condicionamento de 28 dias.'
    },
    metrics: [
      {
        key: 'atl',
        code: 'ATL (7 dias)',
        name: 'Fadiga Recente',
        desc: 'Média do esforço (TSS) nos últimos 7 dias. Mostra o quanto você se exigiu esta semana.'
      },
      {
        key: 'ctl',
        code: 'CTL (28 dias)',
        name: 'Base / Condicionamento',
        desc: 'Média do último mês. Representa o lastro físico que seu corpo já está acostumado a suportar.'
      },
      {
        key: 'tsb',
        code: 'TSB (Forma)',
        name: 'Descanso vs Cansaço',
        desc: 'É a conta CTL − ATL. Positivo = corpo descansado (bom para prova); muito negativo (< -15) = fadiga alta.'
      },
      {
        key: 'ewma',
        code: 'EWMA',
        name: 'Peso dos Treinos',
        desc: 'Método de média ponderada: o treino de ontem pesa mais no cálculo do que um treino de 3 semanas atrás.'
      }
    ],
    zonesTitle: 'Zonas do ACWR (Carga da Semana ÷ Base do Mês)',
    zones: [
      { id: 'UNDERTRAINING', range: '< 0.8', label: 'Leve', tone: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-300' },
      { id: 'OPTIMAL', range: '0.8–1.3', label: 'Ótima', tone: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' },
      { id: 'WARNING', range: '1.3–1.5', label: 'Atenção', tone: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300' },
      { id: 'HIGH_RISK', range: '> 1.5', label: 'Risco', tone: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300' }
    ]
  },
  en: {
    buttonTitle: 'Understand Load Monitor (ATL, CTL, TSB & ACWR)',
    title: 'Understand Your Training Load',
    subtitle: 'Simple guide to fatigue, fitness base, and injury risk',
    close: 'Close',
    statusSummaries: {
      OPTIMAL: (r) => `Sweet Spot (ACWR ${r}): building fitness with a safe balance between effort and recovery.`,
      WARNING: (r) => `Caution (ACWR ${r}): your 7-day load is above your 28-day average. Ease intensity if feeling tired.`,
      HIGH_RISK: (r) => `High Risk (ACWR ${r}): sharp spike in recent load. Prioritize sleep and recovery days.`,
      UNDERTRAINING: (r) => `Low Load (ACWR ${r}): lighter week than your 28-day base — typical in recovery or taper.`,
      CALIBRATING: () => 'Calibrating: without enough history from previous weeks (low CTL base), ACWR does not yet reflect real overload. Keep logging sessions to build your 28-day baseline.',
      NO_DATA: () => 'Log more executed workouts to calibrate your 28-day fitness baseline.'
    },
    metrics: [
      {
        key: 'atl',
        code: 'ATL (7 days)',
        name: 'Acute Fatigue',
        desc: 'Rolling load (TSS) over the last 7 days. Reflects how hard this week has been.'
      },
      {
        key: 'ctl',
        code: 'CTL (28 days)',
        name: 'Fitness Base',
        desc: 'Rolling 28-day average load. Represents the training volume your body is adapted to.'
      },
      {
        key: 'tsb',
        code: 'TSB (Form)',
        name: 'Freshness vs Fatigue',
        desc: 'CTL − ATL. Positive = fresh/rested (great for race day); very negative (< -15) = high fatigue.'
      },
      {
        key: 'ewma',
        code: 'EWMA',
        name: 'Recent Weighting',
        desc: 'Exponentially weighted moving average: yesterday’s session counts more than one from 3 weeks ago.'
      }
    ],
    zonesTitle: 'ACWR Zones (7-Day Load ÷ 28-Day Base)',
    zones: [
      { id: 'UNDERTRAINING', range: '< 0.8', label: 'Light', tone: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-300' },
      { id: 'OPTIMAL', range: '0.8–1.3', label: 'Optimal', tone: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' },
      { id: 'WARNING', range: '1.3–1.5', label: 'Caution', tone: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300' },
      { id: 'HIGH_RISK', range: '> 1.5', label: 'Risk', tone: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300' }
    ]
  },
  es: {
    buttonTitle: 'Entiende el Monitor de Carga (ATL, CTL, TSB y ACWR)',
    title: 'Entiende tu Carga de Entreno',
    subtitle: 'Guía simple de fatiga, base física y riesgo de lesión',
    close: 'Cerrar',
    statusSummaries: {
      OPTIMAL: (r) => `Zona Óptima (ACWR ${r}): progresando con equilibrio entre esfuerzo y recuperación.`,
      WARNING: (r) => `Atención (ACWR ${r}): tu carga de los últimos 7 días supera tu media de 28 días. Controla el ritmo si notas fatiga.`,
      HIGH_RISK: (r) => `Riesgo Alto (ACWR ${r}): subida brusca de carga reciente. Prioriza descanso antes de exigirte más.`,
      UNDERTRAINING: (r) => `Carga Baja (ACWR ${r}): semana más suave que tu base de 28 días — normal en recuperación o tappering.`,
      CALIBRATING: () => 'En calibración: sin suficiente historial de semanas anteriores (base CTL baja), el ACWR todavía no indica sobrecarga real. Sigue registrando sesiones para formar tu media de 28 días.',
      NO_DATA: () => 'Registra más sesiones completadas para calibrar tu base de 28 días.'
    },
    metrics: [
      {
        key: 'atl',
        code: 'ATL (7 días)',
        name: 'Fatiga Aguda',
        desc: 'Carga media (TSS) de los últimos 7 días. Mide el cansancio acumulado esta semana.'
      },
      {
        key: 'ctl',
        code: 'CTL (28 días)',
        name: 'Base / Fitness',
        desc: 'Media del último mes. Representa la carga habitual que tu cuerpo ya tolera.'
      },
      {
        key: 'tsb',
        code: 'TSB (Forma)',
        name: 'Frescura vs Fatiga',
        desc: 'CTL − ATL. Positivo = descansado (ideal para competir); muy negativo (< -15) = fatiga alta.'
      },
      {
        key: 'ewma',
        code: 'EWMA',
        name: 'Peso Reciente',
        desc: 'Media móvil ponderada: el entrenamiento de ayer pesa más que uno de hace 3 semanas.'
      }
    ],
    zonesTitle: 'Zonas ACWR (Carga 7d ÷ Base 28d)',
    zones: [
      { id: 'UNDERTRAINING', range: '< 0.8', label: 'Baja', tone: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-300' },
      { id: 'OPTIMAL', range: '0.8–1.3', label: 'Óptima', tone: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' },
      { id: 'WARNING', range: '1.3–1.5', label: 'Atención', tone: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300' },
      { id: 'HIGH_RISK', range: '> 1.5', label: 'Riesgo', tone: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300' }
    ]
  }
};

/**
 * Discreet info trigger that opens a responsive explanation card/bottom-sheet
 * translating ATL, CTL, TSB, EWMA and ACWR into plain language for athletes.
 */
export default function LoadMetricsInfoButton({
  atl,
  ctl,
  tsb,
  acwrRatio,
  acwrStatus = 'NO_DATA',
  compact = false
}) {
  const { lang } = useI18n();
  const [open, setOpen] = useState(false);

  const c = COPY[lang] || COPY.pt;

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const ratioStr = Number(acwrRatio ?? 0).toFixed(2);
  const summaryFn = c.statusSummaries[acwrStatus] || c.statusSummaries.NO_DATA;

  const summaryBannerCls = acwrStatus === 'OPTIMAL'
    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
    : acwrStatus === 'WARNING'
      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
      : acwrStatus === 'HIGH_RISK'
        ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
        : acwrStatus === 'UNDERTRAINING'
          ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200'
          : acwrStatus === 'CALIBRATING'
            ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200'
            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200';

  const resolveMetricBadge = (key) => {
    if (key === 'atl' && atl != null) return String(atl);
    if (key === 'ctl' && ctl != null) return String(ctl);
    if (key === 'tsb' && tsb != null) return tsb >= 0 ? `+${tsb}` : String(tsb);
    return null;
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={c.buttonTitle}
        aria-label={c.buttonTitle}
        style={{ WebkitTapHighlightColor: 'transparent' }}
        className={`${
          compact ? 'w-5 h-5' : 'w-6 h-6 sm:w-5 sm:h-5'
        } rounded-full inline-flex items-center justify-center text-slate-400 hover:text-[#F97316] hover:bg-orange-50 dark:hover:bg-orange-500/20 active:scale-95 transition shrink-0 cursor-pointer select-none`}
      >
        <Info className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-3.5 sm:h-3.5'} />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[120] bg-slate-900/45 dark:bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={c.title}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white dark:bg-[#111827] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 font-sans max-h-[88dvh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto mb-3 sm:hidden" />

            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-500/20 border border-orange-200/70 dark:border-orange-500/30 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-[#F97316]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold font-['Outfit'] text-[#111827] dark:text-white leading-tight">
                    {c.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                    {c.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={c.close}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`rounded-xl border px-3 py-2.5 text-xs font-medium leading-relaxed mb-3.5 ${summaryBannerCls}`}>
              {summaryFn(ratioStr)}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3.5">
              {c.metrics.map((m) => {
                const liveVal = resolveMetricBadge(m.key);
                return (
                  <div
                    key={m.key}
                    className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-[#1E293B] p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-bold text-[#111827] dark:text-white">{m.code}</span>
                      {liveVal !== null && (
                        <span className="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold tabular-nums text-[#EA580C] dark:text-orange-400">
                          {liveVal}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{m.name}</div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{m.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{c.zonesTitle}</div>
              <div className="grid grid-cols-4 gap-1.5 text-center tabular-nums">
                {c.zones.map((z) => {
                  const isActive = acwrStatus === z.id;
                  return (
                    <div
                      key={z.id}
                      className={`rounded-xl border px-1.5 py-2 transition ${z.tone} ${
                        isActive ? 'ring-2 ring-[#111827]/70 dark:ring-white/60 shadow-xs font-bold' : 'opacity-80'
                      }`}
                    >
                      <div className="text-[11px] font-bold leading-tight">{z.range}</div>
                      <div className="text-[10px] mt-0.5 leading-tight">{z.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
