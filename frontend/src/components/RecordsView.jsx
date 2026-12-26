import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  Award,
  Check,
  Clock,
  Dumbbell,
  Flame,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
  Waves,
  Bike,
  X
} from './GoogleIcon';
import GoogleIcon from './GoogleIcon';
import { useI18n } from '../i18n/I18nContext';

const getCategoryTabs = (L) => [
  { id: 'ALL', label: L('Todos', 'All', 'Todos'), icon: 'emoji_events' },
  { id: 'RUN_WALK', label: L('Corrida', 'Running', 'Carrera'), icon: 'directions_run' },
  { id: 'CYCLING', label: L('Ciclismo', 'Cycling', 'Ciclismo'), icon: 'directions_bike' },
  { id: 'SWIMMING', label: L('Natação', 'Swimming', 'Natación'), icon: 'pool' },
  { id: 'GYM_STRENGTH', label: L('Musculação', 'Strength', 'Fuerza'), icon: 'fitness_center' },
  { id: 'CONSISTENCY', label: L('Consistência', 'Consistency', 'Consistencia'), icon: 'local_fire_department' }
];

const getSubcategoryLabels = (L) => ({
  CLASSIC_DISTANCE: L('Distâncias Clássicas de Prova', 'Classic Race Distances', 'Distancias Clásicas de Carrera'),
  SHORT_INTERVAL: L('Tiros Curtos (Velocidade Pura)', 'Short Intervals (Pure Speed)', 'Series Cortas (Velocidad Pura)'),
  ENDURANCE: L('Volume & Resistência', 'Volume & Endurance', 'Volumen y Resistencia'),
  PACE: L('Melhor Pace Médio', 'Best Average Pace', 'Mejor Ritmo Medio'),
  SPEED: L('Velocidade Média', 'Average Speed', 'Velocidad Media'),
  POWER: L('Potência (Rolo / Medidor)', 'Power (Trainer / Meter)', 'Potencia (Rodillo / Potenciómetro)'),
  SWIM_TIME: L('Tempos por Distância', 'Times by Distance', 'Tiempos por Distancia'),
  STRENGTH_1RM: L('Carga Máxima (1RM / Série)', 'Max Load (1RM / Set)', 'Carga Máxima (1RM / Serie)'),
  VOLUME: L('Volume & Tonelagem', 'Volume & Tonnage', 'Volumen y Tonelaje'),
  BODYWEIGHT_REPS: L('Repetições Máximas (Peso Corporal)', 'Max Reps (Bodyweight)', 'Repeticiones Máximas (Peso Corporal)'),
  STREAK: L('Sequências & Consistência', 'Streaks & Consistency', 'Rachas y Consistencia')
});

