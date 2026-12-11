'use client';

import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Send, XCircle, Loader2, FilePlus2, ClipboardList, CheckCircle2 } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const API_BASE = '/api';
type Option = { label: string; action: string; value?: unknown; icon?: React.ReactNode };
type FormField = { key: string; label: string; type: string; required?: boolean; instruction?: string; options?: string[]; max_length?: number; max_items?: number; visible_if?: { all?: { field: string; operator: string; value?: unknown }[]; any?: { field: string; operator: string; value?: unknown }[] } };
type RequestType = { id: string; name: string; requires_document?: boolean; document_instructions?: string | null };
type Enrollment = { id: string; enrollment: string; course_name?: string | null };
type Message = { id: string | number; role: 'bot' | 'user'; text: React.ReactNode; options?: Option[]; items?: { id: string; subject: string; status: string }[]; review?: { label: string; value: string }[] };

async function responseData(response: Response) {
  const raw = await response.text();
  let data: any = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = {}; }
  if (!response.ok) {
    const validation = data.errors ? Object.values(data.errors).flat().join(' ') : '';
    throw Object.assign(new Error(data.message || data.error || validation || (raw && !raw.trim().startsWith('<') ? raw.slice(0, 300) : `Não foi possível concluir (HTTP ${response.status}).`)), { status: response.status, data });
  }
  return data;
}

function isVisible(field: FormField, answers: Record<string, unknown>) {
  if (!field.visible_if) return true;
  const rules = field.visible_if.all ?? field.visible_if.any ?? [];
  const matches = rules.map((rule) => {
    const value = answers[rule.field];
    if (rule.operator === 'present') return value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);
    if (rule.operator === 'in') return Array.isArray(rule.value) && rule.value.includes(value);
    return value === rule.value;
  });
  return field.visible_if.all ? matches.every(Boolean) : matches.some(Boolean);
}

