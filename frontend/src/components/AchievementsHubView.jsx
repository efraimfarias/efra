import React, { useState } from 'react';
import { Award, Layers, Sparkles, Trophy } from './GoogleIcon';
import RecordsView from './RecordsView';
import BadgesView from './BadgesView';
import { useI18n } from '../i18n/I18nContext';

export default function AchievementsHubView({
  athleteId = 1,
  refreshTrigger = 0,
  initialSection = 'ALL',
  onRecordsUpdated
}) {
  const { L } = useI18n();
  const [sectionFilter, setSectionFilter] = useState(initialSection); // 'ALL' | 'RECORDS' | 'BADGES'

  return (
    <div className="max-w-[1720px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6">
      {/* Unified Header + Crystal-Clear Distinction Between Records & Badges */}
      <div className="bg-white dark:bg-[#111827] p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#111827] dark:bg-[#1E293B] border-2 border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#111827] dark:text-white">
                  {L('Recordes Pessoais & Badges', 'Personal Records & Badges', 'Récords Personales y Medallas')}
                </h1>
                <span className="bg-[#F97316] text-white text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded uppercase">
                  {L('MARCAS + GAMIFICAÇÃO', 'RECORDS + GAMIFICATION', 'MARCAS + GAMIFICACIÓN')}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-['IBM_Plex_Mono'] mt-0.5">
                {L('Acompanhe separadamente suas melhores marcas numéricas (RPs) e suas medalhas por objetivos (Badges)', 'Track your all-time numerical bests (PRs) and goal-based achievement medals (Badges) side by side', 'Sigue por separado tus mejores marcas (RPs) y tus medallas por objetivos (Badges)')}
              </p>
            </div>
          </div>

          {/* Segmented View Switcher */}
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl font-['IBM_Plex_Mono'] text-xs font-bold self-start lg:self-auto flex-wrap">
            <button
              type="button"
              onClick={() => setSectionFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                sectionFilter === 'ALL'
                  ? 'bg-[#111827] dark:bg-[#F97316] text-[#F97316] dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {L('Tudo (Unificado)', 'All (Unified)', 'Todo (Unificado)')}
            </button>
            <button
              type="button"
              onClick={() => setSectionFilter('RECORDS')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                sectionFilter === 'RECORDS'
                  ? 'bg-[#111827] dark:bg-amber-500 text-amber-300 dark:text-slate-950 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              {L('Só Recordes (RP)', 'Records Only (PR)', 'Solo Récords (RP)')}
            </button>
            <button
              type="button"
              onClick={() => setSectionFilter('BADGES')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                sectionFilter === 'BADGES'
                  ? 'bg-[#F97316] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              {L('Só Badges', 'Badges Only', 'Solo Medallas')}
            </button>
          </div>
        </div>

        {/* Clear Visual Comparison Legend: O que é Recorde vs O que é Badge */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div
            onClick={() => setSectionFilter(sectionFilter === 'RECORDS' ? 'ALL' : 'RECORDS')}
            className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-start gap-3 ${
              sectionFilter === 'RECORDS'
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-500 shadow-2xs'
                : 'bg-amber-50/40 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-800/50 hover:border-amber-300 dark:hover:border-amber-700'
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold font-['Outfit'] text-[#111827] dark:text-white">
                  {L('O que são Recordes Pessoais (RP / PR)?', 'What are Personal Records (PR)?', '¿Qué son los Récords Personales (RP)?')}
                </span>
                <span className="text-[9px] font-['IBM_Plex_Mono'] font-bold bg-amber-200/70 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200 px-1.5 py-0.5 rounded uppercase">
                  {L('MARCAS', 'MARKS', 'MARCAS')}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {L(
                  <>São suas <strong>melhores marcas absolutas</strong> (menor tempo nos 5K/10K, maior distância, maior peso em kg, potência em W ou maior sequência semanal). Quando batidos, geram o selo <strong>NOVO RP</strong> no card.</>,
                  <>Your <strong>all-time numerical bests</strong> (fastest 5K/10K time, longest distance, heaviest lift, peak watts, or longest streak). Breaking one triggers a <strong>NEW PR</strong> stamp on your workout card.</>,
                  <>Son tus <strong>mejores marcas absolutas</strong> (menor tiempo en 5K/10K, mayor distancia, mayor peso, potencia o racha semanal). Al superarlas aparece el sello <strong>NUEVO RP</strong> en tu sesión.</>
                )}
              </p>
            </div>
          </div>

          <div
            onClick={() => setSectionFilter(sectionFilter === 'BADGES' ? 'ALL' : 'BADGES')}
            className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-start gap-3 ${
              sectionFilter === 'BADGES'
                ? 'bg-orange-50 dark:bg-orange-950/50 border-[#F97316] shadow-2xs'
                : 'bg-orange-50/40 dark:bg-orange-950/25 border-orange-200/80 dark:border-orange-500/35 hover:border-[#F97316]/60'
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-orange-100 dark:bg-orange-500/20 border border-orange-300 dark:border-orange-500/40 text-[#EA580C] dark:text-orange-300 flex items-center justify-center shrink-0 mt-0.5">
              <Award className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold font-['Outfit'] text-[#111827] dark:text-white">
                  {L('O que são Badges (Gamificação)?', 'What are Badges (Gamification)?', '¿Qué son las Medallas (Gamificación)?')}
                </span>
                <span className="text-[9px] font-['IBM_Plex_Mono'] font-bold bg-orange-200/70 dark:bg-orange-500/25 text-[#9A3412] dark:text-orange-300 px-1.5 py-0.5 rounded uppercase">
                  {L('MEDALHAS + XP', 'MEDALS + XP', 'MEDALLAS + XP')}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {L(
                  <>São <strong>medalhas por objetivos concluídos</strong> que somam XP e sobem seu nível. As conquistas ainda <strong>não obtidas ficam em cinza</strong> com o objetivo e a barra de progresso até você desbloquear.</>,
                  <>They are <strong>achievement medals</strong> that award XP and rank you up. Locked badges appear <strong>dimmed in gray</strong> with their goal and live progress bar until unlocked.</>,
                  <>Son <strong>medallas por objetivos cumplidos</strong> que suman XP y suben tu nivel. Las que aún no desbloqueas se ven en gris con su barra de progreso.</>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: RECORDES PESSOAIS */}
      {(sectionFilter === 'ALL' || sectionFilter === 'RECORDS') && (
        <div className="space-y-3">
          {sectionFilter === 'ALL' && (
            <div className="flex items-center gap-2 px-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800/70 text-[11px] font-['IBM_Plex_Mono'] font-extrabold uppercase">
                <Trophy className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                {L('Parte 1 • Recordes Pessoais (RP / Marcas)', 'Part 1 • Personal Records (PRs)', 'Parte 1 • Récords Personales (RP)')}
              </span>
              <div className="h-px flex-1 bg-amber-200 dark:bg-amber-800/50" />
            </div>
          )}
          <RecordsView
            athleteId={athleteId}
            refreshTrigger={refreshTrigger}
            embedded={true}
            onRecordsUpdated={onRecordsUpdated}
          />
        </div>
      )}

      {/* SECTION 2: BADGES & CONQUISTAS */}
      {(sectionFilter === 'ALL' || sectionFilter === 'BADGES') && (
        <div className="space-y-3 pt-2">
          {sectionFilter === 'ALL' && (
            <div className="flex items-center gap-2 px-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#9A3412] dark:text-orange-300 border border-orange-300 dark:border-orange-500/40 text-[11px] font-['IBM_Plex_Mono'] font-extrabold uppercase">
                <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                {L('Parte 2 • Badges & Gamificação (Objetivos + XP)', 'Part 2 • Badges & Gamification (Goals + XP)', 'Parte 2 • Medallas y Gamificación (Logros + XP)')}
              </span>
              <div className="h-px flex-1 bg-orange-200 dark:bg-orange-500/30" />
            </div>
          )}
          <BadgesView
            athleteId={athleteId}
            refreshTrigger={refreshTrigger}
            embedded={true}
          />
        </div>
      )}
    </div>
  );
}
