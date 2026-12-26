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
import { useI18n } from '../i18n/I18nContext';

const MODALITY_LABELS = {
  Run: { pt: 'Corrida', en: 'Run', es: 'Carrera' },
  TreadmillRun: { pt: 'Esteira', en: 'Treadmill', es: 'Cinta' },
  TrailRun: { pt: 'Trail Run', en: 'Trail Run', es: 'Trail Run' },
  Walk: { pt: 'Caminhada', en: 'Walk', es: 'Caminata' },
  Hike: { pt: 'Trilha / Hike', en: 'Hike', es: 'Senderismo' },
  Ride: { pt: 'Ciclismo', en: 'Cycling', es: 'Ciclismo' },
  VirtualRide: { pt: 'Rolo / Virtual', en: 'Indoor / Virtual', es: 'Rodillo / Virtual' },
  MountainBikeRide: { pt: 'MTB', en: 'MTB', es: 'MTB' },
  GravelRide: { pt: 'Gravel', en: 'Gravel', es: 'Gravel' },
  EBikeRide: { pt: 'E-Bike', en: 'E-Bike', es: 'E-Bike' },
  PoolSwim: { pt: 'Natação Piscina', en: 'Pool Swim', es: 'Natación Piscina' },
  OpenWaterSwim: { pt: 'Águas Abertas', en: 'Open Water', es: 'Aguas Abiertas' },
  WeightTraining: { pt: 'Musculação', en: 'Strength', es: 'Fuerza' },
  Cardio: { pt: 'Cardio', en: 'Cardio', es: 'Cardio' },
  HIIT: { pt: 'HIIT', en: 'HIIT', es: 'HIIT' },
  Yoga: { pt: 'Yoga', en: 'Yoga', es: 'Yoga' },
  Pilates: { pt: 'Pilates', en: 'Pilates', es: 'Pilates' },
  Triathlon: { pt: 'Multiesporte', en: 'Multisport', es: 'Multideporte' }
};

