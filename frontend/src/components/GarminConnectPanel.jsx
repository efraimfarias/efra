import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  HeartPulse,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Zap
} from './GoogleIcon';
import { api } from '../services/api';

const MODALITY_LABELS = {
  Run: 'Corrida',
  TreadmillRun: 'Esteira',
  TrailRun: 'Trail Run',
  Walk: 'Caminhada',
  Hike: 'Trilha / Hike',
  Ride: 'Ciclismo',
  VirtualRide: 'Rolo / Virtual',
  MountainBikeRide: 'MTB',
  GravelRide: 'Gravel',
  EBikeRide: 'E-Bike',
  PoolSwim: 'Natação Piscina',
  OpenWaterSwim: 'Águas Abertas',
  WeightTraining: 'Musculação',
  Cardio: 'Cardio',
  HIIT: 'HIIT',
  Yoga: 'Yoga',
  Pilates: 'Pilates',
  Triathlon: 'Multiesporte'
};

const ACTION_BADGE = {
  IMPORTED: { label: 'NOVO', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  MATCHED: { label: 'PAREADO', cls: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
  UPDATED: { label: 'ATUALIZADO', cls: 'bg-slate-100 text-slate-700 border-slate-200' }
};

function formatDateTimePt(iso) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDateShort(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function GarminConnectPanel({ athleteId, configuredDeviceBrand, onWorkoutsSynced }) {
  const [status, setStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [daysBack, setDaysBack] = useState(0);
  const [limit, setLimit] = useState(30);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  const loadStatus = useCallback(async () => {
    if (!athleteId) return;
    setLoadingStatus(true);
    try {
      const data = await api.getGarminStatus(athleteId);
      setStatus(data);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.response?.data?.message || 'Não foi possível verificar o status da integração Garmin.'
      });
    } finally {
      setLoadingStatus(false);
    }
  }, [athleteId]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleConnect = async (e) => {
    e?.preventDefault();
    const trimmed = apiKeyInput.trim();
    if (!trimmed && !status?.connected) {
      setFeedback({ type: 'error', text: 'Cole sua Personal API Key da Garmin (GCDC_...) antes de conectar.' });
      return;
    }

    setConnecting(true);
    setFeedback(null);
    try {
      const data = await api.connectGarmin(athleteId, trimmed || null);
      setStatus(data);
      if (trimmed) setApiKeyInput('');
      setFeedback({
        type: 'success',
        text: data?.lastSyncMessage || 'Conta Garmin autenticada e conectada com sucesso!'
      });
    } catch (err) {
      const msg = err?.response?.status === 401
        ? 'Sessão expirada após atualização do servidor. Recarregue a página e faça login novamente.'
        : (err?.response?.data?.message || 'Falha ao autenticar com a Garmin Personal API. Confira a chave.');
      setFeedback({ type: 'error', text: msg });
    } finally {
      setConnecting(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setFeedback(null);
    try {
      const data = await api.syncGarminActivities(athleteId, Number(daysBack), Number(limit));
      setStatus(data);
      setFeedback({
        type: 'success',
        text: data?.lastSyncMessage || 'Atividades sincronizadas com sucesso!'
      });
      if ((data?.totalProcessed || 0) > 0) {
        onWorkoutsSynced?.();
      }
    } catch (err) {
      const msg = err?.response?.status === 401
        ? 'Sessão expirada após atualização do servidor. Recarregue a página e faça login novamente.'
        : (err?.response?.data?.message || 'Erro ao sincronizar atividades da Garmin Connect.');
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setFeedback(null);
    try {
      const data = await api.disconnectGarmin(athleteId);
      setStatus(data);
      setApiKeyInput('');
      setFeedback({
        type: 'success',
        text: 'Integração Garmin desconectada e chave removida desta conta.'
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.response?.data?.message || 'Erro ao desconectar a integração Garmin.'
      });
    } finally {
      setDisconnecting(false);
    }
  };

  const isConnected = Boolean(status?.connected);
  const recentActivities = Array.isArray(status?.recentActivities) ? status.recentActivities : [];

  return (
    <div className="space-y-5">
      {/* Main Garmin Connect Card */}
      <div className="kinetic-card p-6 bg-white border border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shadow-sm shrink-0">
              <Zap className="w-5 h-5 text-[#06B6D4]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="font-bold text-base sm:text-lg text-[#111827] font-['Outfit']">
                  Garmin Connect • Personal API
                </h4>
                {loadingStatus ? (
                  <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500">
                    VERIFICANDO...
                  </span>
                ) : isConnected ? (
                  <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> CONECTADO
                  </span>
                ) : (
                  <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    NÃO CONECTADO
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Importa corridas, ciclismo, natação e força direto do Garmin Connect e pareia automaticamente com sua planilha.
              </p>
            </div>
          </div>

          {isConnected && (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting || syncing}
              className="self-start sm:self-auto px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold font-['IBM_Plex_Mono'] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {disconnecting ? 'Removendo...' : 'Desconectar'}
            </button>
          )}
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-semibold flex items-start gap-2.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Connected Summary Metrics */}
        {isConnected && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-['IBM_Plex_Mono']">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Chave Ativa</div>
              <div className="font-bold text-slate-800 mt-1 truncate">{status.maskedKey || 'GCDC_••••••••'}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Última Sincronização</div>
              <div className="font-bold text-slate-800 mt-1">{formatDateTimePt(status.lastSyncAt)}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Treinos Importados</div>
              <div className="font-bold text-[#F97316] mt-1">{status.syncedActivitiesCount ?? 0} atividade(s)</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Dispositivo / FC Repouso</div>
              <div className="font-bold text-slate-800 mt-1 truncate">
                {status.lastDeviceName || configuredDeviceBrand || 'Garmin Connect'}
                {status.lastRestingHr ? ` • ${status.lastRestingHr} bpm` : ''}
              </div>
            </div>
          </div>
        )}

        {/* API Key Form */}
        <form onSubmit={handleConnect} className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs font-bold text-slate-700 font-['IBM_Plex_Mono'] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#F97316]" />
              {isConnected ? 'Atualizar ou Revalidar Personal API Key (Garmin)' : 'Conectar com Garmin Personal API Key'}
            </label>
            <span className="text-[11px] text-slate-500">
              Formato: <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-700">GCDC_...</code>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <input
                type={showKeyInput ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  isConnected
                    ? `Chave salva (${status.maskedKey}) — cole outra apenas para trocar`
                    : 'Cole aqui sua Garmin Personal API Key (GCDC_...)'
                }
                autoComplete="off"
                className="w-full bg-white border border-slate-300 focus:border-[#06B6D4] focus:ring-2 focus:ring-cyan-500/20 rounded-xl pl-3.5 pr-10 py-2.5 text-xs font-['IBM_Plex_Mono'] text-slate-800 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKeyInput((prev) => !prev)}
                title={showKeyInput ? 'Ocultar chave' : 'Mostrar chave'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                {showKeyInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={connecting || (!apiKeyInput.trim() && !isConnected)}
              className="bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold font-['Outfit'] text-xs px-5 py-2.5 rounded-xl transition flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4 text-[#06B6D4]" />
              {connecting
                ? 'Validando na Garmin...'
                : isConnected && !apiKeyInput.trim()
                  ? 'Testar Conexão'
                  : 'Conectar Garmin'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            A chave troca automaticamente por token Bearer temporário no servidor da Garmin (`personal.connectapi.garmin.com`) e fica isolada exclusivamente na sua conta.
          </p>
        </form>

        {/* Sync Controls */}
        {isConnected && (
          <div className="border border-cyan-200 bg-cyan-50/40 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#0F172A] font-['Outfit'] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#06B6D4]" />
                Sincronizar Treinos para Calendário & Recordes
              </div>
              <p className="text-xs text-slate-600">
                Puxa distância, duração, pace/velocidade, FC média/máxima, cadência, potência, elevação e atualiza recordes e badges.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <select
                value={daysBack}
                onChange={(e) => setDaysBack(Number(e.target.value))}
                className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 outline-none"
              >
                <option value={0}>Todo o histórico</option>
                <option value={7}>Últimos 7 dias</option>
                <option value={30}>Últimos 30 dias</option>
                <option value={90}>Últimos 90 dias</option>
                <option value={365}>Último 1 ano</option>
              </select>

              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 outline-none"
              >
                <option value={15}>Até 15 treinos</option>
                <option value={30}>Até 30 treinos</option>
                <option value={60}>Até 60 treinos</option>
                <option value={100}>Até 100 treinos</option>
              </select>

              <button
                type="button"
                onClick={handleSync}
                disabled={syncing || connecting}
                className="bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] text-xs px-5 py-2.5 rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Sincronizando...' : 'Sincronizar Agora'}
              </button>
            </div>
          </div>
        )}

        {/* Recent Synced Activities */}
        {recentActivities.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-['IBM_Plex_Mono']">
                Últimas Atividades Sincronizadas ({recentActivities.length})
              </h5>
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
              {recentActivities.map((item) => {
                const badge = ACTION_BADGE[item.action] || ACTION_BADGE.UPDATED;
                return (
                  <div
                    key={item.activityId || item.workoutId}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50/70 transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded border ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="text-[11px] font-['IBM_Plex_Mono'] text-slate-400">
                          {formatDateShort(item.date)}
                        </span>
                        <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {MODALITY_LABELS[item.modality] || item.modality}
                        </span>
                        <span className="font-bold text-slate-800 truncate">{item.title}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] font-['IBM_Plex_Mono'] text-slate-600 shrink-0">
                      {item.distanceKm > 0 && <span className="font-bold text-slate-800">{item.distanceKm} km</span>}
                      {item.durationMin > 0 && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {item.durationMin}m
                        </span>
                      )}
                      {item.pace && <span className="text-[#06B6D4] font-bold">{item.pace}</span>}
                      {item.avgHr && (
                        <span className="flex items-center gap-1 text-rose-600 font-bold">
                          <HeartPulse className="w-3 h-3" />
                          {item.avgHr} bpm
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Hardware & Telemetry Pipeline Summary */}
      <div className="kinetic-card p-5 bg-white border border-slate-200 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h4 className="font-bold text-sm text-[#111827] font-['Outfit'] flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#06B6D4]" />
            Sensores & Fluxo de Telemetria
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-['IBM_Plex_Mono']">
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex justify-between items-center gap-2">
            <div className="min-w-0">
              <div className="font-bold text-slate-800 truncate">
                {status?.lastDeviceName || configuredDeviceBrand || 'Relógio GPS'}
              </div>
              <div className="text-[10px] text-slate-400">Dispositivo principal</div>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                isConnected ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {isConnected ? 'ATIVO' : 'AGUARDANDO'}
            </span>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex justify-between items-center gap-2">
            <div className="min-w-0">
              <div className="font-bold text-slate-800">Pareamento Planejado</div>
              <div className="text-[10px] text-slate-400">Data + modalidade auto</div>
            </div>
            <span className="bg-cyan-100 text-cyan-800 text-[10px] font-bold px-2 py-0.5 rounded shrink-0 flex items-center gap-1">
              <Check className="w-3 h-3" /> ATIVO
            </span>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex justify-between items-center gap-2">
            <div className="min-w-0">
              <div className="font-bold text-slate-800">Recordes & Badges</div>
              <div className="text-[10px] text-slate-400">Detecção pós-sync</div>
            </div>
            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded shrink-0">
              AUTOMÁTICO
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
