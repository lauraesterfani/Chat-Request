'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../../context/AuthContext';
import { Loader2, ChevronLeft, Star, Send, CheckCircle2 } from 'lucide-react';
import RequestChat from '../../../../../components/RequestChat';
import RequestTimeline from '../../../../../components/RequestTimeline';
import RequestDocument from '../../../../../components/RequestDocument';
import type { DocumentInfo } from '../../../../../components/RequestDocument';

// ─────────────────────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────────────────────

interface SatisfactionData {
  id?: number | string;
  rating: number;
  comment?: string | null;
  created_at?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Card de Pesquisa de Satisfação
// ─────────────────────────────────────────────────────────────────────────────

function SatisfactionCard({ requestId, token }: { requestId: string; token: string | null }) {
  // undefined = ainda carregando; null = não respondeu; SatisfactionData = já respondeu
  const [existing, setExisting] = useState<SatisfactionData | null | undefined>(undefined);
  const [hovered, setHovered] = useState(0);
  const [selected, setSelected] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    fetch(`/api/requests/${requestId}/satisfaction`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SatisfactionData | null) => {
        setExisting(data ?? null);
        if (data?.rating) {
          setSelected(data.rating);
          setComment(data.comment ?? '');
          setSubmitted(true);
        }
      })
      .catch(() => setExisting(null));
  }, [requestId, token]);

  const handleSubmit = async () => {
    if (!selected || !token) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/requests/${requestId}/satisfaction`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: selected, comment: comment.trim() || undefined }),
      });
      if (!res.ok) throw new Error('Erro ao enviar avaliação.');
      setSubmitted(true);
    } catch (err: any) {
      setError(err?.message ?? 'Erro ao enviar avaliação.');
    } finally {
      setSubmitting(false);
    }
  };

  // Aguarda confirmação do GET antes de renderizar
  if (existing === undefined) return null;

  const starLabels = ['', 'Péssimo', 'Ruim', 'Regular', 'Bom', 'Excelente'];
  const active = hovered || selected;

  return (
    <section className="mt-8">
      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 ml-1">
        Pesquisa de Satisfação
      </h3>

      <div className="bg-white border border-emerald-100 rounded-2xl p-6 shadow-sm">
        {submitted ? (
          <div className="flex flex-col items-center gap-3 py-4">
            <CheckCircle2 size={40} className="text-emerald-600" />
            <p className="text-emerald-800 font-semibold text-sm">
              Obrigado pelo seu feedback!
            </p>
            {selected > 0 && (
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    size={20}
                    className={s <= selected ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-600 mb-4 text-center">
              Como você avalia o atendimento deste requerimento?
            </p>

            {/* Estrelas clicáveis */}
            <div
              className="flex justify-center gap-2 mb-2"
              onMouseLeave={() => setHovered(0)}
            >
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-label={`${s} estrela${s > 1 ? 's' : ''} – ${starLabels[s]}`}
                  onClick={() => setSelected(s)}
                  onMouseEnter={() => setHovered(s)}
                  className="transition-transform hover:scale-110 focus:outline-none"
                >
                  <Star
                    size={32}
                    className={
                      s <= active
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-gray-300 fill-gray-100'
                    }
                  />
                </button>
              ))}
            </div>

            {active > 0 && (
              <p className="text-center text-xs font-semibold text-amber-600 mb-4">
                {starLabels[active]}
              </p>
            )}

            {/* Comentário opcional */}
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 1000))}
              placeholder="Comentário opcional (máx. 1000 caracteres)"
              rows={3}
              className="w-full rounded-xl border border-gray-200 p-3 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 resize-none"
            />
            <p className="text-right text-[10px] text-gray-400 mt-1 mb-3">
              {comment.length}/1000
            </p>

            {error && (
              <p className="text-sm text-red-500 text-center mb-3">{error}</p>
            )}

            <button
              type="button"
              disabled={!selected || submitting}
              onClick={handleSubmit}
              className="w-full flex items-center justify-center gap-2 bg-[#004d40] hover:bg-[#108542] disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-xl py-2.5 text-sm font-bold transition"
            >
              {submitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Send size={16} />
              )}
              {submitting ? 'Enviando...' : 'Enviar Avaliação'}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Página Principal
// ─────────────────────────────────────────────────────────────────────────────

export default function RequestViewPage() {
  const { token, isLoading: authLoading } = useAuth();
  const params = useParams();
  const router = useRouter();
  const [request, setRequest] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const statusColors: any = {
    pending: "bg-blue-100 text-blue-700 border-blue-200",
    analyzing: "bg-amber-100 text-amber-700 border-amber-200",
    completed: "bg-emerald-100 text-emerald-700 border-emerald-200",
    canceled: "bg-red-50 text-red-600 border-red-100",
  };

  const statusLabels: any = {
    pending: "Pendente",
    analyzing: "Em Análise",
    completed: "Deferido",
    canceled: "Indeferido",
  };

  useEffect(() => {
    if (authLoading) return;

    const controller = new AbortController();
    const fetchRequest = async () => {
      const requestId = Array.isArray(params.id) ? params.id[0] : params.id;
      const authToken = token ?? sessionStorage.getItem('jwt_token');

      if (!requestId) {
        setLoadError('Identificador do requerimento inválido.');
        setLoading(false);
        return;
      }

      if (!authToken) {
        router.replace('/login');
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`/api/requests/${requestId}`, {
          headers: { 'Authorization': `Bearer ${authToken}` },
          signal: controller.signal,
        });
        if (!response.ok) {
          setLoadError(response.status === 403
            ? 'Você não tem permissão para visualizar este requerimento.'
            : 'Não foi possível carregar o requerimento.');
          return;
        }
        const data = await response.json();
        setRequest(data);
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error('Erro ao carregar requerimento', err);
          setLoadError('Erro de conexão ao carregar o requerimento.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void fetchRequest();
    return () => controller.abort();
  }, [authLoading, params.id, router, token]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
        <p className="text-slate-500 animate-pulse font-medium text-sm">Carregando detalhes...</p>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8]">
        <div className="text-center">
          <p className="text-gray-500 font-medium">{loadError || 'Requerimento não encontrado.'}</p>
          <button onClick={() => router.back()} className="mt-4 text-emerald-700 font-bold hover:underline">Voltar</button>
        </div>
      </div>
    );
  }

  const isFinished = request.status === 'completed' || request.status === 'canceled';

  return (
    <div className="min-h-screen bg-[#F4F6F8] py-10 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-3xl shadow-sm overflow-hidden border border-gray-100">

        {/* Header Verde Petróleo */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 bg-[#004d40] p-4 text-white sm:gap-4 sm:p-6">
          <button onClick={() => router.back()} className="p-2 hover:bg-white/10 rounded-full transition">
            <ChevronLeft size={24} />
          </button>
          <h1 className="min-w-0 break-words px-1 text-center text-base font-bold leading-tight sm:px-4 sm:text-xl">{request.type?.name || request.subject}</h1>
          <span className={`max-w-24 rounded-full border px-2 py-1 text-center text-[9px] font-black uppercase tracking-wide sm:max-w-none sm:px-4 sm:text-[10px] sm:tracking-widest ${statusColors[request.status] || 'bg-gray-100'}`}>
            {statusLabels[request.status] || request.status}
          </span>
        </div>

        <div className="p-8 grid grid-cols-1 md:grid-cols-3 gap-8">

          {/* Conteúdo Principal */}
          <div className="md:col-span-2 space-y-8">
            <section>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 ml-1">Descrição do Requerimento</h3>
              <div className="bg-gray-50 p-6 rounded-2xl text-gray-700 border border-gray-100 leading-relaxed text-sm">
                {request.description || "Nenhuma descrição fornecida."}
              </div>
            </section>

            {/* Observação da Coordenação (Se houver) */}
            {request.observation && (
              <section>
                <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-3 ml-1">Resposta da Coordenação</h3>
                <div className="bg-emerald-50/50 p-6 rounded-2xl text-gray-700 border border-emerald-100 leading-relaxed text-sm italic">
                  {request.observation}
                </div>
              </section>
            )}

            <section>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4 ml-1">Documentos Anexados</h3>
              {request.documents?.length > 0 ? (
                <div className="grid grid-cols-1 gap-4">
                  {request.documents.map((doc: DocumentInfo) => <RequestDocument key={doc.id} requestId={String(params.id)} document={doc} />)}
                </div>
              ) : (
                <p className="text-sm text-gray-400 italic ml-1">Nenhum anexo encontrado.</p>
              )}
            </section>

            <RequestChat requestId={String(params.id)} status={request.status} />
            <RequestTimeline requestId={String(params.id)} />

            {/* Pesquisa de Satisfação – exibida apenas em requerimentos finalizados */}
            {isFinished && (
              <SatisfactionCard requestId={String(params.id)} token={token} />
            )}
          </div>

          {/* Sidebar Lateral */}
          <div className="space-y-6">
            <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
              <h3 className="text-[10px] font-black text-gray-400 uppercase mb-4 tracking-widest">Meus Dados</h3>
              <div className="space-y-1">
                <p className="text-sm font-bold text-gray-800">{request.user?.name}</p>
                <p className="text-xs text-gray-500 truncate mb-4">{request.user?.email}</p>
              </div>
              <div className="text-xs text-gray-600 space-y-3 border-t border-gray-200 pt-4 mt-2">
                <p><strong>Matrícula:</strong> {request.user?.matricula || "---"}</p>
                <p><strong>Curso:</strong> {request.user?.course?.name || "---"}</p>
              </div>
            </div>

            <div className="bg-emerald-50/30 p-6 rounded-2xl border border-emerald-100 shadow-sm text-center">
              <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Protocolo</p>
              <p className="text-lg font-mono font-bold text-emerald-900 mt-1">
                {request.protocol || `#${request.id.substring(0, 8)}`}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
