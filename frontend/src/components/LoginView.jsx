import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from './GoogleIcon';
import AuthShell from './AuthShell';

export default function LoginView({ onLoginSuccess, onNavigateToRegister, onNavigateToLanding }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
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
    } catch {
      setError('Não foi possível conectar ao servidor de autenticação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mode="login"
      onNavigateToLogin={() => {}}
      onNavigateToRegister={onNavigateToRegister}
      onNavigateToLanding={onNavigateToLanding}
      heroImage="/images/coach-cycling.jpg"
      heroImageAlt="Ciclista treinando ao nascer do sol"
      heroHeadline={
        <>
          Seu plano adaptado ao seu{' '}
          <span className="text-[#F97316]">ritmo real.</span>
        </>
      }
      heroDescription="Acesse seus treinos da semana, acompanhe a evolução do seu evento e ajuste cargas futuras com Inteligência Artificial."
      heroHighlights={[
        'Loading da evolução do evento ao vivo',
        'Reajuste inteligente dos próximos treinos',
        'Apenas seus treinos e dados na sua conta'
      ]}
      formBadge="ACESSO DO ATLETA"
      formTitle="Entrar na sua Conta"
      formSubtitle="Digite seu e-mail e senha para abrir seu calendário de treinos."
      footerPrompt={
        <span>
          Ainda não tem conta?{' '}
          <button
            type="button"
            onClick={onNavigateToRegister}
            className="text-[#EA580C] font-bold hover:underline cursor-pointer"
          >
            Criar conta grátis
          </button>
        </span>
      }
    >
      {error && (
        <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-semibold">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            E-mail
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            autoComplete="email"
            className="w-full px-4 py-3 bg-[#F8FAFC] border border-slate-200 rounded-2xl text-[#111827] text-base sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316] focus:border-transparent transition"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Senha
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Digite sua senha"
              autoComplete="current-password"
              className="w-full px-4 py-3 pr-11 bg-[#F8FAFC] border border-slate-200 rounded-2xl text-[#111827] text-base sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316] focus:border-transparent transition"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-600 pt-0.5">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded text-[#F97316] focus:ring-[#F97316] border-slate-300"
            />
            <span>Manter conectado neste dispositivo</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-bold font-['Outfit'] py-3.5 px-6 rounded-full transition-all duration-150 flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 hover:-translate-y-0.5 cursor-pointer mt-2"
        >
          {loading ? (
            <span className="inline-block animate-spin">⟳</span>
          ) : (
            <>
              <span>Entrar</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
