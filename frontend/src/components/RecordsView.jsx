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

const CATEGORY_TABS = [
  { id: 'ALL', label: 'Todos', icon: 'emoji_events' },
  { id: 'RUN_WALK', label: 'Corrida', icon: 'directions_run' },
  { id: 'CYCLING', label: 'Ciclismo', icon: 'directions_bike' },
  { id: 'SWIMMING', label: 'Natação', icon: 'pool' },
  { id: 'GYM_STRENGTH', label: 'Musculação', icon: 'fitness_center' },
  { id: 'CONSISTENCY', label: 'Consistência', icon: 'local_fire_department' }
];

const SUBCATEGORY_LABELS = {
  CLASSIC_DISTANCE: 'Distâncias Clássicas de Prova',
  SHORT_INTERVAL: 'Tiros Curtos (Velocidade Pura)',
  ENDURANCE: 'Volume & Resistência',
  PACE: 'Melhor Pace Médio',
  SPEED: 'Velocidade Média',
  POWER: 'Potência (Rolo / Medidor)',
  SWIM_TIME: 'Tempos por Distância',
  STRENGTH_1RM: 'Carga Máxima (1RM / Série)',
  VOLUME: 'Volume & Tonelagem',
  BODYWEIGHT_REPS: 'Repetições Máximas (Peso Corporal)',
  STREAK: 'Sequências & Consistência'
};

