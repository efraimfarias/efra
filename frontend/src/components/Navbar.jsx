import React from 'react';
import { 
  Calendar, 
  Settings, 
  User, 
  Bell, 
  MessageSquare, 
  Globe, 
  Sliders, 
  Layers, 
  BarChart2, 
  LogOut,
  Trophy,
  Award
} from './GoogleIcon';

export default function Navbar({ activeTab, setActiveTab, onLogout, user, onOpenEventPlanner }) {
  return (
    <>
    <header className="sticky top-0 z-50 bg-[#111827] border-b border-[#1F2937] text-white select-none">
      {/* Top Header */}
      <div className="max-w-[1720px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Brand / Logo */}
        <div className="flex items-center gap-6">
          <div 
            onClick={() => setActiveTab('weekly')}
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group"
          >
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-[#1F2937] border border-[#334155] flex items-center justify-center font-bold font-['Outfit'] text-[#F97316] text-base sm:text-xl shadow-inner group-hover:border-[#F97316] transition-colors">
              E
            </div>
            <div>
              <div className="font-['Outfit'] font-black tracking-wider text-white text-base sm:text-lg leading-none flex items-center gap-1.5">
                EFRA
                <span className="text-[9px] sm:text-[10px] bg-[#F97316] text-white font-bold px-1.5 py-0.5 rounded tracking-normal">
                  PRO
                </span>
              </div>
              <div className="text-[9px] sm:text-[10px] font-['IBM_Plex_Mono'] tracking-[0.18em] sm:tracking-[0.2em] text-slate-400 font-semibold">
                SPORTS
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 ml-2 lg:ml-4 text-xs lg:text-sm font-medium whitespace-nowrap">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-2.5 lg:px-3.5 py-2 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-[#1F2937] text-[#F97316] font-semibold border-b-2 border-[#F97316]'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <BarChart2 className="w-4 h-4" />
              Dashboard
            </button>

            <button
              onClick={() => setActiveTab('weekly')}
              className={`px-2.5 lg:px-3.5 py-2 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'weekly' || activeTab === 'monthly'
                  ? 'bg-[#1F2937] text-[#F97316] font-semibold border-b-2 border-[#F97316]'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Calendar className="w-4 h-4" />
              Calendário
            </button>

            <button
              onClick={() => setActiveTab('badges')}
              className={`px-2.5 lg:px-3.5 py-2 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'badges' || activeTab === 'achievements' || activeTab === 'records'
                  ? 'bg-[#1F2937] text-[#F97316] font-semibold border-b-2 border-[#F97316]'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Trophy className="w-4 h-4" />
              Badges
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`px-2.5 lg:px-3.5 py-2 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'settings' || activeTab === 'anamnesis'
                  ? 'bg-[#1F2937] text-[#F97316] font-semibold border-b-2 border-[#F97316]'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Sliders className="w-4 h-4" />
              Configurações
            </button>
          </nav>
        </div>

        {/* Right Tools & Athlete Card */}
        <div className="flex items-center gap-1.5 sm:gap-3.5">
          {onOpenEventPlanner && (
            <button
              type="button"
              onClick={onOpenEventPlanner}
              className="bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold font-['Outfit'] px-2.5 sm:px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              title="Cadastrar Evento Esportivo com Treinador IA"
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] sm:text-xs whitespace-nowrap">Evento<span className="hidden sm:inline"> + IA</span></span>
            </button>
          )}
          <button 
            title="Idioma" 
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors hidden sm:flex"
          >
            <Globe className="w-4 h-4" />
          </button>

          <button 
            title="Chat com Treinador" 
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors relative hidden sm:flex"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F97316]"></span>
          </button>

          <button 
            title="Notificações" 
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors hidden sm:flex"
          >
            <Bell className="w-4 h-4" />
          </button>

          <div className="h-6 w-px bg-slate-800 mx-1 hidden sm:block"></div>

          {/* Athlete Online Pill */}
          <div 
            onClick={() => setActiveTab('settings')}
            className="flex items-center gap-2 bg-[#1F2937] hover:bg-slate-800 border border-slate-700/80 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full cursor-pointer transition-all"
          >
            <div className="relative">
              <img 
                src={user?.avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80"} 
                alt={user?.name || "Atleta"} 
                className="w-7 h-7 rounded-full object-cover border border-[#F97316]"
              />
              <span className="absolute bottom-0 right-0 w-2 h-2 bg-[#F97316] rounded-full ring-2 ring-[#111827]"></span>
            </div>
            <div className="text-left hidden lg:block">
              <div className="text-xs font-bold leading-tight text-white flex items-center gap-1">
                {user?.name || 'Atleta'}
              </div>
              <div className="text-[10px] font-['IBM_Plex_Mono'] text-[#F97316] leading-none font-medium">
                {user?.role || 'ATLETA • ONLINE'}
              </div>
            </div>
          </div>

          {/* Logout */}
          <button
            onClick={onLogout}
            title="Sair / Trocar Conta"
            className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>

    {/* Mobile Bottom Navigation Bar */}
    <nav
      aria-label="Navegação Mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#111827]/95 backdrop-blur-md border-t border-[#1F2937] grid grid-cols-4 px-1 pt-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom))] text-white select-none shadow-2xl"
    >
      {[
        { id: 'dashboard', label: 'Dash', Icon: BarChart2 },
        { id: 'weekly', label: 'Agenda', Icon: Calendar, match: (t) => t === 'weekly' || t === 'monthly' },
        { id: 'badges', label: 'Badges', Icon: Trophy, match: (t) => t === 'badges' || t === 'achievements' || t === 'records' },
        { id: 'settings', label: 'Perfil', Icon: Sliders, match: (t) => t === 'settings' || t === 'anamnesis' }
      ].map(({ id, label, Icon, match }) => {
        const isActive = match ? match(activeTab) : activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`flex flex-col items-center justify-center py-1 rounded-lg transition cursor-pointer ${
              isActive ? 'text-[#F97316] bg-[#1F2937]/80' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[10px] font-['Outfit'] font-bold mt-0.5 truncate max-w-full px-0.5">{label}</span>
          </button>
        );
      })}
    </nav>
    </>
  );
}
