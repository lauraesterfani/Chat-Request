"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Paperclip, Save, X } from "lucide-react";

type RequestType = { id: string; name: string; requires_document: boolean; document_instructions?: string };
type Condition = { field: string; operator: "equals" | "in" | "present"; value?: unknown };
type Field = { key: string; label: string; type: string; required?: boolean; instruction?: string; options?: string[]; min?: number; max?: number; max_length?: number; max_items?: number; visible_if?: { all?: Condition[]; any?: Condition[] } };
type SavedDocument = { id: string; name: string; mime_type?: string; file_size?: number };
type DuplicateMatch = { id: string; protocol: string; subject: string; status: string; created_at: string | null };
type Enrollment = { id: string; enrollment: string; course_id: string; course_name?: string | null };
type Draft = { id: string; revision: number; type_request_id: string; form_schema_version_id?: string | null; enrollment_id?: string | null; responses?: Record<string, unknown>; document_ids?: string[] | null; attached_documents?: SavedDocument[]; schema_version?: { schema: { fields: Field[] } } | null };
type DraftSnapshot = { type_request_id: string; form_schema_version_id: string | null; enrollment_id: string | null; responses: Record<string, unknown>; document_ids: string[] };
type MigrationPreview = { needed: boolean; to_version_id: string; to_version: number; schema: { fields: Field[] }; responses: Record<string, unknown>; retained_keys: string[]; reset_keys: string[]; required_keys: string[] };
const baseFields: Field[] = [
  { key: "subject", label: "Assunto", type: "short_text", required: true, max_length: 255 },
  { key: "description", label: "Descrição", type: "long_text", required: true, max_length: 10000 },
];

function isVisible(field: Field, answers: Record<string, unknown>): boolean {
  if (!field.visible_if) return true;
  const rules = field.visible_if.all ?? field.visible_if.any ?? [];
  const matches = rules.map((rule) => {
    const value = answers[rule.field];
    if (rule.operator === "present") return value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0);
    if (rule.operator === "in") return Array.isArray(rule.value) && rule.value.includes(value);
    return value === rule.value;
  });
  return field.visible_if.all ? matches.every(Boolean) : matches.some(Boolean);
}

function displayAnswer(value: unknown): string {
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (Array.isArray(value)) return value.map((item) => typeof item === "object" && item !== null ? String((item as { subject?: string }).subject ?? "") : String(item)).join(", ");
  return String(value ?? "Não informado");
}

function snapshotSignature(snapshot: DraftSnapshot): string {
  return JSON.stringify([snapshot.type_request_id, snapshot.form_schema_version_id, snapshot.enrollment_id, snapshot.responses, snapshot.document_ids]);
}

function draftSignature(draft: Draft): string {
  return snapshotSignature({ type_request_id: draft.type_request_id, form_schema_version_id: draft.form_schema_version_id ?? null, enrollment_id: draft.enrollment_id ?? null, responses: draft.responses ?? {}, document_ids: draft.document_ids ?? [] });
}