const GROUP_ACCENTS = {
  RUN_WALK: { badge: 'bg-rose-50 text-rose-700 border-rose-200', top: 'border-t-rose-500', icon: 'directions_run' },
  CYCLING: { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', top: 'border-t-emerald-500', icon: 'directions_bike' },
  SWIMMING: { badge: 'bg-cyan-50 text-cyan-700 border-cyan-200', top: 'border-t-cyan-500', icon: 'pool' },
  GYM_STRENGTH: { badge: 'bg-amber-50 text-amber-800 border-amber-200', top: 'border-t-amber-500', icon: 'fitness_center' },
  CONSISTENCY: { badge: 'bg-orange-50 text-[#EA580C] border-orange-200', top: 'border-t-[#F97316]', icon: 'local_fire_department' }
};

const formatDateBr = (iso) => {
  if (!iso || !iso.includes('-')) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

export default function RecordsView({ athleteId = 1, refreshTrigger = 0, embedded = false, onRecordsUpdated }) {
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
      if (!res.ok) throw new Error('Falha ao carregar recordes');
      const data = await res.json();
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Erro ao buscar recordes.');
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
      if (!res.ok) throw new Error('Erro ao recalcular histórico');
      const data = await res.json();
      setRecords(Array.isArray(data) ? data : []);
      setToast('Histórico completo analisado e recordes atualizados!');
      onRecordsUpdated?.();
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      setError(err.message || 'Não foi possível recalcular.');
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
      if (!res.ok) throw new Error(data.message || 'Erro ao salvar recorde');
      setRecords(prev => prev.map(r => (r.recordKey === data.recordKey ? data : r)));
      setEditingRecord(null);
      setToast(`Novo RP salvo para "${data.title}": ${data.displayValue}`);
      onRecordsUpdated?.();
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      setError(err.message || 'Erro ao salvar marca manual.');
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
        setToast(`Marca de "${rec.title}" redefinida.`);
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
          label: SUBCATEGORY_LABELS[r.subCategory] || r.subCategory,
          items: []
        });
      }
      groups.get(gKey).items.push(r);
    }
    return Array.from(groups.values());
  }, [records, activeTab, onlyAchieved]);

  if (loading) {
    return (
      <div className="p-10 text-center text-slate-500 font-['IBM_Plex_Mono'] text-sm">
        ⟳ Carregando galeria de Recordes Pessoais (RP)...
      </div>
    );
  }

  return (
    <div className={embedded ? 'space-y-4' : 'max-w-[1720px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5'}>
      {/* 1. Header Banner */}
      <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
        embedded ? 'bg-amber-50/40 border-amber-200/80' : 'bg-white border-slate-200 sm:p-6'
      }`}>
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#111827] border-2 border-[#F97316] flex items-center justify-center text-[#F97316] shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-2xl font-bold font-['Outfit'] text-[#111827]">
                Recordes Pessoais (RP / PR)
              </h2>
              <span className="bg-[#F97316] text-white text-[10px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded uppercase">
                {summary.achieved} / {summary.total} MARCAS ATIVAS
              </span>
            </div>
            <p className="text-xs text-slate-600 font-['IBM_Plex_Mono'] mt-0.5">
              Melhores marcas numéricas (tempo, distância, pace, Watts, kg e volume)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRecalculate}
            disabled={recalculating}
            className="flex-1 sm:flex-none justify-center bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold font-['Outfit'] px-4 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-[#F97316] ${recalculating ? 'animate-spin' : ''}`} />
            {recalculating ? 'Analisando histórico...' : 'Recalcular do Histórico'}
          </button>

          {records.length > 0 && (
            <button
              type="button"
              onClick={() => openManualModal(records[0])}
              className="flex-1 sm:flex-none justify-center bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-extrabold font-['Outfit'] px-4 py-2.5 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Registrar RP Manual
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banners */}
      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
          {error}
        </div>
      )}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center px-4"
        >
          <div className="pointer-events-auto animate-fade-in max-w-md w-auto px-5 py-3.5 bg-emerald-50/95 border-2 border-emerald-400 text-emerald-950 rounded-2xl text-xs sm:text-sm font-['IBM_Plex_Mono'] font-bold flex items-center gap-3 shadow-2xl shadow-emerald-900/20 backdrop-blur-md">
            <Check className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="leading-snug">{toast}</span>
            <button
              type="button"
              onClick={() => setToast('')}
              aria-label="Fechar notificação"
              className="ml-1 p-1 rounded-lg text-current opacity-65 hover:opacity-100 hover:bg-black/5 transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. KPI Highlights */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 font-['IBM_Plex_Mono']">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[10px] font-bold text-slate-400 uppercase">MARCAS REGISTRADAS</div>
          <div className="text-2xl font-black font-['Outfit'] text-[#111827] mt-1">
            {summary.achieved} <span className="text-xs font-normal text-slate-400">/ {summary.total}</span>
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[10px] font-bold text-slate-400 uppercase">DETECTADOS AUTOMATICAMENTE</div>
          <div className="text-2xl font-black font-['Outfit'] text-[#F97316] mt-1">{summary.autoCount}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[10px] font-bold text-slate-400 uppercase">CONSISTÊNCIA ATIVA</div>
          <div className="text-2xl font-black font-['Outfit'] text-emerald-600 mt-1">{summary.consistencyAchieved} / 5</div>
        </div>
        <div className="bg-[#111827] text-white p-4 rounded-xl border border-slate-800">
          <div className="text-[10px] font-bold text-[#F97316] uppercase">SELO AUTOMÁTICO</div>
          <div className="text-xs font-bold mt-1 leading-snug text-slate-200">
            Ao bater um RP, o card semanal recebe o selo 🏆 NOVO RP
          </div>
        </div>
      </div>

      {/* 3. Filter Bar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORY_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-['IBM_Plex_Mono'] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#111827] text-[#F97316] shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <GoogleIcon name={tab.icon} className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 text-xs font-['IBM_Plex_Mono'] font-semibold text-slate-600 cursor-pointer select-none px-1">
          <input
            type="checkbox"
            checked={onlyAchieved}
            onChange={(e) => setOnlyAchieved(e.target.checked)}
            className="w-4 h-4 accent-[#F97316] rounded cursor-pointer"
          />
          Mostrar só marcas já alcançadas
        </label>
      </div>

      {/* 4. Grouped Records Grid */}
      {groupedBySubcategory.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-400 font-['IBM_Plex_Mono'] text-xs">
          Nenhum recorde encontrado com o filtro atual.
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
                  <div className="h-px flex-1 bg-slate-200" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {grp.items.map((rec) => {
                    const hasMark = rec.numericValue != null && rec.displayValue;
                    return (
                      <div
                        key={rec.recordKey}
                        className={`bg-white rounded-xl border border-slate-200 border-t-4 ${accent.top} p-4 flex flex-col justify-between gap-3 shadow-2xs hover:shadow-md transition`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold font-['Outfit'] text-[#111827]">
                              {rec.title}
                            </h3>
                            <span className="text-[10px] font-['IBM_Plex_Mono'] text-slate-400">
                              {rec.achievedDate ? `Batido em ${formatDateBr(rec.achievedDate)}` : 'Aguardando primeira marca'}
                            </span>
                          </div>

                          {hasMark ? (
                            <span className="text-[9px] font-['IBM_Plex_Mono'] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                              {rec.sourceType === 'MANUAL' ? 'MANUAL' : rec.sourceType === 'AUTO_CONSISTENCY' ? 'STREAK / VOL' : 'AUTO RP'}
                            </span>
                          ) : (
                            <span className="text-[9px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-400 shrink-0">
                              PENDENTE
                            </span>
                          )}
                        </div>

                        <div className="flex items-baseline justify-between gap-2">
                          {hasMark ? (
                            <div className="text-2xl font-black font-['IBM_Plex_Mono'] text-[#111827] tracking-tight">
                              {rec.displayValue}
                            </div>
                          ) : (
                            <div className="text-lg font-bold font-['IBM_Plex_Mono'] text-slate-300">
                              -- {rec.unitLabel}
                            </div>
                          )}

                          {rec.previousDisplayValue && (
                            <span className="text-[10px] font-['IBM_Plex_Mono'] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold">
                              era {rec.previousDisplayValue}
                            </span>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openManualModal(rec)}
                            className="text-[11px] font-['IBM_Plex_Mono'] font-bold text-[#EA580C] hover:underline cursor-pointer"
                          >
                            {hasMark ? 'Atualizar marca' : '+ Definir marca'}
                          </button>

                          {hasMark && (
                            <button
                              type="button"
                              onClick={() => handleClearRecord(rec)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer"
                              title="Limpar marca"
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
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in">
          <div className="bg-white border border-slate-200 w-full max-w-md rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden efra-bottom-sheet pb-[env(safe-area-inset-bottom)] md:pb-0">
            <div className="md:hidden bg-[#111827] pt-2.5 pb-1 flex justify-center">
              <span className="w-10 h-1 rounded-full bg-slate-600" />
            </div>
            <div className="bg-[#111827] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-5 h-5 text-[#F97316]" />
                <h3 className="font-bold font-['Outfit'] text-base">Registrar Recorde Pessoal</h3>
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
                <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase mb-1">
                  Categoria do Recorde
                </label>
                <select
                  value={editingRecord.recordKey}
                  onChange={(e) => {
                    const found = records.find(r => r.recordKey === e.target.value);
                    if (found) setEditingRecord(found);
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold font-['IBM_Plex_Mono'] text-[#111827]"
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
                  <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase mb-1">
                    Marca ({editingRecord.unitLabel}) *
                  </label>
                  <input
                    type="text"
                    value={manualValue}
                    onChange={(e) => setManualValue(e.target.value)}
                    placeholder={
                      editingRecord.metricType === 'TIME_ASC'
                        ? 'Ex: 19:45 ou 1:32:10'
                        : editingRecord.metricType === 'PACE_ASC'
                          ? 'Ex: 03:58'
                          : 'Ex: 120'
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold font-['IBM_Plex_Mono'] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase mb-1">
                    Data da Marca
                  </label>
                  <input
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold font-['IBM_Plex_Mono'] text-[#111827]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase mb-1">
                  Observação (Prova / Contexto)
                </label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Ex: Prova 5k Cascavel, Rolo Z4..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-extrabold font-['Outfit'] px-5 py-2.5 rounded-xl shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {savingManual ? 'Salvando...' : 'Salvar Recorde (RP)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