const GROUP_ACCENTS = {
  RUN_WALK: { badge: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60', top: 'border-t-rose-500', icon: 'directions_run' },
  CYCLING: { badge: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60', top: 'border-t-emerald-500', icon: 'directions_bike' },
  SWIMMING: { badge: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/60', top: 'border-t-cyan-500', icon: 'pool' },
  GYM_STRENGTH: { badge: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60', top: 'border-t-amber-500', icon: 'fitness_center' },
  CONSISTENCY: { badge: 'bg-orange-50 dark:bg-orange-500/15 text-[#EA580C] dark:text-orange-300 border-orange-200 dark:border-orange-500/40', top: 'border-t-[#F97316]', icon: 'local_fire_department' }
};

const formatDateBr = (iso) => {
  if (!iso || !iso.includes('-')) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

export default function RecordsView({ athleteId = 1, refreshTrigger = 0, embedded = false, onRecordsUpdated }) {
  const { L } = useI18n();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [activeTab, setActiveTab] = useState('ALL');
  const [onlyAchieved, setOnlyAchieved] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Modal de edição/lançamento manual
  const [editingRecord, setEditingRecord] = useState(null);
  const [manualValue, setManualValue] = useState('');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [manualNotes, setManualNotes] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const loadRecords = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/records?athleteId=${athleteId}`, { credentials: 'include' });
      if (!res.ok) throw new Error(L('Falha ao carregar recordes', 'Failed to load records', 'Error al cargar récords'));
      const data = await res.json();
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || L('Erro ao buscar recordes.', 'Error fetching records.', 'Error al buscar récords.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, [athleteId, refreshTrigger]);

  const handleRecalculate = async () => {
    setRecalculating(true);
    setError('');
    setToast('');
    try {
      const res = await fetch(`/api/records/recalculate?athleteId=${athleteId}`, {
        method: 'POST',
        credentials: 'include'
      });
      if (!res.ok) throw new Error(L('Erro ao recalcular histórico', 'Error recalculating history', 'Error al recalcular historial'));
      const data = await res.json();
      setRecords(Array.isArray(data) ? data : []);
      setToast(L('Histórico completo analisado e recordes atualizados!', 'Full history scanned and records updated!', '¡Historial completo analizado y récords actualizados!'));
      onRecordsUpdated?.();
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      setError(err.message || L('Não foi possível recalcular.', 'Could not recalculate.', 'No se pudo recalcular.'));
    } finally {
      setRecalculating(false);
    }
  };

  const openManualModal = (rec) => {
    setEditingRecord(rec);
    setManualValue(rec.displayValue ? rec.displayValue.replace(/\s+(km|kg|W|m|min|reps|dias|sem|km\/h|\/km|\/100m)$/i, '').trim() : '');
    setManualDate(rec.achievedDate || new Date().toISOString().split('T')[0]);
    setManualNotes(rec.notes || '');
    setError('');
  };

  const handleSaveManual = async (e) => {
    e.preventDefault();
    if (!editingRecord || !manualValue.trim()) return;
    setSavingManual(true);
    setError('');
    try {
      const res = await fetch(`/api/records?athleteId=${athleteId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          recordKey: editingRecord.recordKey,
          valueInput: manualValue.trim(),
          achievedDate: manualDate,
          notes: manualNotes.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || L('Erro ao salvar recorde', 'Error saving record', 'Error al guardar récord'));
      setRecords(prev => prev.map(r => (r.recordKey === data.recordKey ? data : r)));
      setEditingRecord(null);
      setToast(L(`Novo RP salvo para "${data.title}": ${data.displayValue}`, `New PR saved for "${data.title}": ${data.displayValue}`, `Nuevo RP guardado para "${data.title}": ${data.displayValue}`));
      onRecordsUpdated?.();
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      setError(err.message || L('Erro ao salvar marca manual.', 'Error saving manual mark.', 'Error al guardar marca manual.'));
    } finally {
      setSavingManual(false);
    }
  };

  const handleClearRecord = async (rec) => {
    if (!rec.id) return;
    try {
      const res = await fetch(`/api/records/${rec.id}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        await loadRecords();
        setToast(L(`Marca de "${rec.title}" redefinida.`, `Mark for "${rec.title}" reset.`, `Marca de "${rec.title}" restablecida.`));
        setTimeout(() => setToast(''), 3000);
      }
    } catch {
      // ignore
    }
  };

  const summary = useMemo(() => {
    const achieved = records.filter(r => r.numericValue != null).length;
    const autoCount = records.filter(r => r.numericValue != null && r.sourceType !== 'MANUAL').length;
    const consistencyAchieved = records.filter(r => r.modalityGroup === 'CONSISTENCY' && r.numericValue != null).length;
    return {
      total: records.length,
      achieved,
      autoCount,
      consistencyAchieved
    };
  }, [records]);

  const subcategoryLabels = useMemo(() => getSubcategoryLabels(L), [L]);
  const categoryTabs = useMemo(() => getCategoryTabs(L), [L]);

  const groupedBySubcategory = useMemo(() => {
    const list = records.filter((r) => {
      if (activeTab !== 'ALL' && r.modalityGroup !== activeTab) return false;
      if (onlyAchieved && r.numericValue == null) return false;
      return true;
    });

    const groups = new Map();
    for (const r of list) {
      const gKey = `${r.modalityGroup}__${r.subCategory}`;
      if (!groups.has(gKey)) {
        groups.set(gKey, {
          key: gKey,
          modalityGroup: r.modalityGroup,
          subCategory: r.subCategory,
          label: subcategoryLabels[r.subCategory] || r.subCategory,
          items: []
        });
      }
      groups.get(gKey).items.push(r);
    }
    return Array.from(groups.values());
  }, [records, activeTab, onlyAchieved, subcategoryLabels]);

  if (loading) {
    return (
      <div className="p-10 text-center text-slate-500 font-['IBM_Plex_Mono'] text-sm">
        ⟳ {L('Carregando galeria de Recordes Pessoais (RP)...', 'Loading Personal Records (PR) gallery...', 'Cargando galería de Récords Personales (RP)...')}
      </div>
    );
  }

  return (
    <div className={embedded ? 'space-y-4' : 'max-w-[1720px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5'}>
      {/* 1. Header Banner */}
      <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
        embedded ? 'bg-amber-50/40 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-800/50' : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 sm:p-6'
      }`}>
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#111827] dark:bg-[#1E293B] border-2 border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-2xl font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {L('Recordes Pessoais (RP / PR)', 'Personal Records (PR)', 'Récords Personales (RP)')}
              </h2>
              <span className="bg-[#F97316] text-white text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded uppercase">
                {summary.achieved} / {summary.total} {L('MARCAS ATIVAS', 'ACTIVE RECORDS', 'MARCAS ACTIVAS')}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-['IBM_Plex_Mono'] mt-0.5">
              {L('Melhores marcas numéricas (tempo, distância, pace, Watts, kg e volume)', 'Best numerical marks (time, distance, pace, Watts, kg, and volume)', 'Mejores marcas numéricas (tiempo, distancia, ritmo, vatios, kg y volumen)')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRecalculate}
            disabled={recalculating}
            className="flex-1 sm:flex-none justify-center bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold font-['Outfit'] px-4 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-[#F97316] ${recalculating ? 'animate-spin' : ''}`} />
            {recalculating ? L('Analisando histórico...', 'Scanning history...', 'Analizando historial...') : L('Recalcular do Histórico', 'Recalculate History', 'Recalcular Historial')}
          </button>

          {records.length > 0 && (
            <button
              type="button"
              onClick={() => openManualModal(records[0])}
              className="flex-1 sm:flex-none justify-center bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-extrabold font-['Outfit'] px-4 py-2.5 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {L('Registrar RP Manual', 'Log Manual PR', 'Registrar RP Manual')}
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banners */}
      {error && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 rounded-xl text-xs font-semibold">
          {error}
        </div>
      )}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center px-4"
        >
          <div className="pointer-events-auto animate-fade-in max-w-md w-auto px-5 py-3.5 bg-emerald-50/95 dark:bg-emerald-950/95 border-2 border-emerald-400 dark:border-emerald-600 text-emerald-950 dark:text-emerald-100 rounded-2xl text-xs sm:text-sm font-['IBM_Plex_Mono'] font-bold flex items-center gap-3 shadow-2xl shadow-emerald-900/20 backdrop-blur-md">
            <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="leading-snug">{toast}</span>
            <button
              type="button"
              onClick={() => setToast('')}
              aria-label={L('Fechar notificação', 'Close notification', 'Cerrar notificación')}
              className="ml-1 p-1 rounded-lg text-current opacity-65 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. KPI Highlights */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 font-['IBM_Plex_Mono']">
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{L('MARCAS REGISTRADAS', 'LOGGED RECORDS', 'MARCAS REGISTRADAS')}</div>
          <div className="text-2xl font-black font-['Outfit'] text-[#111827] dark:text-white mt-1">
            {summary.achieved} <span className="text-xs font-normal text-slate-400 dark:text-slate-500">/ {summary.total}</span>
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{L('DETECTADOS AUTOMATICAMENTE', 'AUTO-DETECTED', 'DETECTADOS AUTOMÁTICAMENTE')}</div>
          <div className="text-2xl font-black font-['Outfit'] text-[#F97316] mt-1">{summary.autoCount}</div>
        </div>
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{L('CONSISTÊNCIA ATIVA', 'ACTIVE CONSISTENCY', 'CONSISTENCIA ACTIVA')}</div>
          <div className="text-2xl font-black font-['Outfit'] text-emerald-600 dark:text-emerald-400 mt-1">{summary.consistencyAchieved} / 5</div>
        </div>
        <div className="bg-[#111827] dark:bg-[#1E293B] text-white p-4 rounded-xl border border-slate-800 dark:border-slate-700">
          <div className="text-[10px] font-bold text-[#F97316] uppercase">{L('SELO AUTOMÁTICO', 'AUTO BADGE STAMP', 'SELLO AUTOMÁTICO')}</div>
          <div className="text-xs font-bold mt-1 leading-snug text-slate-200">
            {L('Ao bater um RP, o card semanal recebe o selo 🏆 NOVO RP', 'When you set a PR, the weekly card gets the 🏆 NEW PR stamp', 'Al lograr un RP, la tarjeta semanal muestra 🏆 NUEVO RP')}
          </div>
        </div>
      </div>

      {/* 3. Filter Bar */}
      <div className="bg-white dark:bg-[#111827] p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {categoryTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-['IBM_Plex_Mono'] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#111827] dark:bg-[#F97316] text-[#F97316] dark:text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <GoogleIcon name={tab.icon} className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 text-xs font-['IBM_Plex_Mono'] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none px-1">
          <input
            type="checkbox"
            checked={onlyAchieved}
            onChange={(e) => setOnlyAchieved(e.target.checked)}
            className="w-4 h-4 accent-[#F97316] rounded cursor-pointer"
          />
          {L('Mostrar só marcas já alcançadas', 'Show achieved marks only', 'Mostrar solo marcas logradas')}
        </label>
      </div>

      {/* 4. Grouped Records Grid */}
      {groupedBySubcategory.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] p-10 rounded-2xl border border-slate-200 dark:border-slate-800 text-center text-slate-400 dark:text-slate-500 font-['IBM_Plex_Mono'] text-xs">
          {L('Nenhum recorde encontrado com o filtro atual.', 'No records match the current filter.', 'No hay récords para el filtro actual.')}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedBySubcategory.map((grp) => {
            const accent = GROUP_ACCENTS[grp.modalityGroup] || GROUP_ACCENTS.RUN_WALK;
            return (
              <div key={grp.key} className="space-y-2.5">
                <div className="flex items-center gap-2 px-1">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-['IBM_Plex_Mono'] font-bold border inline-flex items-center gap-1 ${accent.badge}`}>
                    <GoogleIcon name={accent.icon} className="w-3.5 h-3.5" />
                    {grp.label}
                  </span>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {grp.items.map((rec) => {
                    const hasMark = rec.numericValue != null && rec.displayValue;
                    return (
                      <div
                        key={rec.recordKey}
                        className={`bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 border-t-4 ${accent.top} p-4 flex flex-col justify-between gap-3 shadow-2xs hover:shadow-md transition`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold font-['Outfit'] text-[#111827] dark:text-white">
                              {rec.title}
                            </h3>
                            <span className="text-[10px] font-['IBM_Plex_Mono'] text-slate-400 dark:text-slate-500">
                              {rec.achievedDate ? `${L('Batido em', 'Set on', 'Logrado el')} ${formatDateBr(rec.achievedDate)}` : L('Aguardando primeira marca', 'Awaiting first mark', 'Esperando primera marca')}
                            </span>
                          </div>

                          {hasMark ? (
                            <span className="text-[9px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 shrink-0">
                              {rec.sourceType === 'MANUAL' ? 'MANUAL' : rec.sourceType === 'AUTO_CONSISTENCY' ? 'STREAK / VOL' : L('AUTO RP', 'AUTO PR', 'AUTO RP')}
                            </span>
                          ) : (
                            <span className="text-[9px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 shrink-0">
                              {L('PENDENTE', 'PENDING', 'PENDIENTE')}
                            </span>
                          )}
                        </div>

                        <div className="flex items-baseline justify-between gap-2">
                          {hasMark ? (
                            <div className="text-2xl font-black font-['IBM_Plex_Mono'] text-[#111827] dark:text-white tracking-tight">
                              {rec.displayValue}
                            </div>
                          ) : (
                            <div className="text-lg font-bold font-['IBM_Plex_Mono'] text-slate-300 dark:text-slate-600">
                              -- {rec.unitLabel}
                            </div>
                          )}

                          {rec.previousDisplayValue && (
                            <span className="text-[10px] font-['IBM_Plex_Mono'] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded font-bold">
                              {L('era', 'was', 'era')} {rec.previousDisplayValue}
                            </span>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openManualModal(rec)}
                            className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                          >
                            {hasMark ? L('Atualizar marca', 'Update mark', 'Actualizar marca') : L('+ Definir marca', '+ Set mark', '+ Definir marca')}
                          </button>

                          {hasMark && (
                            <button
                              type="button"
                              onClick={() => handleClearRecord(rec)}
                              className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded transition cursor-pointer"
                              title={L('Limpar marca', 'Clear mark', 'Limpiar marca')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manual Record Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 dark:bg-black/80 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 w-full max-w-md rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden efra-bottom-sheet pb-[env(safe-area-inset-bottom)] md:pb-0">
            <div className="md:hidden bg-[#111827] dark:bg-[#1E293B] pt-2.5 pb-1 flex justify-center">
              <span className="w-10 h-1 rounded-full bg-slate-600" />
            </div>
            <div className="bg-[#111827] dark:bg-[#1E293B] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-5 h-5 text-[#F97316]" />
                <h3 className="font-bold font-['Outfit'] text-base">{L('Registrar Recorde Pessoal', 'Log Personal Record', 'Registrar Récord Personal')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManual} className="p-5 space-y-4">
              <div>
                <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                  {L('Categoria do Recorde', 'Record Category', 'Categoría del Récord')}
                </label>
                <select
                  value={editingRecord.recordKey}
                  onChange={(e) => {
                    const found = records.find(r => r.recordKey === e.target.value);
                    if (found) setEditingRecord(found);
                  }}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold font-['IBM_Plex_Mono'] text-[#111827] dark:text-white"
                >
                  {records.map((r) => (
                    <option key={r.recordKey} value={r.recordKey}>
                      {r.title} ({r.unitLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                    {L('Marca', 'Mark', 'Marca')} ({editingRecord.unitLabel}) *
                  </label>
                  <input
                    type="text"
                    value={manualValue}
                    onChange={(e) => setManualValue(e.target.value)}
                    placeholder={
                      editingRecord.metricType === 'TIME_ASC'
                        ? L('Ex: 19:45 ou 1:32:10', 'e.g. 19:45 or 1:32:10', 'Ej: 19:45 o 1:32:10')
                        : editingRecord.metricType === 'PACE_ASC'
                          ? L('Ex: 03:58', 'e.g. 03:58', 'Ej: 03:58')
                          : L('Ex: 120', 'e.g. 120', 'Ej: 120')
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold font-['IBM_Plex_Mono'] text-[#111827] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                    {L('Data da Marca', 'Date Achieved', 'Fecha del Récord')}
                  </label>
                  <input
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold font-['IBM_Plex_Mono'] text-[#111827] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                  {L('Observação (Prova / Contexto)', 'Notes (Race / Context)', 'Nota (Carrera / Contexto)')}
                </label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder={L('Ex: Prova 5k Cascavel, Rolo Z4...', 'e.g. Local 5K Race, Trainer Z4...', 'Ej: Carrera 5k, Rodillo Z4...')}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-xs font-bold text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {L('Cancelar', 'Cancel', 'Cancelar')}
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-extrabold font-['Outfit'] px-5 py-2.5 rounded-xl shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {savingManual ? L('Salvando...', 'Saving...', 'Guardando...') : L('Salvar Recorde (RP)', 'Save Record (PR)', 'Guardar Récord (RP)')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
