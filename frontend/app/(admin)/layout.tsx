"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ClipboardList, FilePlus2, LogOut } from "lucide-react";

export default function AdminDashboardPage() {
  const router = useRouter();

  const handleLogout = () => {
    sessionStorage.removeItem("jwt_token");
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[#F7F7F1] font-sans text-[#28372F]">
      
      {/* Cabeçalho Admin Padronizado */}
      <header className="sticky top-0 z-10 border-b border-[#d9e2da] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
           <div className="flex items-center gap-3">
              <Image src="/mascote-chat-request.png" alt="" width={40} height={40} />
              <div>
                <h1 className="text-lg font-bold text-[#28372F]">Chat Request</h1>
                <p className="text-xs text-[#52635A] font-medium">Administração Acadêmica</p>
              </div>
           </div>
           
           {/* Botão de Logout Minimalista (Apenas a Seta como símbolo) */}
           <button 
             onClick={handleLogout} 
             className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#d9e2da] px-3 text-sm font-semibold text-[#52635A] hover:bg-[#f7f7f1] hover:text-[#28372F] transition-all duration-200 active:scale-95"
             title="Sair do Sistema"
           >
             <LogOut className="h-4 w-4" />
             Sair
           </button>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="max-w-6xl mx-auto p-8">
        <div className="mb-8">
          <h2 className="text-3xl font-semibold tracking-tight text-[#28372F]">Visão geral</h2>
          <p className="mt-2 text-[#52635A]">Escolha uma área para acompanhar os requerimentos.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

          {/* Card: Visualizar Requerimentos */}
          <Link
            href="/requests" 
            className="group bg-white p-6 rounded-2xl border border-[#d9e2da] shadow-sm hover:shadow-lg hover:border-[#9bb8a4] transition-all cursor-pointer relative overflow-hidden"
          >
            <div className="relative z-10">
                <div className="w-11 h-11 bg-[#e8efe6] text-[#0b4a39] rounded-xl flex items-center justify-center mb-4">
                  <ClipboardList size={22} />
                </div>
                <h3 className="text-lg font-bold text-gray-800 group-hover:text-green-700 transition-colors">Requerimentos</h3>
                <p className="text-sm text-gray-500 mt-2">
                  Visualize, analise e defira as solicitações dos alunos.
                </p>
            </div>
          </Link>

          {/* Card: Abrir Chamado */}
          <Link
            href="/requests/new"
            className="group bg-white p-6 rounded-2xl border border-[#d9e2da] shadow-sm hover:shadow-lg hover:border-[#9bb8a4] transition-all cursor-pointer relative overflow-hidden"
          >
             <div className="relative z-10">
                <div className="w-11 h-11 bg-[#e8efe6] text-[#0b4a39] rounded-xl flex items-center justify-center mb-4">
                  <FilePlus2 size={22} />
                </div>
                <h3 className="text-lg font-bold text-gray-800 group-hover:text-yellow-700 transition-colors">Abrir Chamado</h3>
                <p className="text-sm text-gray-500 mt-2">
                  Criar um requerimento manualmente para um aluno.
                </p>
             </div>
          </Link>

        </div>
      </main>
    </div>
  );
}
