import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Zap,
  Eye,
  EyeOff,
  ArrowRight,
  Cpu,
  CheckCircle2 // ADICIONADO: Importação que faltava para destravar a tela
} from './GoogleIcon';


export default function LoginView({ onLoginSuccess, onNavigateToRegister, onNavigateToLanding }) {
  // 💡 Boa prática: Iniciar os campos vazios para produção
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(''); // Armazena retornos de erro do backend

  // 🔐 1. Login Tradicional (Email e Senha) conectado ao Spring Boot
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok && data.status === 'success') {
        const serialized = JSON.stringify(data.user);
        if (rememberMe) {
          localStorage.setItem('@EfraSports:user', serialized);
          sessionStorage.removeItem('@EfraSports:user');
        } else {
          sessionStorage.setItem('@EfraSports:user', serialized);
          localStorage.removeItem('@EfraSports:user');
        }
        onLoginSuccess();
      } else {
        setError(data.message || 'Falha na autenticação. Verifique suas credenciais.');
      }
    } catch (err) {
      setError('Não foi possível conectar ao servidor de autenticação.');
    } finally {
      setLoading(false);
    }
  };

  // 🌐 2. Login via Provedor Google conectado ao Spring Boot
  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');

    try {
      const mockGooglePayload = {
        email: "atleta.google@email.com",
        name: "Atleta Google",
        providerId: "google-oauth-demo-id"
      };

      const response = await fetch('/api/auth/google', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(mockGooglePayload),
      });

      const data = await response.json();

      if (response.ok && data.status === 'success') {
        localStorage.setItem('@EfraSports:user', JSON.stringify(data.user));
        onLoginSuccess();
      } else {
        setError('Erro ao validar sua conta Google no servidor.');
      }
    } catch (err) {
      setError('Servidor indisponível para autenticação Google.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col justify-between p-4 sm:p-8">
      {/* Top Brand Header */}
      <div className="max-w-6xl mx-auto w-full flex items-center justify-between py-4">
        <div
          onClick={onNavigateToLanding}
          className={`flex items-center gap-3 ${onNavigateToLanding ? 'cursor-pointer' : ''}`}
        >
          <div className="w-10 h-10 rounded-lg bg-[#111827] border border-[#1F2937] flex items-center justify-center font-bold font-['Outfit'] text-[#F97316] text-xl">
            E
          </div>
          <div>
            <div className="font-['Outfit'] font-black tracking-wider text-[#111827] text-lg leading-none">
              EFRA
            </div>
            <div className="text-[10px] font-['IBM_Plex_Mono'] tracking-[0.2em] text-slate-500 font-semibold">
              SPORTS
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 text-sm font-medium text-slate-600">
          {onNavigateToLanding && (
            <button
              type="button"
              onClick={onNavigateToLanding}
              className="hover:text-[#111827] cursor-pointer text-xs sm:text-sm"
            >
              Apresentação
            </button>
          )}
          <span className="text-[#F97316] font-bold cursor-pointer">Entrar</span>
          <span onClick={onNavigateToRegister} className="hover:text-slate-900 cursor-pointer hidden sm:inline">Criar conta</span>
          <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-700">
            <Lock className="w-4 h-4 text-slate-600" />
          </div>
        </div>
      </div>

      {/* Main Dual Hero & Form Card */}
      <div className="max-w-5xl mx-auto w-full my-auto py-3 sm:py-8">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12">

          {/* Left Panel: Telemetry Engine Hero (goes below form on mobile) */}
          <div className="order-2 lg:order-1 lg:col-span-5 bg-[#111827] p-5 sm:p-8 text-white flex flex-col justify-between relative overflow-hidden">
            <div className="absolute -top-24 -left-24 w-64 h-64 bg-[#F97316]/10 rounded-full blur-3xl pointer-events-none"></div>
            <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-[#06B6D4]/10 rounded-full blur-3xl pointer-events-none"></div>

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 bg-[#1F2937] border border-slate-700/80 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-['IBM_Plex_Mono'] text-[#F97316] font-bold tracking-wider mb-4 sm:mb-6">
                <Cpu className="w-3.5 h-3.5 text-[#F97316]" />
                TELEMETRY ENGINE V4.8
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold font-['Outfit'] text-white leading-tight mb-3 sm:mb-4">
                Ciência aplicada ao <span className="text-[#F97316]">alto rendimento.</span>
              </h1>

              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-5 sm:mb-8 font-['Inter']">
                Periodização auto-gerenciada e adaptativa em tempo real com base nos seus feedbacks de prontidão, zonas de potência e biomarcadores.
              </p>

              <div className="bg-[#1F2937]/90 border border-slate-700 rounded-xl p-3.5 sm:p-4.5 mb-4 sm:mb-6 backdrop-blur-sm">
                <div className="flex items-center justify-between text-[11px] sm:text-xs font-['IBM_Plex_Mono'] text-slate-400 mb-2.5 sm:mb-3 border-b border-slate-700/80 pb-2">
                  <span className="font-semibold tracking-wider">CARGA SEMANAL</span>
                  <span className="text-[#F97316] font-bold">TSS: 742</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-[#111827] p-2 sm:p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[9px] sm:text-[10px] text-slate-400 font-semibold mb-1">VO2 MAX</div>
                    <div className="text-base sm:text-lg font-bold font-['IBM_Plex_Mono'] text-white">68.4</div>
                  </div>
                  <div className="bg-[#111827] p-2 sm:p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[9px] sm:text-[10px] text-slate-400 font-semibold mb-1">LIMIAR L2</div>
                    <div className="text-base sm:text-lg font-bold font-['IBM_Plex_Mono'] text-[#06B6D4]">325 W</div>
                  </div>
                  <div className="bg-[#111827] p-2 sm:p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[9px] sm:text-[10px] text-slate-400 font-semibold mb-1">PRONTIDÃO</div>
                    <div className="text-base sm:text-lg font-bold font-['IBM_Plex_Mono'] text-[#F97316]">94%</div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-800/70 border border-slate-700/80 rounded-lg p-3 flex items-start gap-3">
                <Zap className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                <p className="text-xs text-slate-300 leading-snug">
                  Algoritmo preditivo de fadiga neuromuscular ativo para o ciclo competitivo atual.
                </p>
              </div>
            </div>

            <div className="pt-5 sm:pt-8 border-t border-slate-800 mt-5 sm:mt-6 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] font-['IBM_Plex_Mono'] text-slate-400">
              <span className="flex items-center gap-1.5 text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-[#F97316]" /> WADA Compliant
              </span>
              <span className="flex items-center gap-1.5 text-slate-300">
                <Lock className="w-3.5 h-3.5 text-slate-400" /> SSL 256-bit
              </span>
              <span className="flex items-center gap-1.5 text-slate-300">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#06B6D4]" /> LGPD Validated
              </span>
            </div>
          </div>

          {/* Right Panel: Login Form (shown FIRST on mobile) */}
          <div className="order-1 lg:order-2 lg:col-span-7 p-5 sm:p-10 lg:p-12 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-3 sm:mb-4">
                <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 uppercase tracking-wider bg-slate-100 px-2.5 py-1 rounded">
                  ACESSO DO ATLETA
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-[#C2410C] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#F97316] animate-ping"></span>
                  Nuvem Ativa
                </span>
              </div>

              <h2 className="text-xl sm:text-3xl font-extrabold text-[#111827] font-['Outfit'] mb-1.5 sm:mb-2">
                Acesse sua Conta
              </h2>
              <p className="text-slate-600 text-xs sm:text-sm mb-5 sm:mb-6">
                Gestão de periodização esportiva, telemetria e análise de desempenho.
              </p>

              {/* Display de Erros da API */}
              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
                  ⚠️ {error}
                </div>
              )}

              {/* Google OAuth Button - Chamando a função unificada */}
              {/* Google OAuth Button */}
              <button
                type="button"
                //onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full bg-white hover:bg-slate-50 text-slate-800 font-semibold border border-slate-300 py-3 px-4 rounded-xl flex items-center justify-center gap-3 transition shadow-sm mb-6"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                </svg>
                <span>Fazer login com o Google</span>
              </button>

              <div className="relative flex py-2 items-center mb-6">
                <div className="flex-grow border-t border-slate-200"></div>
                <span className="flex-shrink mx-4 text-[10px] font-['IBM_Plex_Mono'] text-slate-400 uppercase tracking-widest font-semibold">
                  OU COM E-MAIL CADASTRADO
                </span>
                <div className="flex-grow border-t border-slate-200"></div>
              </div>

              {/* Form Fields */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1 font-['Inter']">
                    E-mail ou ID do Atleta
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ex: seu@email.com"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-base sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316] focus:border-transparent transition"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide font-['Inter']">
                      Senha
                    </label>
                    <a href="#forgot" className="text-xs text-[#C2410C] hover:underline font-medium">
                      Esqueceu sua senha?
                    </a>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Digite sua senha"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-base sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316] focus:border-transparent transition"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Session Checkbox */}
                <div className="flex items-center justify-between text-xs text-slate-600 py-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded text-[#F97316] focus:ring-[#F97316] border-slate-300"
                    />
                    <span>Manter conectado neste dispositivo</span>
                  </label>
                  <span className="font-['IBM_Plex_Mono'] text-slate-400">Sessão: 30d</span>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-3.5 px-6 rounded-xl transition duration-150 flex items-center justify-center gap-2 shadow-md hover:shadow-lg mt-2"
                >
                  {loading ? (
                    <span className="inline-block animate-spin mr-2">⟳ Carregando...</span>
                  ) : (
                    <>
                      <span>Entrar na Plataforma</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Integrations & Footer Links */}
            <div className="mt-8 pt-6 border-t border-slate-200">
              <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono'] text-slate-500 mb-3">
                <span>CONECTIVIDADE DIRETA:</span>
                <div className="flex items-center gap-3">
                  <span className="font-semibold hover:text-slate-900 cursor-pointer">Garmin</span>
                  <span className="font-semibold text-orange-600 hover:underline cursor-pointer">Strava Pro</span>
                  <span className="font-semibold hover:text-slate-900 cursor-pointer">TP WKO</span>
                  <span className="font-semibold hover:text-slate-900 cursor-pointer">Apple Health</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Ainda não tem conta? <button type="button" onClick={onNavigateToRegister} className="text-[#C2410C] font-bold hover:underline">Crie sua conta grátis</button></span>
                <span className="text-[11px] text-slate-400">Assessoria Parceira EFRA</span>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Bottom Legal Footer */}
      <footer className="max-w-6xl mx-auto w-full text-center text-xs text-slate-500 py-4 border-t border-slate-200 flex flex-wrap justify-between items-center gap-4">
        <div>
          © 2026 EFRA SPORTS PERFORMANCE SYSTEMS. RIGOROUS BIOMETRICS & TELEMETRY.
        </div>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="hover:underline cursor-pointer">Protocolo EFRA Telemetry v4.8</span>
          <span>•</span>
          <span className="hover:underline cursor-pointer">Manual de Sensores</span>
          <span>•</span>
          <span className="hover:underline cursor-pointer">Privacidade LGPD</span>
        </div>
      </footer>
    </div>
  );
}