export default function NewRequestPage() {
  const router = useRouter();
  const [types, setTypes] = useState<RequestType[]>([]);
  const [typeId, setTypeId] = useState("");
  const [fields, setFields] = useState<Field[]>([]);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({ subject: "", description: "" });
  const [draft, setDraft] = useState<Draft | null>(null);
  const draftRef = useRef<Draft | null>(null);
  const saveQueue = useRef<Promise<Draft | null>>(Promise.resolve(null));
  const editSequence = useRef(0);
  const editCount = useRef(0);
  const savedEditCount = useRef(0);
  const savedSnapshot = useRef<string | null>(null);
  const activeType = useRef("");
  const submitted = useRef(false);
  const submissionAttempt = useRef<{ payload: string; draft: Draft; documentIds: string[] } | null>(null);
  const [conflictDraft, setConflictDraft] = useState<Draft | null>(null);
  const [migration, setMigration] = useState<MigrationPreview | null>(null);
  const [migrationLoading, setMigrationLoading] = useState(false);
  const [migrationApplying, setMigrationApplying] = useState(false);
  const [migrationUnavailable, setMigrationUnavailable] = useState(false);
  const [undoAnswers, setUndoAnswers] = useState<Record<string, unknown> | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [reviewing, setReviewing] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const [saveState, setSaveState] = useState(" ");
  const [attachedDocuments, setAttachedDocuments] = useState<SavedDocument[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [enrollmentId, setEnrollmentId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateMatch[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<"warn" | "block">("warn");
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  const token = () => sessionStorage.getItem("jwt_token") ?? "";
  const selected = useMemo(() => types.find((item) => item.id === typeId), [types, typeId]);
  const selectedEnrollment = enrollments.find((item) => item.id === enrollmentId);
  const requiresEnrollmentSelection = enrollments.length > 1;
  const subject = String(answers.subject ?? "");
  const description = String(answers.description ?? "");
  const displayFields = typeId ? [...baseFields.filter((base) => !fields.some((field) => field.key === base.key)), ...fields] : [];
  const visibleFields = displayFields.filter((field) => isVisible(field, answers));
  const migrationLabel = (key: string) => key === "subject" ? "Assunto" : key === "description" ? "Descrição" : (migration?.schema.fields.find((field) => field.key === key) ?? draft?.schema_version?.schema.fields.find((field) => field.key === key))?.label ?? key;

  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);

  useEffect(() => {
    fetch("/api/health").then(async (response) => {
      if (response.ok) {
        const health: { demo_mode?: boolean } = await response.json();
        setDemoMode(health.demo_mode === true);
      }
    }).catch(() => {});
    fetch("/api/type-requests", { headers: { Authorization: `Bearer ${token()}` } }).then(async (response) => response.ok && setTypes(await response.json()));
    fetch("/api/enrollments/active", { headers: { Authorization: `Bearer ${token()}` } }).then(async (response) => {
      if (!response.ok) { setError("Não foi possível carregar suas matrículas. Atualize a página antes de enviar."); return; }
      const data: { enrollments: Enrollment[] } = await response.json();
      setEnrollments(data.enrollments);
      if (data.enrollments.length === 1 && !draftRef.current?.enrollment_id) setEnrollmentId(data.enrollments[0].id);
    }).catch(() => setError("Não foi possível carregar suas matrículas. Atualize a página antes de enviar."));
    fetch("/api/drafts", { headers: { Authorization: `Bearer ${token()}` } }).then(async (response) => {
      if (!response.ok) return;
      const drafts: Draft[] = await response.json();
      const requestedId = new URLSearchParams(window.location.search).get("draft");
      const selectedDraft = requestedId ? drafts.find((item) => item.id === requestedId) : drafts[0];
      if (requestedId && !selectedDraft) setError("Este rascunho não está mais disponível. Escolha outro na sua lista.");
      if (selectedDraft) {
        activeType.current = selectedDraft.type_request_id;
        draftRef.current = selectedDraft;
        savedSnapshot.current = draftSignature(selectedDraft);
        setDraft(selectedDraft); setTypeId(selectedDraft.type_request_id); setVersionId(selectedDraft.form_schema_version_id ?? null); setEnrollmentId(selectedDraft.enrollment_id ?? ""); setAnswers(selectedDraft.responses ?? {}); setAttachedDocuments(selectedDraft.attached_documents ?? []);
      }
    });
  }, []);

  useEffect(() => {
    if (!typeId) return;
    const controller = new AbortController();
    fetch(`/api/type-requests/${typeId}/form`, { headers: { Authorization: `Bearer ${token()}` }, signal: controller.signal }).then(async (response) => {
      if (!response.ok) { setError("Não foi possível carregar o formulário deste serviço."); return; }
      const data = await response.json();
      if (controller.signal.aborted || activeType.current !== typeId) return;
      const currentDraft = draftRef.current;
      if (currentDraft?.type_request_id === typeId && (currentDraft.form_schema_version_id ?? null) !== (data.version_id ?? null)) {
        setMigrationLoading(true);
        setMigrationUnavailable(false);
        setFields(currentDraft.schema_version?.schema.fields ?? []);
        setVersionId(currentDraft.form_schema_version_id ?? null);
        try {
          const previewResponse = await fetch(`/api/drafts/${currentDraft.id}/migration`, { headers: { Authorization: `Bearer ${token()}` }, signal: controller.signal });
          if (!previewResponse.ok) throw new Error("Não foi possível conferir a nova versão do formulário.");
          const preview: MigrationPreview = await previewResponse.json();
          if (!controller.signal.aborted && draftRef.current?.id === currentDraft.id) setMigration(preview.needed ? preview : null);
        } catch {
          if (!controller.signal.aborted) { setMigrationUnavailable(true); setError("Não foi possível conferir a nova versão do formulário. Atualize a página e tente novamente."); }
        } finally {
          if (!controller.signal.aborted) setMigrationLoading(false);
        }
      } else {
        setMigration(null);
        setMigrationUnavailable(false);
        setFields(data.schema?.fields ?? []);
        setVersionId(data.version_id ?? null);
      }
    }).catch(() => { if (!controller.signal.aborted) setError("Não foi possível carregar o formulário deste serviço."); });
    return () => controller.abort();
  }, [typeId, draft?.id]);

  const applyMigration = async () => {
    if (!draftRef.current || !migration) return;
    setMigrationApplying(true);
    setError("");
    try {
      const response = await fetch(`/api/drafts/${draftRef.current.id}/migration`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ revision: draftRef.current.revision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(response.status === 409 ? "O rascunho mudou em outra aba. Atualize a página antes de continuar." : data.message ?? "Não foi possível atualizar o rascunho.");
      const nextDraft: Draft = data.draft;
      draftRef.current = nextDraft;
      savedSnapshot.current = draftSignature(nextDraft);
      savedEditCount.current = editCount.current;
      setDraft(nextDraft);
      setFields(data.migration.schema.fields);
      setVersionId(nextDraft.form_schema_version_id ?? null);
      setAnswers(nextDraft.responses ?? {});
      setMigration(null);
      setSaveState("Rascunho atualizado. Confira os campos antes de enviar.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível atualizar o rascunho.");
    } finally {
      setMigrationApplying(false);
    }
  };

  const persistDraft = useCallback(async (snapshot: DraftSnapshot): Promise<Draft | null> => {
    if (submitted.current || activeType.current !== snapshot.type_request_id) return null;
    const current = draftRef.current?.type_request_id === snapshot.type_request_id ? draftRef.current : null;
    const signature = snapshotSignature(snapshot);
    if (current && signature === savedSnapshot.current) return current;
    const savedThroughEdit = editCount.current;
    try {
      const response = await fetch(current ? `/api/drafts/${current.id}` : "/api/drafts", {
        method: current ? "PUT" : "POST",
        headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ...snapshot, revision: current?.revision }),
      });
      const data = await response.json();
      if (response.status === 409) {
        if (data.draft) setConflictDraft(data.draft);
        setSaveState("Há alterações em outra aba. Suas respostas nesta aba foram preservadas.");
        return null;
      }
      if (!response.ok) {
        setSaveState(data.message ?? "Não foi possível salvar o rascunho.");
        return null;
      }
      if (activeType.current !== snapshot.type_request_id) return null;
      draftRef.current = data;
      savedSnapshot.current = signature;
      savedEditCount.current = Math.max(savedEditCount.current, savedThroughEdit);
      setDraft(data);
      setSaveState("Rascunho salvo");
      return data;
    } catch {
      setSaveState("Sem conexão. Suas respostas continuam nesta tela; tente novamente.");
      return null;
    }
  }, []);

  useEffect(() => {
    if (!typeId || !Object.keys(answers).length || (requiresEnrollmentSelection && !enrollmentId) || conflictDraft || submitting || submitted.current || editCount.current === savedEditCount.current) return;
    const sequence = ++editSequence.current;
    const snapshot = { type_request_id: typeId, form_schema_version_id: versionId, enrollment_id: enrollmentId || null, responses: answers, document_ids: attachedDocuments.map((document) => document.id) };
    setSaveState("Salvando rascunho…");
    const timeout = window.setTimeout(() => {
      saveQueue.current = saveQueue.current.then(() => sequence === editSequence.current ? persistDraft(snapshot) : null);
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [answers, attachedDocuments, typeId, versionId, enrollmentId, requiresEnrollmentSelection, conflictDraft, submitting, persistDraft]);

  const uploadDocuments = async (selectedFiles: File[]) => {
    if (selectedFiles.length === 0) return;
    setUploading(true);
    setError("");
    let currentDocuments = [...attachedDocuments];
    try {
      for (const selectedFile of selectedFiles) {
        const body = new FormData();
        body.append("arquivo", selectedFile);
        const response = await fetch("/api/documents/upload", { method: "POST", headers: { Authorization: `Bearer ${token()}` }, body });
        const data = await response.json();
        if (!response.ok) throw new Error(response.status === 422 ? `O arquivo ${selectedFile.name} é inválido. Envie PDF, JPG ou PNG de até 10 MB.` : data.message ?? `Não foi possível salvar ${selectedFile.name}.`);
        currentDocuments = [...currentDocuments, { id: data.id, name: data.name ?? selectedFile.name, mime_type: data.mime_type, file_size: data.file_size }];
        editCount.current += 1;
        submissionAttempt.current = null;
        setAttachedDocuments(currentDocuments);
        setSaveState("Anexo enviado. Salvando no rascunho…");
        const snapshot = { type_request_id: typeId, form_schema_version_id: versionId, enrollment_id: enrollmentId || null, responses: answers, document_ids: currentDocuments.map((document) => document.id) };
        saveQueue.current = saveQueue.current.then(() => persistDraft(snapshot));
        if (!await saveQueue.current) throw new Error("Um anexo foi enviado, mas não foi vinculado ao rascunho. Tente revisar o requerimento para salvar novamente.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível salvar o anexo.");
    } finally {
      setUploading(false);
    }
  };

  const downloadDraftDocument = async (attachment: SavedDocument) => {
    const currentDraft = draftRef.current;
    if (!currentDraft) return;
    try {
      const response = await fetch(`/api/drafts/${currentDraft.id}/documents/${attachment.id}`, { headers: { Authorization: `Bearer ${token()}` } });
      if (!response.ok) throw new Error("Não foi possível abrir o anexo salvo.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = attachment.name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível abrir o anexo salvo.");
    }
  };

  const setAnswer = (key: string, value: unknown) => {
    editCount.current += 1;
    const next = { ...answers, [key]: value };
    const removed = fields.filter((field) => !isVisible(field, next) && next[field.key] !== undefined && next[field.key] !== "" && next[field.key] !== null && (!Array.isArray(next[field.key]) || (next[field.key] as unknown[]).length > 0));
    if (removed.length) {
      setUndoAnswers(answers);
      removed.forEach((field) => { delete next[field.key]; });
    } else {
      setUndoAnswers(null);
    }
    setFieldErrors({});
    if (key === "subject") {
      setDuplicateMatches([]);
      setDuplicateAcknowledged(false);
    }
    setAnswers(next);
  };

  const changeType = async (nextTypeId: string) => {
    if (nextTypeId === typeId) return;
    if (typeId && !conflictDraft) {
      await saveQueue.current;
      const saved = await persistDraft({ type_request_id: typeId, form_schema_version_id: versionId, enrollment_id: enrollmentId || null, responses: answers, document_ids: attachedDocuments.map((document) => document.id) });
      if (!saved) { setError("Salve ou resolva o rascunho atual antes de trocar de serviço."); return; }
    }
    activeType.current = nextTypeId;
    submitted.current = false;
    draftRef.current = null;
    savedSnapshot.current = null;
    editCount.current = 0;
    savedEditCount.current = 0;
    submissionAttempt.current = null;
    setDraft(null);
    setTypeId(nextTypeId);
    setVersionId(null);
    setFields([]);
    setAnswers({ subject: "", description: "" });
    setAttachedDocuments([]);
    setConflictDraft(null);
    setMigration(null);
    setMigrationUnavailable(false);
    setMigrationLoading(false);
    setUndoAnswers(null);
    setFieldErrors({});
    setReviewing(false);
    setDuplicateMatches([]);
    setDuplicateAcknowledged(false);
    setError("");
  };

  const reviewRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (uploading) { setError("Aguarde o envio do anexo antes de continuar."); return; }
    if (requiresEnrollmentSelection && !enrollmentId) { setError("Escolha a matrícula acadêmica deste requerimento."); return; }
    if (selected?.requires_document && attachedDocuments.length === 0) { setError(`Anexe: ${selected.document_instructions ?? "documento comprobatório"}.`); return; }
    if (conflictDraft) { setError("Resolva o conflito do rascunho antes de enviar."); return; }
    if (migration || migrationLoading || migrationUnavailable) { setError("Revise a nova versão do formulário antes de enviar."); return; }
    setCheckingDuplicates(true);
    try {
      const response = await fetch("/api/requests/duplicates/check", {
        method: "POST",
        headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ type_id: typeId, subject, enrollment_id: enrollmentId || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? "Não foi possível verificar pedidos parecidos.");
      setDuplicateMatches(data.matches ?? []);
      setDuplicateMode(data.mode === "block" ? "block" : "warn");
      setDuplicateAcknowledged(false);
      setReviewing(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível verificar pedidos parecidos.");
    } finally {
      setCheckingDuplicates(false);
    }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError("");
    if (conflictDraft) { setError("Resolva o conflito do rascunho antes de enviar."); return; }
    if (uploading) { setError("Aguarde o envio do anexo antes de continuar."); return; }
    if (requiresEnrollmentSelection && !enrollmentId) { setError("Escolha a matrícula acadêmica deste requerimento."); return; }
    if (selected?.requires_document && attachedDocuments.length === 0) { setError(`Anexe: ${selected.document_instructions ?? "documento comprobatório"}.`); return; }
    setSubmitting(true);
    try {
      const formResponses = Object.fromEntries(fields.filter((field) => Object.prototype.hasOwnProperty.call(answers, field.key)).map((field) => [field.key, answers[field.key]]));
      const payload = JSON.stringify([typeId, versionId, enrollmentId, answers, attachedDocuments.map((document) => document.id)]);
      const replay = submissionAttempt.current?.payload === payload ? submissionAttempt.current : null;
      let saved: Draft;
      let documentIds: string[];
      if (replay) {
        saved = replay.draft;
        documentIds = replay.documentIds;
      } else {
        await saveQueue.current;
        const latestDraft = await persistDraft({ type_request_id: typeId, form_schema_version_id: versionId, enrollment_id: enrollmentId || null, responses: answers, document_ids: attachedDocuments.map((document) => document.id) });
        if (!latestDraft) throw new Error("Não foi possível salvar o rascunho. Revise o aviso acima e tente novamente.");
        saved = latestDraft;
        documentIds = attachedDocuments.map((document) => document.id);
        submissionAttempt.current = { payload, draft: saved, documentIds };
      }
      const key = `draft:${saved.id}`;
      const response = await fetch("/api/requests", { method: "POST", headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify({ type_id: typeId, subject, description, enrollment_id: enrollmentId || null, form_schema_version_id: versionId, form_responses: formResponses, document_ids: documentIds, draft_id: saved.id, idempotency_key: key, duplicate_acknowledged: duplicateAcknowledged }) });
      const data = await response.json();
      if (!response.ok) {
        if (Array.isArray(data.duplicate_matches)) {
          setDuplicateMatches(data.duplicate_matches);
          setDuplicateMode(data.duplicate_mode === "block" ? "block" : "warn");
          setDuplicateAcknowledged(false);
          setReviewing(true);
        }
        if (data.errors) { setFieldErrors(data.errors); setReviewing(false); }
        throw new Error(data.message ?? "Não foi possível enviar o requerimento.");
      }
      submitted.current = true;
      router.push(`/requests/visualizar/${data.id}`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Não foi possível enviar o requerimento."); } finally { setSubmitting(false); }
  };

  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-8">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="bg-dark-green px-5 py-6 text-white sm:px-8">
          <p className="text-sm font-medium text-emerald-100">Solicitações acadêmicas</p>
          <h1 className="mt-1 text-2xl font-bold">Novo requerimento</h1>
          <p className="mt-2 text-sm text-emerald-50">{reviewing ? "Confira os dados antes de confirmar o envio." : "Preencha com calma; suas respostas ficam salvas como rascunho."}</p>
          {demoMode && <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-medium leading-relaxed text-amber-950">Ambiente local de demonstração: serviços e períodos de atendimento são fictícios e não representam o calendário oficial.</p>}
          {!reviewing && <Link href="/requests/drafts" className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-emerald-200 px-4 text-sm font-semibold text-white hover:bg-white/10">Ver meus rascunhos</Link>}
        </header>
        <form onSubmit={reviewing ? submit : reviewRequest} className="space-y-6 p-5 sm:p-8">
          {error && <div ref={errorRef} tabIndex={-1} role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertCircle aria-hidden="true" size={18} className="shrink-0" /><span>{error}</span></div>}
          {migrationLoading && <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">Conferindo a nova versão do formulário…</p>}
          {migrationUnavailable && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">O formulário não pode ser revisado agora. Seu rascunho permanece salvo; atualize a página para tentar novamente.</p>}
          {migration && <section aria-labelledby="migration-title" className="space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:p-5">
            <div><h2 id="migration-title" className="text-lg font-bold">Este formulário foi atualizado</h2><p className="mt-1 text-sm leading-relaxed">Seu rascunho ainda está na versão anterior. Confira o que será preservado antes de continuar na versão {migration.to_version}.</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg bg-white p-3"><h3 className="font-semibold">Respostas preservadas</h3><p className="mt-1 text-sm">{migration.retained_keys.length ? migration.retained_keys.map(migrationLabel).join(", ") : "Nenhuma resposta compatível."}</p></div>
              <div className="rounded-lg bg-white p-3"><h3 className="font-semibold">Respostas que precisam de revisão</h3><p className="mt-1 text-sm">{migration.reset_keys.length ? migration.reset_keys.map(migrationLabel).join(", ") : "Nenhuma resposta será removida."}</p></div>
            </div>
            {migration.required_keys.length > 0 && <p className="text-sm font-semibold">Novos campos obrigatórios: {migration.required_keys.map(migrationLabel).join(", ")}.</p>}
            <p className="text-sm">A atualização não envia o requerimento. Você poderá conferir e completar os campos depois.</p>
            <div className="flex flex-wrap gap-3"><button type="button" onClick={() => void applyMigration()} disabled={migrationApplying} className="min-h-11 rounded-lg bg-dark-green px-4 font-semibold text-white disabled:opacity-50">{migrationApplying ? "Atualizando…" : "Atualizar e revisar rascunho"}</button><Link href="/requests/drafts" className="inline-flex min-h-11 items-center rounded-lg border border-amber-700 px-4 font-semibold">Voltar aos rascunhos</Link></div>
          </section>}
          {conflictDraft && !reviewing && (
            <div role="alert" className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">Este rascunho também foi alterado em outra aba. O texto desta aba não foi apagado.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => { draftRef.current = conflictDraft; savedSnapshot.current = draftSignature(conflictDraft); savedEditCount.current = editCount.current; setDraft(conflictDraft); setEnrollmentId(conflictDraft.enrollment_id ?? ""); setAnswers(conflictDraft.responses ?? {}); setAttachedDocuments(conflictDraft.attached_documents ?? []); setConflictDraft(null); }} className="min-h-11 rounded-lg border border-amber-600 px-3 font-semibold">Usar versão salva</button>
                <button type="button" disabled={conflictDraft.type_request_id !== typeId || conflictDraft.form_schema_version_id !== versionId} onClick={() => { draftRef.current = conflictDraft; savedSnapshot.current = draftSignature(conflictDraft); editCount.current += 1; setDraft(conflictDraft); setConflictDraft(null); setAnswers({ ...answers }); }} className="min-h-11 rounded-lg bg-dark-green px-3 font-semibold text-white disabled:opacity-50">Salvar meu texto nesta aba</button>
              </div>
            </div>
          )}
          {undoAnswers && !reviewing && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-100 p-3 text-sm"><span>Uma resposta ficou oculta e foi removida ao mudar a opção.</span><button type="button" onClick={() => { editCount.current += 1; setAnswers(undoAnswers); setUndoAnswers(null); }} className="min-h-11 font-semibold text-dark-green underline">Desfazer</button></div>}

          {migration || migrationLoading || migrationUnavailable ? null : reviewing ? (
            <section aria-labelledby="review-title" className="space-y-4">
              <h2 id="review-title" className="text-lg font-bold text-dark-green">Revise seu requerimento</h2>
              <p className="text-sm text-slate-600">O protocolo será gerado somente depois da confirmação.</p>
              {duplicateMatches.length > 0 && <section aria-labelledby="duplicate-warning-title" className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
                <div><h3 id="duplicate-warning-title" className="font-bold">Encontramos pedidos seus ainda em aberto com o mesmo assunto</h3><p className="mt-1 text-sm">Confira se algum deles já atende sua necessidade.</p></div>
                <ul className="space-y-2">{duplicateMatches.map((match) => <li key={match.id} className="rounded-lg bg-white p-3 text-sm"><Link className="font-semibold text-emerald-900 underline" href={`/requests/visualizar/${match.id}`}>Protocolo {match.protocol} — {match.subject}</Link><span className="mt-1 block text-slate-600">Situação: {match.status}</span></li>)}</ul>
                {duplicateMode === "block" ? <p className="text-sm font-semibold">Este serviço tem uma regra homologada que impede outro envio enquanto o pedido anterior estiver aberto.</p> : <label className="flex items-start gap-3 rounded-lg border border-amber-300 bg-white p-3 text-sm"><input type="checkbox" checked={duplicateAcknowledged} onChange={(event) => setDuplicateAcknowledged(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-emerald-700" /><span>Revisei os pedidos acima e desejo continuar com uma nova solicitação.</span></label>}
              </section>}
              <dl className="divide-y divide-slate-200 rounded-xl border border-slate-200 px-4">
                <div className="py-3"><dt className="text-sm font-semibold text-slate-600">Serviço</dt><dd className="mt-1 break-words">{selected?.name}</dd></div>
                {selectedEnrollment && <div className="py-3"><dt className="text-sm font-semibold text-slate-600">Matrícula</dt><dd className="mt-1 break-words">{selectedEnrollment.enrollment}{selectedEnrollment.course_name ? ` — ${selectedEnrollment.course_name}` : ""}</dd></div>}
                {visibleFields.map((field) => <div key={field.key} className="py-3"><dt className="text-sm font-semibold text-slate-600">{field.label}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{displayAnswer(answers[field.key])}</dd></div>)}
                {attachedDocuments.map((document) => <div key={document.id} className="py-3"><dt className="text-sm font-semibold text-slate-600">Documento</dt><dd className="mt-1 break-all">{document.name}</dd></div>)}
              </dl>
              <div className="flex flex-col-reverse gap-3 sm:flex-row">
                <button type="button" onClick={() => setReviewing(false)} className="min-h-12 flex-1 rounded-xl border border-slate-300 px-4 font-semibold">Voltar e editar</button>
                <button disabled={submitting || checkingDuplicates || (duplicateMatches.length > 0 && (duplicateMode === "block" || !duplicateAcknowledged))} className="min-h-12 flex-[2] rounded-xl bg-dark-green px-4 font-bold text-white disabled:opacity-50">{submitting ? "Enviando…" : duplicateMode === "block" && duplicateMatches.length > 0 ? "Envio bloqueado" : "Confirmar envio"}</button>
              </div>
            </section>
          ) : (
            <>
              {requiresEnrollmentSelection && <div><label htmlFor="request-enrollment" className="block text-sm font-semibold">Matrícula acadêmica <span aria-hidden="true">*</span></label><p id="request-enrollment-hint" className="mt-1 text-sm text-slate-600">Escolha o vínculo ao qual este requerimento pertence. Depois de salvar o rascunho, não será possível trocá-lo.</p><select id="request-enrollment" required value={enrollmentId} disabled={Boolean(draft?.enrollment_id) || uploading} onChange={(event) => { editCount.current += 1; submissionAttempt.current = null; setEnrollmentId(event.target.value); }} aria-describedby="request-enrollment-hint" className="mt-2 min-h-12 w-full rounded-lg border border-slate-300 bg-white p-3 text-base disabled:bg-slate-100"><option value="">Selecione sua matrícula…</option>{enrollments.map((item) => <option key={item.id} value={item.id}>{item.enrollment}{item.course_name ? ` — ${item.course_name}` : ""}</option>)}</select></div>}
              <div>
                <label htmlFor="request-type" className="block text-sm font-semibold">Tipo de solicitação <span aria-hidden="true">*</span></label>
                <select id="request-type" required disabled={uploading} value={typeId} onChange={(event) => void changeType(event.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-slate-300 bg-white p-3"><option value="">Selecione…</option>{types.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              </div>
              {visibleFields.map((field) => {
                const inputId = `form-${field.key}`;
                const fieldError = fieldErrors[`form_responses.${field.key}`]?.[0];
                const descriptionId = fieldError ? `${inputId}-error` : field.instruction ? `${inputId}-hint` : undefined;
                const inputClass = "mt-2 min-h-12 w-full rounded-lg border border-slate-300 bg-white p-3 text-base";
                const items = Array.isArray(answers[field.key]) ? answers[field.key] as Array<{ subject: string; description?: string }> : [];
                return <div key={field.key}>
                  {field.type === "subjects" || field.type === "multi_select"
                    ? <p id={`${inputId}-label`} className="text-sm font-semibold">{field.label}{field.required && <span aria-hidden="true"> *</span>}</p>
                    : <label htmlFor={inputId} className="block text-sm font-semibold">{field.label}{field.required && <span aria-hidden="true"> *</span>}</label>}
                  {field.instruction && <p id={`${inputId}-hint`} className="mt-1 text-sm text-slate-600">{field.instruction}</p>}
                  {field.type === "long_text" ? <textarea id={inputId} required={field.required} maxLength={field.max_length ?? 10000} value={String(answers[field.key] ?? "")} onChange={(event) => setAnswer(field.key, event.target.value)} aria-invalid={Boolean(fieldError)} aria-describedby={descriptionId} className={`${inputClass} min-h-32`} />
                    : field.type === "boolean" ? <select id={inputId} required={field.required} value={answers[field.key] === true ? "true" : answers[field.key] === false ? "false" : ""} onChange={(event) => setAnswer(field.key, event.target.value === "" ? null : event.target.value === "true")} aria-invalid={Boolean(fieldError)} aria-describedby={descriptionId} className={inputClass}><option value="">Selecione…</option><option value="true">Sim</option><option value="false">Não</option></select>
                      : field.type === "single_select" ? <select id={inputId} required={field.required} value={String(answers[field.key] ?? "")} onChange={(event) => setAnswer(field.key, event.target.value)} aria-invalid={Boolean(fieldError)} aria-describedby={descriptionId} className={inputClass}><option value="">Selecione…</option>{field.options?.map((option) => <option key={option} value={option}>{option}</option>)}</select>
                        : field.type === "multi_select" ? <div id={inputId} role="group" aria-labelledby={`${inputId}-label`} aria-describedby={descriptionId} className="mt-2 grid gap-2">{field.options?.map((option) => <label key={option} className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 px-3"><input type="checkbox" checked={(Array.isArray(answers[field.key]) ? answers[field.key] as string[] : []).includes(option)} onChange={(event) => { const values = Array.isArray(answers[field.key]) ? answers[field.key] as string[] : []; setAnswer(field.key, event.target.checked ? [...values, option] : values.filter((value) => value !== option)); }} className="h-5 w-5 accent-emerald-700" />{option}</label>)}</div>
                          : field.type === "subjects" ? <div id={inputId} role="group" aria-labelledby={`${inputId}-label`} aria-describedby={descriptionId} className="mt-2 space-y-3">{items.map((item, index) => <div key={index} className="rounded-lg border border-slate-200 p-3"><label className="block text-sm">Assunto {index + 1}<input value={item.subject} onChange={(event) => setAnswer(field.key, items.map((entry, itemIndex) => itemIndex === index ? { ...entry, subject: event.target.value } : entry))} className={inputClass} /></label><label className="mt-2 block text-sm">Descrição<textarea value={item.description ?? ""} onChange={(event) => setAnswer(field.key, items.map((entry, itemIndex) => itemIndex === index ? { ...entry, description: event.target.value } : entry))} className={`${inputClass} min-h-24`} /></label><button type="button" onClick={() => setAnswer(field.key, items.filter((_, itemIndex) => itemIndex !== index))} className="mt-2 min-h-11 text-sm font-semibold text-red-700">Remover assunto</button></div>)}<button type="button" disabled={items.length >= (field.max_items ?? 20)} onClick={() => setAnswer(field.key, [...items, { subject: "", description: "" }])} className="min-h-11 rounded-lg border border-emerald-700 px-3 font-semibold text-dark-green disabled:opacity-50">Adicionar assunto</button></div>
                            : <input id={inputId} required={field.required} type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"} min={field.min} max={field.max} maxLength={field.type === "short_text" ? field.max_length ?? 255 : undefined} value={String(answers[field.key] ?? "")} onChange={(event) => setAnswer(field.key, field.type === "number" ? event.target.value === "" ? null : Number(event.target.value) : event.target.value)} aria-invalid={Boolean(fieldError)} aria-describedby={descriptionId} className={inputClass} />}
                  {fieldError && <p id={`${inputId}-error`} role="alert" className="mt-2 text-sm font-medium text-red-700">{fieldError}</p>}
                </div>;
              })}
              {selected?.requires_document && <div className="rounded-xl border border-dashed border-amber-400 bg-amber-50 p-4 text-sm"><label htmlFor="request-document" className="block font-semibold"><span className="flex items-center gap-2"><Paperclip aria-hidden="true" size={17} />Anexos obrigatórios</span><span className="mt-1 block font-normal">{selected.document_instructions}</span><span className="mt-1 block font-normal">Você pode selecionar mais de um arquivo. Formatos: PDF, JPG ou PNG; até 10 MB por arquivo.</span></label><input id="request-document" type="file" multiple accept=".pdf,.jpg,.jpeg,.png" disabled={uploading || (requiresEnrollmentSelection && !enrollmentId)} onChange={(event) => { const selectedFiles = Array.from(event.target.files ?? []); event.target.value = ""; void uploadDocuments(selectedFiles); }} className="mt-3 block w-full text-sm" />{uploading && <p role="status" className="mt-2 font-medium text-amber-900">Enviando anexos…</p>}{attachedDocuments.length > 0 && <p aria-live="polite" className="mt-3 font-medium text-slate-800">{attachedDocuments.length} {attachedDocuments.length === 1 ? "anexo salvo" : "anexos salvos"}</p>}{attachedDocuments.map((attachment) => <div key={attachment.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white p-3"><p className="min-w-0 break-all font-medium text-slate-800">Anexo salvo: {attachment.name}</p><div className="flex flex-wrap gap-2"><button type="button" onClick={() => void downloadDraftDocument(attachment)} className="min-h-11 rounded-lg border border-emerald-700 px-3 font-semibold text-dark-green">Baixar anexo</button><button type="button" onClick={() => { editCount.current += 1; submissionAttempt.current = null; setAttachedDocuments((current) => current.filter((document) => document.id !== attachment.id)); }} className="min-h-11 rounded-lg border border-red-300 px-3 font-semibold text-red-800">Remover do rascunho</button></div></div>)}</div>}
              <p aria-live="polite" className="flex items-center gap-2 text-sm text-slate-600"><Save aria-hidden="true" size={16} />{saveState}{draft && <span className="sr-only">Revisão {draft.revision}</span>}</p>
              <div className="flex flex-col-reverse gap-3 sm:flex-row"><button type="button" onClick={() => router.push("/me")} className="min-h-12 flex-1 rounded-xl bg-slate-100 px-4 font-bold"><X aria-hidden="true" size={17} className="mr-1 inline" />Cancelar</button><button disabled={submitting || checkingDuplicates || uploading || Boolean(conflictDraft)} className="min-h-12 flex-[2] rounded-xl bg-dark-green px-4 font-bold text-white disabled:opacity-50">{checkingDuplicates ? "Verificando pedidos…" : "Revisar requerimento"}</button></div>
            </>
          )}
        </form>
      </section>
    </div>
  );
}