export default function GuidedChatPage() {
  const router = useRouter();
  const { token, user } = useAuth();
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'idle' | 'select_type' | 'select_enrollment' | 'description' | 'form_field' | 'waiting_file' | 'review'>('idle');
  const [inputValue, setInputValue] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [documents, setDocuments] = useState<{ id: string; name: string }[]>([]);
  const [types, setTypes] = useState<RequestType[]>([]);
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [fieldIndex, setFieldIndex] = useState(0);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<RequestType | null>(null);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);
  const [pendingSubmission, setPendingSubmission] = useState<any>(null);
  const [flowReady, setFlowReady] = useState(false);

  const initialOptions: Option[] = [
    { label: 'Novo Requerimento', action: 'start_flow', icon: <FilePlus2 size={16} /> },
    { label: 'Meus Pedidos', action: 'view_requests', icon: <ClipboardList size={16} /> },
  ];

  useEffect(() => {
    if (!user) return;
    let hasConversation = false;
    const saved = sessionStorage.getItem('guided_chat_messages');
    if (saved) {
      try {
        const restored = JSON.parse(saved) as Message[];
        if (restored.length) {
          if (!restored[0].text) restored[0].text = `Olá, ${user.name.split(' ')[0]}! Sou o assistente virtual. Como posso ajudar você hoje?`;
          setMessages(restored);
          hasConversation = true;
        }
      } catch { sessionStorage.removeItem('guided_chat_messages'); }
    }
    const savedFlow = sessionStorage.getItem('guided_chat_flow');
    if (savedFlow) {
      try {
        const flow = JSON.parse(savedFlow);
        setStep(flow.step === 'subject' ? 'description' : flow.step ?? 'idle'); setAnswers(flow.answers ?? {}); setFormFields(flow.formFields ?? []); setFieldIndex(flow.fieldIndex ?? 0);
        setEnrollments(flow.enrollments ?? []); setEnrollmentId(flow.enrollmentId ?? null); setSelectedType(flow.selectedType ?? null);
        setVersionId(flow.versionId ?? null); setDraftId(flow.draftId ?? null); setDocuments(flow.documents ?? []);
        setDuplicateAcknowledged(flow.duplicateAcknowledged ?? false); setPendingSubmission(flow.pendingSubmission ?? null);
        setTypes(flow.types ?? []);
      } catch { sessionStorage.removeItem('guided_chat_flow'); }
    }
    setFlowReady(true);
    if (!hasConversation) setMessages([{ id: 'init', role: 'bot', text: `Olá, ${user.name.split(' ')[0]}! Sou o assistente virtual. Como posso ajudar você hoje?`, options: initialOptions }]);
  // Initial greeting only; do not reset the chat on unrelated renders.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    const serializable = messages.map((message) => ({ ...message, text: typeof message.text === 'string' ? message.text : '', options: message.options?.map(({ label, action, value }) => ({ label, action, value })) }));
    if (messages.length) sessionStorage.setItem('guided_chat_messages', JSON.stringify(serializable));
  }, [messages]);
  useEffect(() => {
    if (!flowReady) return;
    sessionStorage.setItem('guided_chat_flow', JSON.stringify({ step, answers, formFields, fieldIndex, enrollments, enrollmentId, selectedType, versionId, draftId, documents, duplicateAcknowledged, pendingSubmission, types }));
  }, [flowReady, step, answers, formFields, fieldIndex, enrollments, enrollmentId, selectedType, versionId, draftId, documents, duplicateAcknowledged, pendingSubmission, types]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

  const bot = (text: React.ReactNode, options?: Option[]) => setMessages((previous) => [...previous, { id: Date.now() + Math.random(), role: 'bot', text, options }]);
  const userMessage = (text: string) => setMessages((previous) => [...previous, { id: Date.now() + Math.random(), role: 'user', text }]);
  const resetFlow = () => {
    setStep('idle'); setFiles([]); setDocuments([]); setAnswers({}); setFormFields([]); setSelectedType(null); setVersionId(null); setEnrollmentId(null); setDraftId(null); setDuplicateAcknowledged(false); setPendingSubmission(null); sessionStorage.removeItem('guided_chat_flow');
  };
  const cancelFlow = () => { resetFlow(); bot('Tudo bem, cancelei o preenchimento. Sua conversa continua por aqui.', initialOptions); };

  const askNextField = (startIndex = 0, currentAnswers = answers) => {
    let index = startIndex;
    while (index < formFields.length && (['subject', 'description'].includes(formFields[index].key) || !isVisible(formFields[index], currentAnswers))) index++;
    setFieldIndex(index);
    if (index < formFields.length) {
      const field = formFields[index];
      const requiredText = field.required ? ' (obrigatório)' : ' (opcional; você pode pular)';
      const opts: Option[] = [];
      if (!field.required) opts.push({ label: 'Pular', action: 'skip_field' });
      if (field.type === 'boolean') opts.push({ label: 'Sim', action: 'field_value', value: true }, { label: 'Não', action: 'field_value', value: false });
      if (field.type === 'single_select') field.options?.forEach((value) => opts.push({ label: value, action: 'field_value', value }));
      if (field.type === 'multi_select') field.options?.forEach((value) => opts.push({ label: `${Array.isArray(currentAnswers[field.key]) && (currentAnswers[field.key] as unknown[]).includes(value) ? '✓ ' : ''}${value}`, action: 'toggle_multi', value }));
      if (field.type === 'multi_select') opts.push({ label: 'Continuar', action: 'continue_multi' });
      setStep('form_field');
      bot(`${field.label}${requiredText}${field.instruction ? `\n${field.instruction}` : ''}${field.type === 'subjects' ? '\nDigite um assunto por linha.' : ''}`, opts);
    } else if (selectedType?.requires_document && documents.length === 0) {
      setStep('waiting_file');
      bot(`Agora, anexe o documento solicitado: ${selectedType.document_instructions || 'documento comprobatório'}. Aceitamos PDF, JPG ou PNG, até 10 MB por arquivo.`, [{ label: 'Selecionar documento', action: 'choose_file' }]);
    } else {
      setStep('review');
      bot('Confira o resumo abaixo. Se estiver tudo certo, confirme o envio.');
      setMessages((previous) => [...previous, { id: Date.now() + 0.01, role: 'bot', text: '', review: [
        { label: 'Serviço', value: selectedType?.name ?? '' },
        { label: 'Assunto', value: String(currentAnswers.subject ?? '') },
        { label: 'Descrição', value: String(currentAnswers.description ?? '') },
        ...(enrollments.find((item) => item.id === enrollmentId) ? [{ label: 'Matrícula', value: enrollments.find((item) => item.id === enrollmentId)!.enrollment }] : []),
        ...formFields.filter((field) => field.key !== 'subject' && field.key !== 'description' && currentAnswers[field.key] !== undefined).map((field) => ({ label: field.label, value: Array.isArray(currentAnswers[field.key]) ? (currentAnswers[field.key] as any[]).map((value) => typeof value === 'object' ? value.subject : value).join(', ') : String(currentAnswers[field.key]) })),
        ...documents.map((document) => ({ label: 'Anexo', value: document.name })),
      ], options: [{ label: 'Confirmar envio', action: 'confirm_request' }, { label: 'Cancelar', action: 'cancel_flow' }] }]);
    }
  };

  const beginType = async (type: RequestType, chosenEnrollmentId: string | null) => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/type-requests/${type.id}/form`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
      const data = await responseData(response);
      const fields = (data.schema?.fields ?? []) as FormField[];
      setSelectedType(type); setVersionId(data.version_id ?? null); setFormFields(fields); setEnrollmentId(chosenEnrollmentId); setAnswers({ subject: type.name });
      setStep('description');
      bot(`Certo, vou abrir “${type.name}”. Descreva o que você precisa; usarei o nome do serviço como assunto.`);
    } catch (error) { bot(`Não consegui carregar o formulário deste serviço: ${(error as Error).message}`, initialOptions); }
    finally { setLoading(false); }
  };

  const startFlow = async (option: Option) => {
    userMessage(option.label); setLoading(true);
    try {
      const [typeResponse, enrollmentResponse] = await Promise.all([
        fetch(`${API_BASE}/type-requests`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } }),
        fetch(`${API_BASE}/enrollments/active`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } }),
      ]);
      const typeData = await responseData(typeResponse); const enrollmentData = enrollmentResponse.ok ? await responseData(enrollmentResponse) : { enrollments: [] };
      const availableTypes: RequestType[] = Array.isArray(typeData) ? typeData : typeData.data ?? typeData.type_requests ?? [];
      const activeEnrollments: Enrollment[] = enrollmentData.enrollments ?? [];
      setTypes(availableTypes); setEnrollments(activeEnrollments);
      if (!availableTypes.length) { bot('No momento não há serviços disponíveis para abrir requerimento.', initialOptions); return; }
      const options = availableTypes.map((type) => ({ label: type.name, action: 'select_type', value: type.id }));
      setStep('select_type');
      bot('Claro! Qual serviço você precisa solicitar?', options);
      setPendingSubmission({ availableTypes, activeEnrollments });
    } catch (error) { bot(`Não consegui carregar os serviços: ${(error as Error).message}`, initialOptions); }
    finally { setLoading(false); }
  };

  const uploadSelectedFiles = async () => {
    if (!files.length) { bot('Selecione pelo menos um documento antes de continuar.'); return; }
    setLoading(true);
    try {
      const uploaded = [...documents];
      for (const file of files) {
        if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024) throw new Error('Use arquivos PDF, JPG ou PNG de até 10 MB.');
        const body = new FormData(); body.append('arquivo', file);
        const response = await fetch(`${API_BASE}/documents/upload`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, body });
        const data = await responseData(response); uploaded.push({ id: data.id, name: data.original_name ?? file.name });
      }
      setDocuments(uploaded); setFiles([]); userMessage(`${uploaded.length} documento(s) anexado(s)`);
      setStep('review');
      bot('Anexo recebido. Confira o resumo e confirme o envio.', [{ label: 'Ver resumo e confirmar', action: 'show_review' }]);
    } catch (error) { bot(`Não consegui anexar o documento: ${(error as Error).message}`, [{ label: 'Tentar novamente', action: 'choose_file' }]); }
    finally { setLoading(false); }
  };

  const submitRequest = async () => {
    if (loading || !selectedType) return;
    setLoading(true);
    try {
      const responses = Object.fromEntries(formFields.filter((field) => Object.prototype.hasOwnProperty.call(answers, field.key)).map((field) => [field.key, answers[field.key]]));
      const ids = documents.map((document) => document.id);
      let activeDraftId = draftId;
      if (!activeDraftId) {
        const draftResponse = await fetch(`${API_BASE}/drafts`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ type_request_id: selectedType.id, form_schema_version_id: versionId, responses: { ...responses, subject: answers.subject, description: answers.description }, document_ids: ids, enrollment_id: enrollmentId }) });
        const draft = await responseData(draftResponse); activeDraftId = draft.id; setDraftId(activeDraftId);
      }
      const idempotencyKey = `draft:${activeDraftId}`;
      const response = await fetch(`${API_BASE}/requests`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey }, body: JSON.stringify({ type_id: selectedType.id, subject: answers.subject, description: answers.description, enrollment_id: enrollmentId, form_schema_version_id: versionId, form_responses: responses, document_ids: ids, draft_id: activeDraftId, idempotency_key: idempotencyKey, duplicate_acknowledged: duplicateAcknowledged }) });
      const data = await responseData(response);
      if (data.duplicate_matches?.length) {
        setPendingSubmission({ duplicateMatches: data.duplicate_matches, mode: data.duplicate_mode });
        bot(`Encontramos ${data.duplicate_matches.length} requerimento(s) parecido(s). Confira antes de enviar novamente.`, [
          ...data.duplicate_matches.map((match: any) => ({ label: `Protocolo ${match.protocol} — abrir`, action: 'open_request', value: match.id })),
          ...(data.duplicate_mode === 'block' ? [] : [{ label: 'Entendi, continuar envio', action: 'acknowledge_duplicate' }]),
        ]);
        return;
      }
      if (data.id) {
        const detailResponse = await fetch(`${API_BASE}/requests/${data.id}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
        const detail = detailResponse.ok ? await responseData(detailResponse) : {};
        const request = detail.request ?? detail.data ?? detail;
        setMessages((previous) => [...previous, { id: Date.now(), role: 'bot', text: <span className="flex items-center gap-2"><CheckCircle2 size={18} className="text-emerald-700" />Requerimento enviado!{request.protocol ? ` Protocolo: ${request.protocol}.` : ''}</span> }, { id: Date.now() + 1, role: 'bot', text: 'Você pode acompanhar o andamento em Meus Pedidos.', items: [{ id: String(data.id), subject: String(answers.subject), status: 'Recebido' }], options: initialOptions }]);
      } else bot('Seu requerimento foi enviado com sucesso!', initialOptions);
      resetFlow();
    } catch (error: any) {
      if (error.status === 409 && error.data?.duplicate_matches?.length) {
        setPendingSubmission({ duplicateMatches: error.data.duplicate_matches, mode: error.data.duplicate_mode });
        bot(`Encontramos ${error.data.duplicate_matches.length} requerimento(s) parecido(s). Confira antes de continuar.`, [...error.data.duplicate_matches.map((match: any) => ({ label: `Protocolo ${match.protocol} — abrir`, action: 'open_request', value: match.id })), ...(error.data.duplicate_mode === 'block' ? [] : [{ label: 'Entendi, continuar envio', action: 'acknowledge_duplicate' }])]);
      } else bot(`Não foi possível enviar: ${error.message}. Suas respostas continuam nesta conversa; você pode tentar novamente.`, [{ label: 'Tentar novamente', action: 'confirm_request' }]);
    } finally { setLoading(false); }
  };

  const handleTextSubmit = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!inputValue.trim() || loading) return;
    const value = inputValue.trim(); setInputValue(''); userMessage(value);
    if (step === 'description') {
      const next = { ...answers, description: value }; setAnswers(next); askNextField(0, next);
    } else if (step === 'form_field') {
      const field = formFields[fieldIndex]; if (!field) return;
      let parsed: unknown = value;
      if (field.type === 'number') parsed = Number(value);
      if (field.type === 'subjects') parsed = value.split(/\n|,/).map((subject) => subject.trim()).filter(Boolean).slice(0, field.max_items ?? 20).map((subject) => ({ subject }));
      const next = { ...answers, [field.key]: parsed }; setAnswers(next); askNextField(fieldIndex + 1, next);
    }
  };

  const handleAction = async (option: Option) => {
    if (option.action === 'start_flow') return startFlow(option);
    if (option.action === 'select_type') {
      const type = types.find((item) => item.id === option.value); if (!type) return;
      userMessage(option.label);
      if (enrollments.length > 1) {
        setSelectedType(type); setStep('select_enrollment');
        bot('Qual matrícula está relacionada a este pedido?', enrollments.map((item) => ({ label: `${item.enrollment}${item.course_name ? ` — ${item.course_name}` : ''}`, action: 'select_enrollment', value: item.id })));
      } else { await beginType(type, enrollments[0]?.id ?? null); }
    } else if (option.action === 'select_enrollment') {
      const enrollment = enrollments.find((item) => item.id === option.value); if (!enrollment || !selectedType) return;
      userMessage(option.label); await beginType(selectedType, enrollment.id);
    } else if (option.action === 'field_value') {
      const field = formFields[fieldIndex]; if (!field) return;
      userMessage(option.label); const next = { ...answers, [field.key]: option.value }; setAnswers(next); askNextField(fieldIndex + 1, next);
    } else if (option.action === 'skip_field') { userMessage(option.label); askNextField(fieldIndex + 1, answers); }
    else if (option.action === 'toggle_multi') {
      const field = formFields[fieldIndex]; if (!field) return;
      const selected = Array.isArray(answers[field.key]) ? answers[field.key] as unknown[] : [];
      const next = { ...answers, [field.key]: selected.includes(option.value) ? selected.filter((value) => value !== option.value) : [...selected, option.value] };
      setAnswers(next); userMessage(option.label); bot('Selecione outra opção ou continue.', [...(field.options ?? []).map((value) => ({ label: `${(next[field.key] as unknown[]).includes(value) ? '✓ ' : ''}${value}`, action: 'toggle_multi', value })), { label: 'Continuar', action: 'continue_multi' }]);
    } else if (option.action === 'continue_multi') { userMessage('Continuar'); askNextField(fieldIndex + 1, answers); }
    else if (option.action === 'choose_file') fileInputRef.current?.click();
    else if (option.action === 'show_review') { userMessage(option.label); askNextField(formFields.length, answers); }
    else if (option.action === 'confirm_request') { userMessage(option.label); await submitRequest(); }
    else if (option.action === 'acknowledge_duplicate') { setDuplicateAcknowledged(true); userMessage(option.label); setTimeout(() => void submitRequest(), 0); }
    else if (option.action === 'open_request' && option.value) router.push(`/requests/acesso/${option.value}`);
    else if (option.action === 'cancel_flow') cancelFlow();
    else if (option.action === 'view_requests') {
      userMessage(option.label); setLoading(true);
      try {
        const response = await fetch(`${API_BASE}/requests`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } }); const data = await responseData(response);
        const list = Array.isArray(data) ? data : data.data ?? [];
        const labels: Record<string, string> = { pending: 'Pendente', analyzing: 'Em análise', completed: 'Concluído', canceled: 'Cancelado', denied: 'Indeferido' };
        setMessages((previous) => [...previous, { id: Date.now(), role: 'bot', text: list.length ? 'Aqui estão seus pedidos recentes:' : 'Você ainda não possui pedidos.', items: list.map((request: any) => ({ id: String(request.id), subject: request.subject ?? 'Requerimento', status: labels[request.status?.toLowerCase()] ?? request.status ?? 'Pendente' })), options: initialOptions }]);
      } catch (error) { bot(`Não foi possível carregar seus pedidos: ${(error as Error).message}`, initialOptions); }
      finally { setLoading(false); }
    }
  };

  return <div className="flex h-[100dvh] flex-col bg-[#f8fafc] font-sans text-slate-700 antialiased">
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 overflow-y-auto px-4 py-8 scrollbar-hide">
      {messages.map((message) => <div key={message.id} className={`flex w-full flex-col ${message.role === 'user' ? 'items-end' : 'items-start'} animate-fade-in-up`}>
        {message.role === 'bot' && <div className="mb-2 ml-1 flex items-center gap-2"><div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-gray-100 bg-white shadow-sm"><img src="/jacareu.jpg" alt="Jacaréu" className="h-full w-full object-cover" /></div><span className="text-[10px] font-semibold uppercase tracking-widest text-[#15803d]">Secretaria Virtual</span></div>}
        <div className={`max-w-[90%] whitespace-pre-line rounded-3xl p-5 text-base leading-relaxed shadow-sm ${message.role === 'user' ? 'max-w-[85%] rounded-tr-none bg-[#15803d] text-white' : 'rounded-tl-none border border-gray-100 bg-white text-slate-700'}`}>
          {message.text}
          {message.review && <dl className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 px-3">{message.review.map((row, index) => <div key={index} className="py-2"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{row.label}</dt><dd className="break-words text-sm">{row.value}</dd></div>)}</dl>}
          {message.items && <div className="mt-4 space-y-3">{message.items.map((request) => <Link href={`/requests/acesso/${request.id}`} key={request.id} className="flex items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-slate-50 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50"><span className="text-sm font-medium italic text-slate-600">{request.subject}</span><span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-emerald-700">{request.status} · Abrir</span></Link>)}</div>}
          {message.options && <div className="mt-5 flex flex-wrap gap-2">{message.options.map((option, index) => <button key={`${message.id}-${index}`} type="button" disabled={loading} onClick={() => void handleAction(option)} className="flex min-h-11 items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-left text-sm text-slate-600 transition-all hover:border-[#15803d] hover:text-[#15803d] active:scale-95 disabled:opacity-50">{option.icon}{option.label}</button>)}</div>}
        </div>
      </div>)}
      {loading && <div className="ml-4 flex"><Loader2 className="h-5 w-5 animate-spin text-[#15803d]" /></div>}
      <div ref={bottomRef} className="h-4" />
    </main>
    <footer className="relative border-t border-gray-100 bg-white p-4 sm:p-6">
      <div className="mx-auto max-w-4xl">
        {files.length > 0 && <div className="mb-3 space-y-2">{files.map((file, index) => <div key={`${file.name}-${index}`} className="flex items-center justify-between rounded-xl border border-gray-200 bg-slate-50 p-3"><span className="truncate text-sm text-slate-600">{file.name}</span><button type="button" aria-label={`Remover ${file.name}`} onClick={() => setFiles((previous) => previous.filter((_, i) => i !== index))} className="text-red-500"><XCircle size={18} /></button></div>)}</div>}
        {step === 'waiting_file' && <input ref={fileInputRef} type="file" multiple accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => setFiles(Array.from(event.target.files ?? []))} className="mb-3 block w-full text-sm" />}
        <form onSubmit={handleTextSubmit} className="flex items-center gap-2 sm:gap-3">
          {step !== 'idle' && <button type="button" onClick={cancelFlow} aria-label="Cancelar requerimento" className="p-2 text-slate-400 hover:text-red-500"><XCircle size={22} /></button>}
          <input value={inputValue} onChange={(event) => setInputValue(event.target.value)} disabled={!['description', 'form_field'].includes(step) || loading} placeholder={step === 'description' ? 'Conte os detalhes do pedido…' : step === 'form_field' ? `Resposta para ${formFields[fieldIndex]?.label ?? 'o campo'}…` : step === 'waiting_file' ? 'Selecione os documentos acima…' : 'Escolha uma opção para continuar…'} className="min-w-0 flex-1 rounded-2xl border border-gray-100 bg-[#f8fafc] px-4 py-3 text-sm outline-none transition-all focus:border-[#15803d] sm:px-6 sm:py-4" />
          {step === 'waiting_file' ? <button type="button" disabled={!files.length || loading} onClick={() => void uploadSelectedFiles()} className="rounded-2xl bg-[#15803d] px-4 py-3 text-sm font-semibold text-white transition-all hover:bg-[#166534] disabled:opacity-50 sm:px-6 sm:py-4">Enviar anexo</button> : <button type="submit" disabled={!['description', 'form_field'].includes(step) || !inputValue.trim() || loading} aria-label="Enviar mensagem" className="rounded-2xl bg-[#15803d] p-3 text-white transition-all disabled:bg-slate-100 disabled:text-slate-300 sm:p-4"><Send size={20} /></button>}
        </form>
      </div>
    </footer>
    {step === 'idle' && <a href="https://wa.me/5581988224907?text=Ol%C3%A1%2C%20gostaria%20de%20falar%20com%20a%20CRADT." target="_blank" rel="noopener noreferrer" className="fixed bottom-24 right-4 z-50 flex items-center gap-2 rounded-full bg-green-500 px-4 py-3 text-white shadow-lg transition-all hover:scale-105 hover:bg-green-600 sm:bottom-28 sm:right-6"><FaWhatsapp className="h-6 w-6" /><span className="text-sm font-semibold">Falar com a CRADT</span></a>}
  </div>;
}
