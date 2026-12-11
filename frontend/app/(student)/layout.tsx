"use client";

import { useAuth } from "../context/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HelpCircle, X, MessageSquare, FileText, CheckCircle, LogOut, ChevronDown, ShieldCheck, BookOpen, ArrowLeft } from "lucide-react";
import NotificationBell from "../../components/NotificationBell";
import Image from "next/image";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const previousPathRef = useRef<string | null>(null);

  useEffect(() => {
    const currentPath = pathname;
    return () => { previousPathRef.current = currentPath; };
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const administrativeRoles = ["admin", "staff", "cradt"];
  const isAdministrativeRole = administrativeRoles.includes(user?.role ?? "");
  const canManageSectorTemplates = pathname === "/dashboard/admin/response-templates" && user?.role === "coordenacao";
  const isTeamPath = pathname.startsWith("/dashboard/");
  const isAdminOnlyPath =
    pathname === "/dashboard/admin" ||
    pathname.startsWith("/dashboard/admin/");
  const isAdminLayout = isAdministrativeRole;

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated || !user) {
      router.replace(isTeamPath ? "/cradt-login" : "/login");
      return;
    }

    if (user.must_change_password) {
      router.replace('/change-password');
      return;
    }

    if (isAdminOnlyPath && !isAdministrativeRole && !canManageSectorTemplates) {
      router.replace("/me");
    }
  }, [canManageSectorTemplates, isAdminOnlyPath, isAdministrativeRole, isAuthenticated, isLoading, isTeamPath, router, user]);

  const handleLogoutClick = () => {
    logout();
    if (isAdministrativeRole) {
      router.push("/cradt-login"); // 🔹 Admin/Staff → login administrativo
    } else {
      router.push("/login"); // 🔹 Aluno → login usuário
    }
  };

  const handleBackClick = () => {
    if (previousPathRef.current) router.back();
    else router.push(user?.role === "coordenacao" ? "/dashboard/coordenacao" : isAdministrativeRole ? "/dashboard/admin" : "/me");
  };

  if (isLoading) {
    return <main id="conteudo-principal" tabIndex={-1} className="flex min-h-[45vh] items-center justify-center px-5 text-center text-sm text-slate-600" role="status">Verificando seu acesso…</main>;
  }

  if (!isAuthenticated || !user) {
    const loginHref = isTeamPath ? "/cradt-login" : "/login";
    return <main id="conteudo-principal" tabIndex={-1} className="flex min-h-[45vh] items-center justify-center px-5 text-center">
      <div className="max-w-md rounded-2xl border border-[#D9E2DA] bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-[#28372F]">Entre para continuar</h1>
        <p className="mt-2 text-sm leading-6 text-[#52635A]">Esta área é acessível somente após entrar com uma conta autorizada.</p>
        <Link href={loginHref} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B4A39] px-5 text-sm font-semibold text-white hover:bg-[#247451]">Ir para o acesso</Link>
      </div>
    </main>;
  }

  return (
    <div className="app-shell min-h-screen antialiased font-sans text-slate-800">

      {/* 🔹 NAVBAR CONDICIONAL */}
      <header
        className="app-header flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-8"
      >
        {/* Logo / Título */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
        <Link href={isAdminLayout ? "/dashboard/admin" : "/me"} className="app-brand shrink-0 hover:opacity-90 transition-opacity">
          <Image src="/mascote-chat-request.png" alt="" width={38} height={38} priority />
          <span className="grid leading-tight"><strong>{isAdminLayout ? "Chat Request" : "Chat Request"}</strong>{isAdminLayout && <span className="text-xs font-normal text-emerald-100">Painel Administrativo</span>}</span>
        </Link>
        {!(["/me", "/dashboard/admin", "/dashboard/coordenacao"].includes(pathname)) && <button type="button" onClick={handleBackClick} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg border border-white/25 px-2 text-sm font-semibold text-white hover:bg-white/10 sm:gap-2 sm:px-3" aria-label="Voltar à página anterior">
          <ArrowLeft size={17} aria-hidden="true" /><span className="hidden sm:inline">Voltar</span>
        </button>}
        </div>

        {isAuthenticated && user && (
          <div className="flex min-w-0 items-center gap-1 sm:gap-4">
            <NotificationBell />
            {/* ❓ BOTÃO DE AJUDA (somente aluno) */}
            {!isAdminLayout && (
              <button
                aria-label="Abrir orientações de uso"
                onClick={() => setIsHelpOpen(true)}
                className="p-2 text-slate-400 hover:text-white transition-colors"
                title="Como usar o sistema"
              >
                <HelpCircle size={22} strokeWidth={1.5} />
              </button>
            )}

            {/* Menu do Usuário */}
            <div className="relative" ref={dropdownRef}>
              <button
                aria-label="Abrir menu da conta"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="flex min-h-11 min-w-0 max-w-[6rem] items-center gap-1 rounded-lg px-1 font-semibold text-sm text-white hover:bg-white/10 sm:max-w-none sm:gap-2 sm:px-3 group"
              >
                {/* Nome do usuário: branco se admin/staff ou rota /request, verde se aluno */}
                <span className="max-w-14 truncate text-white sm:max-w-48" title={user.name}>{user.name.split(" ")[0]}</span>
                <ChevronDown
                  size={20}
                  className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`}
                />
              </button>

              {open && (
                /* 🔹 Dropdown Ultra Compacto e Centralizado embaixo do Nome */
                <div className="absolute left-1/2 -translate-x-1/2 mt-2 bg-white border border-slate-100 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.08)] p-1.5 z-50 animate-in fade-in zoom-in-95 duration-200 flex items-center justify-center min-w-[50px]">
                  
                  {/* 🔹 Botão de Sair Menor e Vermelho */}
                  <button
                    onClick={handleLogoutClick}
                    className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-slate-700 hover:bg-emerald-50 transition-all duration-200"
                    title="Sair do sistema"
                   >
                   <LogOut size={18} />
                   Sair
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* 🔹 CONTEÚDO */}
      <main id="conteudo-principal" tabIndex={-1} className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>

      {/* 🔹 MODAL DE AJUDA (somente aluno) */}
      {!isAdminLayout && isHelpOpen && (
        <div className="fixed inset-0 z-[100] bg-white/60 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in duration-300">
          <div className="max-w-xs w-full text-center">
            <button
              aria-label="Fechar orientações"
              onClick={() => setIsHelpOpen(false)}
              className="absolute top-10 right-10 text-slate-400 hover:text-black transition-colors"
            >
              <X size={24} strokeWidth={1.5} />
            </button>

            <h3 className="text-xl font-bold tracking-tighter mb-4 text-slate-800">Como funciona?</h3>

            <div className="space-y-6 text-left mb-10">
              <div className="flex gap-4">
                <MessageSquare className="text-green-600 shrink-0" size={18} />
                <p className="text-[13px] text-slate-700 leading-relaxed font-bold">Escolha entre abrir um novo pedido ou consultar seu histórico.</p>
              </div>
              <div className="flex gap-4">
                <FileText className="text-green-600 shrink-0" size={18} />
                <p className="text-[13px] text-slate-700 leading-relaxed font-bold">Siga os passos da conversa. Eu vou te guiar em cada etapa.</p>
              </div>
              <div className="flex gap-4">
                <CheckCircle className="text-green-600 shrink-0" size={18} />
                <p className="text-[13px] text-slate-700 leading-relaxed font-bold">Se o sistema pedir, anexe o comprovante pelo ícone de clipe.</p>
              </div>
            </div>

            {user?.role === "student" && (
              <Link
                href="/knowledge"
                onClick={() => setIsHelpOpen(false)}
                className="mb-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              >
                <BookOpen size={18} aria-hidden="true" />
                Ver orientações para estudantes
              </Link>
            )}

            <Link
              href="/requests/privacidade"
              onClick={() => setIsHelpOpen(false)}
              className="mb-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              <ShieldCheck size={18} aria-hidden="true" />
              Privacidade e solicitações sobre seus dados
            </Link>

            <button
              onClick={() => setIsHelpOpen(false)}
              className="w-full py-4 bg-slate-900 text-white font-bold text-[11px] tracking-[0.2em] uppercase rounded-2xl shadow-xl active:scale-95 transition-all"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
