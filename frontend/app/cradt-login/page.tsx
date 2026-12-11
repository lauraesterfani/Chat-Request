'use client';

import { useState } from 'react';
import Image from "next/image";
import { useAuth } from '../context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

// Ícone de Carregamento
const LoaderCircle = (props: React.SVGProps<SVGSVGElement>) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="animate-spin">
    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
  </svg>
);

export default function CradtLoginPage() {
  const { setToken } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

 const handleLogin = async (e: React.FormEvent) => {
  e.preventDefault();
  setError('');
  setLoading(true);

  try {
    const response = await fetch('/api/login/staff', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Credenciais inválidas.');
    }

    // Se o backend mandou redirecionar para reset
    if (data.redirect) {
      // salva token antes de redirecionar
      setToken(data.token);
      sessionStorage.setItem("jwt_token", data.token);
      router.push(data.redirect);
      return;
    }

    // Bloqueia alunos nesta tela
    if (data.user.role === 'student') {
      setError('Acesso negado. Alunos devem utilizar o Portal do Estudante.');
      setLoading(false);
      return;
    }

    // Salva token
    setToken(data.token);
    sessionStorage.setItem("jwt_token", data.token);

    // Redireciona conforme perfil
    if (data.user.role === 'admin' || data.user.role === 'staff') {
      router.push('/dashboard/admin');
    } else if (data.user.role === 'coordenacao') {
      router.push('/dashboard/coordenacao');
    } else {
      setError('Perfil não reconhecido.');
    }

  } catch (err: any) {
    setError(err.message || 'Ocorreu um erro ao tentar entrar.');
  } finally {
    setLoading(false);
  }
};


  return (
    <main id="conteudo-principal" tabIndex={-1} className="auth-page min-h-screen w-full flex bg-[#fcfcfc] font-sans overflow-hidden">

      {/* LADO ESQUERDO: DESTAQUE INSTITUCIONAL */}
<div className="login-brand-panel hidden lg:flex lg:w-[55%] relative flex-col justify-center items-center p-12 overflow-hidden">

  <div className="relative z-10 flex flex-col items-center text-center max-w-2xl animate-fade-in-up">
    <div className="w-80 h-80 relative mb-8 transform hover:scale-105 transition-transform duration-500">
      <Image
        src="/mascote.png"
        alt="Mascote Estudante"
        fill
        sizes="(min-width: 1024px) 320px, 1px"
        className="object-contain"
        priority
      />
    </div>

    <div>
      <h1 className="text-5xl font-semibold text-white mb-6 leading-tight">
        Atendimento acadêmico <br />
        <span className="text-emerald-100">com clareza.</span>
      </h1>

      <p className="text-emerald-50/90 text-lg leading-relaxed">
        Bem-vindo ao Sistema CRADT. Utilize suas credenciais institucionais para
        gerenciar requerimentos, analisar processos e comunicar-se com os
        discentes.
      </p>
    </div>
  </div>
</div>


      {/* LADO DIREITO: FORMULÁRIO DE LOGIN */}
      <div className="w-full lg:w-[45%] bg-white flex flex-col justify-center items-center px-8 md:px-16 lg:px-24 relative">
        <button
          onClick={() => router.push("/")}
          className="absolute top-8 left-8 hidden min-h-11 text-slate-600 hover:text-slate-900 transition-colors items-center gap-2 lg:flex"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Voltar para Início
        </button>


        <Link href="/" className="absolute top-8 left-8 inline-flex min-h-11 items-center text-slate-600 hover:text-slate-900 transition-colors lg:hidden">
          Voltar
        </Link>

        <div className="w-full max-w-sm">

          <div className="mb-10">
            <div className="flex items-center gap-3 mb-6">
              
              <Image src="/mascote-chat-request.png" alt="" width={40} height={40} className="mascot-float" />
              <span className="text-xl font-bold text-[#0f172a] tracking-tight">Chat Request</span>
            </div>

            <h1 className="text-2xl font-bold text-[#0f172a]">Acesso Administrativo</h1>
            <p className="text-slate-500 mt-2">Insira suas credenciais para continuar.</p>
          </div>

          {error && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 shadow-sm">
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">

            <div>
              <label htmlFor="staff-email" className="block text-sm font-semibold text-slate-700 mb-1.5">E-mail Institucional</label>
              <input
                id="staff-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:border-[#108542] focus:ring-2 focus:ring-emerald-100 outline-none transition-all text-slate-800 placeholder:text-slate-400"
                required
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label htmlFor="staff-password" className="block text-sm font-semibold text-slate-700">Senha</label>
              </div>
              <input
                id="staff-password"
                name="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:border-[#108542] focus:ring-2 focus:ring-emerald-100 outline-none transition-all text-slate-800 placeholder:text-slate-400"
                placeholder="••••••••"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#15803d] text-white font-bold py-3.5 rounded-xl hover:bg-green-800 transition-all shadow-lg shadow-slate-900/20 active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed mt-2 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <LoaderCircle className="w-5 h-5" />
                  Autenticando...
                </>
              ) : (
                "Acessar Painel"
              )}
            </button>

          </form>

          <div className="mt-8 pt-8 border-t border-slate-100 text-center">
            <p className="text-sm text-slate-600">
              Problemas com acesso? Contate o suporte técnico.
            </p>
          </div>

        </div>
      </div>
    </main>
  );
}
