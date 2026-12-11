import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ClipboardList, FileCheck2, MessageSquareText } from "lucide-react";

const steps = [
  { number: "1", title: "Encontre o serviço", text: "Consulte as orientações publicadas e veja quais informações podem ser solicitadas.", icon: ClipboardList },
  { number: "2", title: "Converse com o assistente", text: "Entre com sua conta institucional e siga o formulário guiado para preparar o requerimento.", icon: MessageSquareText },
  { number: "3", title: "Acompanhe o pedido", text: "Consulte o histórico, os documentos enviados, as mensagens e a etapa atual do atendimento.", icon: FileCheck2 },
];

export default function ComoFuncionaPage() {
  return (
    <main id="conteudo-principal" tabIndex={-1} className="min-h-screen bg-[#F7F7F1] text-[#28372F]">
      <header className="border-b border-[#D9E2DA] bg-white">
        <div className="mx-auto flex min-h-[72px] max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-3 font-bold text-[#28372F]">
            <Image src="/mascote-chat-request.png" alt="" width={40} height={40} />
            <span>Chat Request</span>
          </Link>
          <nav aria-label="Navegação principal" className="flex items-center gap-5 text-sm font-semibold">
            <Link href="/servicos" className="text-[#52635A] hover:text-[#0B4A39]">Serviços</Link>
            <Link href="/login" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#0B4A39] px-4 text-white hover:bg-[#247451]">Acessar conta <ArrowRight size={16} /></Link>
          </nav>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="max-w-3xl">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Um caminho claro para cada requerimento.</h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-[#52635A]">O Chat Request reúne a solicitação e o acompanhamento em um só lugar, desde a escolha do serviço até as respostas da equipe.</p>
        </div>
        <ol className="relative mt-12 grid gap-8 border-l border-[#B8CBBE] pl-7 sm:mt-16 sm:grid-cols-3 sm:border-l-0 sm:border-t sm:pl-0">
          {steps.map(({ number, title, text, icon: Icon }) => (
            <li key={number} className="relative rounded-xl border border-[#D9E2DA] bg-white p-6 shadow-sm sm:-mt-px sm:rounded-t-none sm:border-x-0 sm:border-b-0 sm:pt-8">
              <span className="absolute -left-[36px] top-6 grid h-4 w-4 place-items-center rounded-full border-4 border-[#F7F7F1] bg-[#247451] sm:left-0 sm:top-[-9px]" aria-hidden="true" />
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-lg bg-[#E8EFE6] text-[#0B4A39]"><Icon size={21} aria-hidden="true" /></div>
              <p className="text-xs font-semibold text-[#52635A]">Etapa {number}</p>
              <h2 className="mt-2 text-xl font-semibold">{title}</h2>
              <p className="mt-3 text-sm leading-6 text-[#52635A]">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12 flex flex-wrap gap-3">
          <Link href="/servicos" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0B4A39] px-5 text-sm font-semibold text-white hover:bg-[#247451]">Consultar serviços <ArrowRight size={17} /></Link>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-lg border border-[#B8CBBE] px-5 text-sm font-semibold text-[#0B4A39] hover:bg-[#E8EFE6]">Voltar ao início</Link>
        </div>
      </section>
    </main>
  );
}
