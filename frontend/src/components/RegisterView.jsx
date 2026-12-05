import React, { useState } from 'react';
import { ShieldCheck, Lock, User, Mail, ArrowRight, Cpu, CheckCircle2 } from './GoogleIcon';

export default function RegisterView({ onNavigateToLogin, onNavigateToLanding }) {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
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
                body: JSON.stringify({ name, email, password }),
            });

            const data = await response.json();

            if (response.ok) {
                setSuccess(true);
                setTimeout(() => {
                    onNavigateToLogin(); // Redireciona para o login após 2 segundos
                }, 2000);
            } else {
                setError(data.message || 'Erro ao realizar o cadastro. Tente novamente.');
            }
        } catch (err) {
            setError('Servidor indisponível no momento.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F4F6F9] flex flex-col justify-between p-4 sm:p-8">
            {/* Header */}
            <div className="max-w-6xl mx-auto w-full flex items-center justify-between py-4">
                <div
                    onClick={onNavigateToLanding}
                    className={`flex items-center gap-3 ${onNavigateToLanding ? 'cursor-pointer' : ''}`}
                >
                    <div className="w-10 h-10 rounded-lg bg-[#111827] border border-[#1F2937] flex items-center justify-center font-bold font-['Outfit'] text-[#F97316] text-xl">E</div>
                    <div className="font-['Outfit'] font-black tracking-wider text-[#111827] text-lg leading-none">EFRA</div>
                </div>
                <div className="flex items-center gap-4 text-xs sm:text-sm font-medium text-slate-600">
                    {onNavigateToLanding && (
                        <button
                            type="button"
                            onClick={onNavigateToLanding}
                            className="hover:text-[#111827] cursor-pointer"
                        >
                            Apresentação
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onNavigateToLogin}
                        className="text-[#F97316] font-bold cursor-pointer"
                    >
                        Entrar
                    </button>
                </div>
            </div>

            {/* Card Principal */}
            <div className="max-w-5xl mx-auto w-full my-auto py-3 sm:py-8">
                <div className="bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12">

                    {/* Lado Esquerdo - Info (embaixo no mobile) */}
                    <div className="order-2 lg:order-1 lg:col-span-5 bg-[#111827] p-5 sm:p-8 text-white flex flex-col justify-between relative overflow-hidden">
                        <div className="relative z-10">
                            <div className="inline-flex items-center gap-2 bg-[#1F2937] border border-slate-700/80 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-['IBM_Plex_Mono'] text-[#F97316] font-bold tracking-wider mb-4 sm:mb-6">
                                <Cpu className="w-3.5 h-3.5 text-[#F97316]" /> TELEMETRY ENGINE V4.8
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold font-['Outfit'] text-white leading-tight mb-3 sm:mb-4">
                                Inicie sua preparação de <span className="text-[#F97316]">Elite.</span>
                            </h1>
                            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-4 sm:mb-6 font-['Inter']">
                                Crie seu perfil de atleta para sincronizar treinos, calcular suas zonas de potência e gerenciar sua periodização.
                            </p>
                        </div>
                        <div className="pt-5 sm:pt-8 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] font-['IBM_Plex_Mono'] text-slate-400">
                            <span className="flex items-center gap-1.5 text-slate-300"><ShieldCheck className="w-3.5 h-3.5 text-[#F97316]" /> WADA Compliant</span>
                            <span className="flex items-center gap-1.5 text-slate-300"><CheckCircle2 className="w-3.5 h-3.5 text-[#06B6D4]" /> LGPD Validated</span>
                        </div>
                    </div>

                    {/* Lado Direito - Formulário (primeiro no mobile) */}
                    <div className="order-1 lg:order-2 lg:col-span-7 p-5 sm:p-10 lg:p-12 flex flex-col justify-between">
                        <div>
                            <h2 className="text-xl sm:text-3xl font-extrabold text-[#111827] font-['Outfit'] mb-1.5 sm:mb-2">Crie sua Conta Grátis</h2>
                            <p className="text-slate-600 text-xs sm:text-sm mb-5 sm:mb-6">Insira seus dados para começar sua planilha individual.</p>

                            {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">⚠️ {error}</div>}
                            {success && <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-700 rounded-xl text-xs font-semibold">✓ Conta criada com sucesso! Redirecionando...</div>}

                            <form onSubmit={handleRegister} className="space-y-3.5 sm:space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">Nome Completo</label>
                                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-base sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]" required />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">E-mail do Atleta</label>
                                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ex: seu@email.com" className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-base sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]" required />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">Senha de Acesso</label>
                                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Crie uma senha forte" className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-base sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]" required />
                                </div>

                                <button type="submit" disabled={loading || success} className="w-full bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold font-['Outfit'] py-3.5 px-6 rounded-xl transition flex items-center justify-center gap-2 shadow-md mt-2">
                                    {loading ? <span className="animate-spin mr-2">⟳</span> : <><span className="font-bold">Registrar na Plataforma</span><ArrowRight className="w-4 h-4" /></>}
                                </button>
                            </form>
                        </div>

                        <div className="mt-8 pt-6 border-t border-slate-200 text-xs text-slate-600">
                            Já possui uma conta ativa? <button type="button" onClick={onNavigateToLogin} className="text-[#C2410C] font-bold hover:underline">Faça o login aqui</button>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
