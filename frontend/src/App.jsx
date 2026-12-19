import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import LandingView from './components/LandingView';
import LoginView from './components/LoginView';
import RegisterView from './components/RegisterView'; // 🚀 ADICIONADO: Importação do novo componente de cadastro
import WeeklyCalendarView from './components/WeeklyCalendarView';
import MonthlyCalendarView from './components/MonthlyCalendarView';
import DashboardView from './components/DashboardView';
import BadgesView from './components/BadgesView';
import WorkoutEditModal from './components/WorkoutEditModal';
import AthleteSettingsView from './components/AthleteSettingsView';
import EventPlannerModal from './components/EventPlannerModal';
import NewWorkoutModal from './components/NewWorkoutModal';
import { api } from './services/api';
import { useI18n } from './i18n/I18nContext';

export default function App() {
  const { t } = useI18n();
  const urlParams = new URLSearchParams(window.location.search);
  const initialTab = urlParams.get('tab') || 'weekly';
  const initialModal = urlParams.get('modal') === 'true';

  // RESOLUÇÃO: Verifica localStorage ou sessionStorage e valida com o servidor via /api/auth/me
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return (localStorage.getItem('@EfraSports:user') || sessionStorage.getItem('@EfraSports:user')) !== null;
  });

  // Controle inteligente das telas públicas ('landing' | 'login' | 'register') quando não autenticado
  const [authScreen, setAuthScreen] = useState('landing');

  const [activeTab, setActiveTabState] = useState(initialTab); // 'weekly' | 'monthly' | 'settings'
  const [tabHistory, setTabHistory] = useState([]);

  const setActiveTab = (nextTab) => {
    setActiveTabState((prev) => {
      if (prev === nextTab) return prev;
      setTabHistory((hist) => [...hist.slice(-8), prev]);
      return nextTab;
    });
  };

  const handleNavigateBack = () => {
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setTabHistory((hist) => hist.slice(0, -1));
      setActiveTabState(prevTab);
    } else if (activeTab !== 'weekly') {
      setActiveTabState('weekly');
    }
  };
  const [selectedWorkout, setSelectedWorkout] = useState(initialModal ? { id: 5 } : null);
  const [athleteData, setAthleteData] = useState(null);
  const [loadingSession, setLoadingSession] = useState(false);
  const [calendarRefreshKey, setCalendarRefreshKey] = useState(0);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [replanTargetEvent, setReplanTargetEvent] = useState(null);
  const [isNewWorkoutOpen, setIsNewWorkoutOpen] = useState(false);
  const [selectedDateForNew, setSelectedDateForNew] = useState(null);

  const handleOpenNewWorkout = (defaultDate = null) => {
    setSelectedDateForNew(defaultDate);
    setIsNewWorkoutOpen(true);
  };

  const loadInitialData = async () => {
    setLoadingSession(true);
    try {
      const meRes = await api.getSessionUser();
      const sessionUser = meRes?.user;
      if (!sessionUser?.athleteId) {
        throw new Error('Sessão sem atleta vinculado');
      }
      const serialized = JSON.stringify(sessionUser);
      if (sessionStorage.getItem('@EfraSports:user')) {
        sessionStorage.setItem('@EfraSports:user', serialized);
      } else {
        localStorage.setItem('@EfraSports:user', serialized);
      }

      const data = await api.getAthleteDetails(sessionUser.athleteId);
      setAthleteData(data);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403 || err?.message?.includes('Sessão')) {
        localStorage.removeItem('@EfraSports:user');
        sessionStorage.removeItem('@EfraSports:user');
        setAthleteData(null);
        setIsAuthenticated(false);
        setAuthScreen('login');
      } else {
        console.error('Erro ao carregar dados do atleta autenticado', err);
      }
    } finally {
      setLoadingSession(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setAthleteData(null);
      return;
    }
    loadInitialData();
  }, [isAuthenticated]);

  // Função para encerrar a sessão de forma limpa e segura no servidor + navegador
  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // ignore
    }
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = window.location.origin;
  };

  // 🔐 RESOLUÇÃO: Controle inteligente das telas públicas antes da autenticação
  if (!isAuthenticated) {
    if (authScreen === 'register') {
      return (
        <RegisterView
          onNavigateToLogin={() => setAuthScreen('login')}
          onNavigateToLanding={() => setAuthScreen('landing')}
        />
      );
    }
    if (authScreen === 'login') {
      return (
        <LoginView
          onLoginSuccess={() => setIsAuthenticated(true)}
          onNavigateToRegister={() => setAuthScreen('register')}
          onNavigateToLanding={() => setAuthScreen('landing')}
        />
      );
    }
    return (
      <LandingView
        onNavigateToLogin={() => setAuthScreen('login')}
        onNavigateToRegister={() => setAuthScreen('register')}
      />
    );
  }

  const currentAthleteId = athleteData?.athlete?.id || null;

  if (!currentAthleteId) {
    return (
      <div className="min-h-[100dvh] bg-[#F4F6F9] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-xl bg-[#111827] border border-[#1F2937] flex items-center justify-center font-bold font-['Outfit'] text-[#F97316] text-2xl mb-4 animate-pulse">
          E
        </div>
        <div className="font-['Outfit'] font-bold text-slate-800 text-base">
          {loadingSession ? t('app.validatingSession') : t('app.connecting')}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-4 text-xs font-['IBM_Plex_Mono'] text-slate-500 hover:text-[#EA580C] underline cursor-pointer"
        >
          {t('app.backToLogin')}
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] flex flex-col font-['Inter'] text-[#111827] overflow-x-clip">
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        canGoBack={tabHistory.length > 0 || activeTab !== 'weekly'}
        onBack={handleNavigateBack}
        onLogout={handleLogout} // Passando a função com limpeza de cache ativa
        user={athleteData?.athlete}
        onOpenNewWorkout={() => handleOpenNewWorkout(null)}
        onOpenEventPlanner={() => {
          setReplanTargetEvent(null);
          setIsEventModalOpen(true);
        }}
      />

      {/* Main Content View Switcher */}
      <main className="flex-1 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-12">
        {activeTab === 'dashboard' && (
          <DashboardView
            refreshTrigger={calendarRefreshKey}
            athleteId={currentAthleteId}
            onSelectWorkout={(w) => setSelectedWorkout(w)}
          />
        )}

        {activeTab === 'weekly' && (
          <WeeklyCalendarView
            refreshTrigger={calendarRefreshKey}
            athleteId={currentAthleteId}
            athleteData={athleteData}
            onSelectWorkout={(w) => setSelectedWorkout(w)}
            onViewMonthly={() => setActiveTab('monthly')}
            onOpenAnamnesis={() => setActiveTab('anamnesis')}
            onOpenNewWorkout={handleOpenNewWorkout}
            onOpenEventPlanner={() => {
              setReplanTargetEvent(null);
              setIsEventModalOpen(true);
            }}
            onOpenEventReplan={(goal) => {
              setReplanTargetEvent(goal);
              setIsEventModalOpen(true);
            }}
          />
        )}

        {activeTab === 'monthly' && (
          <MonthlyCalendarView
            refreshTrigger={calendarRefreshKey}
            athleteId={currentAthleteId}
            onViewWeekly={() => setActiveTab('weekly')}
            onSelectWorkout={(w) => setSelectedWorkout(w)}
            onOpenEventPlanner={() => {
              setReplanTargetEvent(null);
              setIsEventModalOpen(true);
            }}
            onOpenEventReplan={(goal) => {
              setReplanTargetEvent(goal);
              setIsEventModalOpen(true);
            }}
          />
        )}

        {(activeTab === 'badges' || activeTab === 'achievements' || activeTab === 'records') && (
          <BadgesView
            refreshTrigger={calendarRefreshKey}
            athleteId={currentAthleteId}
            onRecordsUpdated={() => setCalendarRefreshKey(prev => prev + 1)}
          />
        )}

        {(activeTab === 'settings' || activeTab === 'anamnesis') && (
          <AthleteSettingsView
            athleteId={currentAthleteId}
            athleteData={athleteData}
            onAthleteUpdated={loadInitialData}
            onWorkoutsSynced={() => setCalendarRefreshKey(prev => prev + 1)}
            onLogout={handleLogout}
            initialTab={activeTab === 'anamnesis' ? 'medical' : 'profile'}
          />
        )}
      </main>

      {/* Workout Detail & Edit Modal */}
      {selectedWorkout && (
        <WorkoutEditModal
          workout={selectedWorkout}
          athleteName={athleteData?.athlete?.name}
          onClose={() => setSelectedWorkout(null)}
          onSave={() => {
            setCalendarRefreshKey(prev => prev + 1);
            setSelectedWorkout(null);
          }}
        />
      )}

      {/* Sports Event + AI Coach Planner Modal */}
      <EventPlannerModal
        isOpen={isEventModalOpen}
        initialReplanEvent={replanTargetEvent}
        refreshTrigger={calendarRefreshKey}
        onSelectWorkout={(w) => setSelectedWorkout(w)}
        onClose={() => {
          setIsEventModalOpen(false);
          setReplanTargetEvent(null);
        }}
        athleteId={currentAthleteId}
        onPlanSaved={() => {
          setCalendarRefreshKey(prev => prev + 1);
        }}
      />

      {/* Modal de Cadastro de Novo Treino com Persistência no Postgres */}
      <NewWorkoutModal
        isOpen={isNewWorkoutOpen}
        onClose={() => {
          setIsNewWorkoutOpen(false);
          setSelectedDateForNew(null);
        }}
        onWorkoutCreated={() => {
          setCalendarRefreshKey(prev => prev + 1);
        }}
        athleteId={currentAthleteId}
        defaultDate={selectedDateForNew}
      />
    </div>
  );
}
