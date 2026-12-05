import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from './GoogleIcon';
import AuthShell from './AuthShell';

export default function RegisterView({ onNavigateToLogin, onNavigateToLanding }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess(true);
        setTimeout(() => {
          onNavigateToLogin();
        }, 1800);
      } else {
        setError(data.message || 'Erro ao realizar o cadastro. Tente novamente.');
      }
    } catch {
      setError('Servidor indisponível no momento.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mode="register"
      onNavigateToLogin={onNavigateToLogin}
      onNavigateToRegister={() => {}}
      onNavigateToLanding={onNavigateToLanding}
      heroImage="/images/recovery-wellness.jpg"
      heroImageAlt="Atleta se preparando para iniciar o ciclo de treinos"
      heroHeadline={
        <>
          Comece sua jornada com{' '}
          <span className="text-[#F97316]">clareza.</span>
        </>
      }
      heroDescription="Crie sua conta individual para montar planilhas sob medida para corrida, ciclismo, natação, força ou triatlo."
      heroHighlights={[
        'Planilha inicial progressiva por evento',
        'Anamnese clínica PAR-Q+ integrada',
        'Seus recordes, badges e dados só seus'
      ]}
      formBadge="NOVO ATLETA"
      formTitle="Criar Conta Grátis"
      formSubtitle="Preencha seus dados para gerar seu ambiente exclusivo de treinos."
      footerPrompt={
        <span>
          Já possui uma conta ativa?{' '}
          <button
            type="button"
            onClick={onNavigateToLogin}
            className="text-[#EA580C] font-bold hover:underline cursor-pointer"
          >
            Entrar agora
          </button>
        </span>
      }
    >
      {error && (
        <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-semibold">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-semibold">
          ✓ Conta criada com sucesso! Redirecionando para o login...
        </div>
      )}

      <form onSubmit={handleRegister} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Nome completo
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Seu nome"
            autoComplete="name"
            className="w-full px-4 py-3 bg-[#F8FAFC] border border-slate-200 rounded-2xl text-[#111827] text-base sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316] focus:border-transparent transition"
            required
          />
        </div>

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
              placeholder="Crie uma senha"
              autoComplete="new-password"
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

        <button
          type="submit"
          disabled={loading || success}
          className="w-full bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-bold font-['Outfit'] py-3.5 px-6 rounded-full transition-all duration-150 flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 hover:-translate-y-0.5 cursor-pointer mt-2"
        >
          {loading ? (
            <span className="inline-block animate-spin">⟳</span>
          ) : (
            <>
              <span>Criar Conta</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
