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
import { api } from './services/api';

export default function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialTab = urlParams.get('tab') || 'weekly';
  const initialModal = urlParams.get('modal') === 'true';

  // RESOLUÇÃO: Só assume true se o localStorage REALMENTE existir.
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('@EfraSports:user') !== null;
  });

  // Controle inteligente das telas públicas ('landing' | 'login' | 'register') quando não autenticado
  const [authScreen, setAuthScreen] = useState('landing');

  const [activeTab, setActiveTab] = useState(initialTab); // 'weekly' | 'monthly' | 'settings'
  const [selectedWorkout, setSelectedWorkout] = useState(initialModal ? { id: 5 } : null);
  const [athleteData, setAthleteData] = useState(null);
  const [calendarRefreshKey, setCalendarRefreshKey] = useState(0);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [replanTargetEvent, setReplanTargetEvent] = useState(null);

  const loadInitialData = async () => {
    try {
      const storedUser = JSON.parse(localStorage.getItem('@EfraSports:user'));
      const data = await api.getAthleteDetails(storedUser?.id || 1);
      setAthleteData(data);
    } catch (err) {
      console.warn('API não conectada, utilizando mock local', err);
      const storedUser = JSON.parse(localStorage.getItem('@EfraSports:user'));
      if (storedUser) {
        setAthleteData({ athlete: { name: storedUser.name, email: storedUser.email } });
      }
    }
  };

  useEffect(() => {
    // Só faz chamadas de API se o usuário estiver de fato autenticado
    if (!isAuthenticated) return;
    loadInitialData();
  }, [isAuthenticated]);

  // Função para encerrar a sessão de forma limpa e segura
  const handleLogout = () => {
    localStorage.clear(); // 🚀 Boa prática: Apaga absolutamente tudo do domínio, eliminando qualquer brecha de cache
    window.location.href = window.location.origin; // Redireciona limpando a barra de endereços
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

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col font-['Inter'] text-[#111827] overflow-x-hidden">
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogout} // Passando a função com limpeza de cache ativa
        user={athleteData?.athlete}
        onOpenEventPlanner={() => setIsEventModalOpen(true)}
      />

      {/* Main Content View Switcher */}
      <main className="flex-1 pb-24 md:pb-12">
        {activeTab === 'dashboard' && (
          <DashboardView
            refreshTrigger={calendarRefreshKey}
            athleteId={athleteData?.athlete?.id || 1}
            onSelectWorkout={(w) => setSelectedWorkout(w)}
          />
        )}

        {activeTab === 'weekly' && (
          <WeeklyCalendarView
            refreshTrigger={calendarRefreshKey}
            athleteId={athleteData?.athlete?.id || 1} // 🚀 Passa o ID real do atleta logado (com fallback para 1)
            athleteData={athleteData}
            onSelectWorkout={(w) => setSelectedWorkout(w)}
            onViewMonthly={() => setActiveTab('monthly')}
            onOpenAnamnesis={() => setActiveTab('anamnesis')}
            onOpenEventPlanner={() => setIsEventModalOpen(true)}
          />
        )}

        {activeTab === 'monthly' && (
          <MonthlyCalendarView
            refreshTrigger={calendarRefreshKey}
            athleteId={athleteData?.athlete?.id || 1}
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
            athleteId={athleteData?.athlete?.id || 1}
            onRecordsUpdated={() => setCalendarRefreshKey(prev => prev + 1)}
          />
        )}

        {(activeTab === 'settings' || activeTab === 'anamnesis') && (
          <AthleteSettingsView
            athleteId={athleteData?.athlete?.id || 1}
            athleteData={athleteData}
            onAthleteUpdated={loadInitialData}
            initialTab={activeTab === 'anamnesis' ? 'medical' : 'profile'}
          />
        )}
      </main>

      {/* Workout Detail & Edit Modal */}
      {selectedWorkout && (
        <WorkoutEditModal
          workout={selectedWorkout}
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
        onClose={() => {
          setIsEventModalOpen(false);
          setReplanTargetEvent(null);
        }}
        athleteId={athleteData?.athlete?.id || 1}
        onPlanSaved={() => {
          setCalendarRefreshKey(prev => prev + 1);
        }}
      />
    </div>
  );
}