const ACTION_BADGE = {
  IMPORTED: { label: { pt: 'NOVO', en: 'NEW', es: 'NUEVO' }, cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60' },
  MATCHED: { label: { pt: 'PAREADO', en: 'MATCHED', es: 'EMPAREJADO' }, cls: 'bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/60' },
  UPDATED: { label: { pt: 'ATUALIZADO', en: 'UPDATED', es: 'ACTUALIZADO' }, cls: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' }
};

function formatDateTimeByLang(iso, lang) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR';
  return dt.toLocaleString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDateShort(isoDate, lang) {
  if (!isoDate || typeof isoDate !== 'string') return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return lang === 'en' ? `${parts[1]}/${parts[2]}/${parts[0]}` : `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function GarminConnectPanel({ athleteId, configuredDeviceBrand, onWorkoutsSynced }) {
  const { L, lang } = useI18n();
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
        text: err?.response?.data?.message || L(
          'Não foi possível verificar o status da integração Garmin.',
          'Could not check Garmin integration status.',
          'No se pudo verificar el estado de la integración Garmin.'
        )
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
      setFeedback({
        type: 'error',
        text: L(
          'Cole sua Personal API Key da Garmin (GCDC_...) antes de conectar.',
          'Paste your Garmin Personal API Key (GCDC_...) before connecting.',
          'Pega tu Garmin Personal API Key (GCDC_...) antes de conectar.'
        )
      });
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
        text: data?.lastSyncMessage || L(
          'Conta Garmin autenticada e conectada com sucesso!',
          'Garmin account authenticated and connected!',
          '¡Cuenta Garmin autenticada y conectada con éxito!'
        )
      });
    } catch (err) {
      const msg = err?.response?.status === 401
        ? L(
            'Sessão expirada após atualização do servidor. Recarregue a página e faça login novamente.',
            'Session expired after server update. Reload and sign in again.',
            'Sesión expirada tras actualización del servidor. Recarga e inicia sesión de nuevo.'
          )
        : (err?.response?.data?.message || L(
            'Falha ao autenticar com a Garmin Personal API. Confira a chave.',
            'Failed to authenticate with Garmin Personal API. Check your key.',
            'Error al autenticar con Garmin Personal API. Verifica tu clave.'
          ));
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
        text: data?.lastSyncMessage || L(
          'Atividades sincronizadas com sucesso!',
          'Activities synced successfully!',
          '¡Actividades sincronizadas con éxito!'
        )
      });
      if ((data?.totalProcessed || 0) > 0) {
        onWorkoutsSynced?.();
      }
    } catch (err) {
      const msg = err?.response?.status === 401
        ? L(
            'Sessão expirada após atualização do servidor. Recarregue a página e faça login novamente.',
            'Session expired after server update. Reload and sign in again.',
            'Sesión expirada tras actualización del servidor. Recarga e inicia sesión de nuevo.'
          )
        : (err?.response?.data?.message || L(
            'Erro ao sincronizar atividades da Garmin Connect.',
            'Error syncing activities from Garmin Connect.',
            'Error al sincronizar actividades de Garmin Connect.'
          ));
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
        text: L(
          'Integração Garmin desconectada e chave removida desta conta.',
          'Garmin integration disconnected and key removed from this account.',
          'Integración Garmin desconectada y clave eliminada de esta cuenta.'
        )
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.response?.data?.message || L(
          'Erro ao desconectar a integração Garmin.',
          'Error disconnecting Garmin integration.',
          'Error al desconectar la integración Garmin.'
        )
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
      <div className="kinetic-card p-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0F172A] dark:bg-[#1E293B] text-white flex items-center justify-center shadow-sm shrink-0 border border-transparent dark:border-slate-700">
              <Zap className="w-5 h-5 text-[#06B6D4]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="font-bold text-base sm:text-lg text-[#111827] dark:text-white font-['Outfit']">
                  Garmin Connect • Personal API
                </h4>
                {loadingStatus ? (
                  <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                    {L('VERIFICANDO...', 'CHECKING...', 'VERIFICANDO...')}
                  </span>
                ) : isConnected ? (
                  <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> {L('CONECTADO', 'CONNECTED', 'CONECTADO')}
                  </span>
                ) : (
                  <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                    {L('NÃO CONECTADO', 'NOT CONNECTED', 'NO CONECTADO')}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {L(
                  'Importa corridas, ciclismo, natação e força direto do Garmin Connect e pareia automaticamente com sua planilha.',
                  'Imports running, cycling, swimming, and strength directly from Garmin Connect and auto-matches with your training plan.',
                  'Importa carrera, ciclismo, natación y fuerza directo desde Garmin Connect y los empareja automáticamente con tu plan.'
                )}
              </p>
            </div>
          </div>

          {isConnected && (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting || syncing}
              className="self-start sm:self-auto px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold font-['IBM_Plex_Mono'] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {disconnecting
                ? L('Removendo...', 'Removing...', 'Eliminando...')
                : L('Desconectar', 'Disconnect', 'Desconectar')}
            </button>
          )}
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-semibold flex items-start gap-2.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Connected Summary Metrics */}
        {isConnected && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-['IBM_Plex_Mono']">
            <div className="bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold">
                {L('Chave Ativa', 'Active Key', 'Clave Activa')}
              </div>
              <div className="font-bold text-slate-800 dark:text-white mt-1 truncate">{status.maskedKey || 'GCDC_••••••••'}</div>
            </div>
            <div className="bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold">
                {L('Última Sincronização', 'Last Sync', 'Última Sincronización')}
              </div>
              <div className="font-bold text-slate-800 dark:text-white mt-1">{formatDateTimeByLang(status.lastSyncAt, lang)}</div>
            </div>
            <div className="bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold">
                {L('Treinos Importados', 'Imported Workouts', 'Entrenos Importados')}
              </div>
              <div className="font-bold text-[#F97316] mt-1">
                {status.syncedActivitiesCount ?? 0} {L('atividade(s)', 'activity(ies)', 'actividad(es)')}
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-3">
              <div className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold">
                {L('Dispositivo / FC Repouso', 'Device / Resting HR', 'Dispositivo / FC Reposo')}
              </div>
              <div className="font-bold text-slate-800 dark:text-white mt-1 truncate">
                {status.lastDeviceName || configuredDeviceBrand || 'Garmin Connect'}
                {status.lastRestingHr ? ` • ${status.lastRestingHr} bpm` : ''}
              </div>
            </div>
          </div>
        )}

        {/* API Key Form */}
        <form onSubmit={handleConnect} className="bg-slate-50/80 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 font-['IBM_Plex_Mono'] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#F97316]" />
              {isConnected
                ? L('Atualizar ou Revalidar Personal API Key (Garmin)', 'Update or Revalidate Personal API Key (Garmin)', 'Actualizar o Revalidar Personal API Key (Garmin)')
                : L('Conectar com Garmin Personal API Key', 'Connect with Garmin Personal API Key', 'Conectar con Garmin Personal API Key')}
            </label>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {L('Formato:', 'Format:', 'Formato:')} <code className="bg-white dark:bg-[#0B1120] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">GCDC_...</code>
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
                    ? L(
                        `Chave salva (${status.maskedKey}) — cole outra apenas para trocar`,
                        `Key saved (${status.maskedKey}) — paste another only to replace`,
                        `Clave guardada (${status.maskedKey}) — pega otra solo para cambiar`
                      )
                    : L(
                        'Cole aqui sua Garmin Personal API Key (GCDC_...)',
                        'Paste your Garmin Personal API Key (GCDC_...) here',
                        'Pega aquí tu Garmin Personal API Key (GCDC_...)'
                      )
                }
                autoComplete="off"
                className="w-full bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 focus:border-[#06B6D4] focus:ring-2 focus:ring-cyan-500/20 rounded-xl pl-3.5 pr-10 py-2.5 text-base sm:text-xs font-['IBM_Plex_Mono'] text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKeyInput((prev) => !prev)}
                title={showKeyInput ? L('Ocultar chave', 'Hide key', 'Ocultar clave') : L('Mostrar chave', 'Show key', 'Mostrar clave')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 cursor-pointer"
              >
                {showKeyInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={connecting || (!apiKeyInput.trim() && !isConnected)}
              className="bg-[#0F172A] dark:bg-[#F97316] hover:bg-[#1E293B] dark:hover:bg-[#EA580C] text-white font-bold font-['Outfit'] text-xs px-5 py-2.5 rounded-xl transition flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4 text-[#06B6D4] dark:text-white" />
              {connecting
                ? L('Validando na Garmin...', 'Validating with Garmin...', 'Validando en Garmin...')
                : isConnected && !apiKeyInput.trim()
                  ? L('Testar Conexão', 'Test Connection', 'Probar Conexión')
                  : L('Conectar Garmin', 'Connect Garmin', 'Conectar Garmin')}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {L(
              'A chave troca automaticamente por token Bearer temporário no servidor da Garmin (personal.connectapi.garmin.com) e fica isolada exclusivamente na sua conta.',
              'The key automatically exchanges for a temporary Bearer token on Garmin servers (personal.connectapi.garmin.com) and stays isolated exclusively in your account.',
              'La clave se intercambia automáticamente por un token Bearer temporal en Garmin (personal.connectapi.garmin.com) y queda aislada exclusivamente en tu cuenta.'
            )}
          </p>
        </form>

        {/* Sync Controls */}
        {isConnected && (
          <div className="border border-cyan-200 dark:border-cyan-800/60 bg-cyan-50/40 dark:bg-cyan-950/30 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#0F172A] dark:text-white font-['Outfit'] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#06B6D4]" />
                {L('Sincronizar Treinos para Calendário & Recordes', 'Sync Workouts to Calendar & Records', 'Sincronizar Entrenos al Calendario y Récords')}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {L(
                  'Puxa distância, duração, pace/velocidade, FC média/máxima, cadência, potência, elevação e atualiza recordes e badges.',
                  'Pulls distance, duration, pace/speed, avg/max HR, cadence, power, elevation and updates records and badges.',
                  'Importa distancia, duración, ritmo/velocidad, FC media/máx., cadencia, potencia, desnivel y actualiza récords e insignias.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <select
                value={daysBack}
                onChange={(e) => setDaysBack(Number(e.target.value))}
                className="bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value={0}>{L('Todo o histórico', 'All history', 'Todo el historial')}</option>
                <option value={7}>{L('Últimos 7 dias', 'Last 7 days', 'Últimos 7 días')}</option>
                <option value={30}>{L('Últimos 30 dias', 'Last 30 days', 'Últimos 30 días')}</option>
                <option value={90}>{L('Últimos 90 dias', 'Last 90 days', 'Últimos 90 días')}</option>
                <option value={365}>{L('Último 1 ano', 'Last 1 year', 'Último 1 año')}</option>
              </select>

              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-base sm:text-xs font-['IBM_Plex_Mono'] font-bold text-slate-700 dark:text-slate-200 outline-none"
              >
                <option value={15}>{L('Até 15 treinos', 'Up to 15 workouts', 'Hasta 15 entrenos')}</option>
                <option value={30}>{L('Até 30 treinos', 'Up to 30 workouts', 'Hasta 30 entrenos')}</option>
                <option value={60}>{L('Até 60 treinos', 'Up to 60 workouts', 'Hasta 60 entrenos')}</option>
                <option value={100}>{L('Até 100 treinos', 'Up to 100 workouts', 'Hasta 100 entrenos')}</option>
              </select>

              <button
                type="button"
                onClick={handleSync}
                disabled={syncing || connecting}
                className="bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] text-xs px-5 py-2.5 rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                {syncing
                  ? L('Sincronizando...', 'Syncing...', 'Sincronizando...')
                  : L('Sincronizar Agora', 'Sync Now', 'Sincronizar Ahora')}
              </button>
            </div>
          </div>
        )}

        {/* Recent Synced Activities */}
        {recentActivities.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-['IBM_Plex_Mono']">
                {L('Últimas Atividades Sincronizadas', 'Recent Synced Activities', 'Últimas Actividades Sincronizadas')} ({recentActivities.length})
              </h5>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-[#0B1120]">
              {recentActivities.map((item) => {
                const badge = ACTION_BADGE[item.action] || ACTION_BADGE.UPDATED;
                const modLabel = MODALITY_LABELS[item.modality]?.[lang] || MODALITY_LABELS[item.modality]?.pt || item.modality;
                return (
                  <div
                    key={item.activityId || item.workoutId}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50/70 dark:hover:bg-[#1E293B] transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded border ${badge.cls}`}>
                          {badge.label[lang] || badge.label.pt}
                        </span>
                        <span className="text-[11px] font-['IBM_Plex_Mono'] text-slate-400 dark:text-slate-500">
                          {formatDateShort(item.date, lang)}
                        </span>
                        <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {modLabel}
                        </span>
                        <span className="font-bold text-slate-800 dark:text-white truncate">{item.title}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] font-['IBM_Plex_Mono'] text-slate-600 dark:text-slate-300 shrink-0">
                      {item.distanceKm > 0 && <span className="font-bold text-slate-800 dark:text-white">{item.distanceKm} km</span>}
                      {item.durationMin > 0 && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {item.durationMin}m
                        </span>
                      )}
                      {item.pace && <span className="text-[#06B6D4] font-bold">{item.pace}</span>}
                      {item.avgHr && (
                        <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold">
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
      <div className="kinetic-card p-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
          <h4 className="font-bold text-sm text-[#111827] dark:text-white font-['Outfit'] flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#06B6D4]" />
            {L('Sensores & Fluxo de Telemetria', 'Sensors & Telemetry Pipeline', 'Sensores y Flujo de Telemetría')}
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-['IBM_Plex_Mono']">
          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex justify-between items-center gap-2">
            <div className="min-w-0">
              <div className="font-bold text-slate-800 dark:text-white truncate">
                {status?.lastDeviceName || configuredDeviceBrand || L('Relógio GPS', 'GPS Watch', 'Reloj GPS')}
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500">{L('Dispositivo principal', 'Primary device', 'Dispositivo principal')}</div>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                isConnected ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {isConnected ? L('ATIVO', 'ACTIVE', 'ACTIVO') : L('AGUARDANDO', 'WAITING', 'ESPERANDO')}
            </span>
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex justify-between items-center gap-2">
            <div className="min-w-0">
              <div className="font-bold text-slate-800 dark:text-white">{L('Pareamento Planejado', 'Plan Auto-Matching', 'Emparejado al Plan')}</div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500">{L('Data + modalidade auto', 'Auto date + sport match', 'Fecha + deporte auto')}</div>
            </div>
            <span className="bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 text-[10px] font-bold px-2 py-0.5 rounded shrink-0 flex items-center gap-1">
              <Check className="w-3 h-3" /> {L('ATIVO', 'ACTIVE', 'ACTIVO')}
            </span>
          </div>

          <div className="bg-slate-50 dark:bg-[#1E293B] p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex justify-between items-center gap-2">
            <div className="min-w-0">
              <div className="font-bold text-slate-800 dark:text-white">{L('Recordes & Badges', 'Records & Badges', 'Récords e Insignias')}</div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500">{L('Detecção pós-sync', 'Post-sync detection', 'Detección post-sync')}</div>
            </div>
            <span className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded shrink-0">
              {L('AUTOMÁTICO', 'AUTOMATIC', 'AUTOMÁTICO')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
