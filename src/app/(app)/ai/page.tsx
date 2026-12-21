"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Info,
  MessageSquarePlus,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Wrench,
  XCircle,
} from "lucide-react";
import { api, errMsg, fmtDateTime, fmtRelative } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useI18n, useToast } from "@/components/providers";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, PageLoader, cn } from "@/components/ui";
import { NeuralCoreDynamic } from "@/components/three/neural-core-dynamic";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface ChatMessage {
  id: number | string;
  role: "user" | "assistant";
  content: string;
  tool_calls?: any[];
  created_at?: string;
  pending?: boolean;
}

interface Conversation {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
  messages: number;
}

const SUGGESTIONS: Record<string, { title: string; text: string }[]> = {
  ADMIN: [
    { title: "Посещаемость центра", text: "Покажи посещаемость учеников центра за последние 30 дней и группы с самой низкой посещаемостью." },
    { title: "Правила центра", text: "Напомни правила центра и как начисляется XP." },
    { title: "Отстающие ученики", text: "Какие ученики пропустили больше всего занятий? Что с их успеваемостью и XP?" },
  ],
  SUPER_ADMIN: [
    { title: "Посещаемость центра", text: "Покажи посещаемость учеников центра за последние 30 дней и группы с самой низкой посещаемостью." },
    { title: "Правила центра", text: "Напомни правила центра и как начисляется XP." },
    { title: "Отстающие ученики", text: "Какие ученики пропустили больше всего занятий? Что с их успеваемостью и XP?" },
  ],
  TEACHER: [
    { title: "Мои группы", text: "Расскажи о моих группах: состав, расписание и успеваемость." },
    { title: "Посещаемость ученика", text: "Какая посещаемость у учеников моих групп за последние 30 дней?" },
    { title: "Домашние задания", text: "Какие задания сейчас ждут проверки в моих группах?" },
  ],
  STUDENT: [
    { title: "Моё расписание", text: "Какое у меня расписание занятий на эту неделю?" },
    { title: "Моя посещаемость", text: "Какая у меня посещаемость и сколько пропусков?" },
    { title: "Мои задания", text: "Какие задания мне нужно сдать и какие уже проверены?" },
    { title: "Мои проекты и достижения", text: "Какие у меня достижения, сколько XP и какие проекты в портфолио?" },
  ],
  PARENT: [
    { title: "Успеваемость ребёнка", text: "Как учится мой ребёнок: посещаемость, задания и XP?" },
    { title: "Расписание ребёнка", text: "Какое расписание занятий у моего ребёнка?" },
    { title: "Посещаемость", text: "Были ли у моего ребёнка пропуски занятий за последний месяц?" },
  ],
};

const TOOL_LABELS: Record<string, string> = {
  get_student_profile: "Профиль ученика",
  get_student_progress: "Прогресс ученика",
  get_attendance: "Посещаемость",
  get_schedule: "Расписание",
  get_group_information: "Информация о группе",
  get_course_information: "Информация о курсе",
  get_assignments: "Задания",
  get_achievements: "Достижения",
  get_center_rules: "Правила центра",
};

export default function AiPage() {
  const { me, role, loading: meLoading } = useMe();
  const toast = useToast();
  const { locale } = useI18n();
  const status = useApi<any>("/api/ai/status");
  const convs = useApi<{ items: Conversation[] }>("/api/ai/conversations");

  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingConv, setLoadingConv] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ provider: string; model: string } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmDelId, setConfirmDelId] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) setSidebarOpen(true);
  }, []);

  const enabled = status.data?.enabled !== false;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  const openConversation = useCallback(async (id: number | null) => {
    setSendError(null);
    setActiveId(id);
    setMeta(null);
    if (!id) {
      setMessages([]);
      return;
    }
    setLoadingConv(true);
    try {
      const d = await api.get<any>(`/api/ai/conversations/${id}`);
      setMessages(d.messages ?? []);
    } catch (e) {
      toast.error(errMsg(e));
      setMessages([]);
    } finally {
      setLoadingConv(false);
    }
  }, [toast]);

  async function send(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setSendError(null);
    setInput("");
    const tempUser: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: text };
    const tempAssistant: ChatMessage = { id: `a-${Date.now()}`, role: "assistant", content: "", pending: true };
    setMessages((m) => [...m, tempUser, tempAssistant]);
    setSending(true);
    try {
      const res = await api.post<any>("/api/ai/chat", {
        conversationId: activeId,
        message: text,
        context: { path: "/ai", label: "AI-помощник" },
      });
      setActiveId(res.conversationId);
      setMeta({ provider: res.provider, model: res.model });
      setMessages((m) =>
        m
          .filter((x) => x.id !== tempAssistant.id)
          .map((x) => (x.id === tempUser.id ? { ...x, id: res.userMessageId ?? x.id } : x))
          .concat({ id: `r-${Date.now()}`, role: "assistant", content: res.reply, tool_calls: res.toolCalls ?? [] }),
      );
      convs.reload();
    } catch (e) {
      setMessages((m) => m.filter((x) => x.id !== tempAssistant.id));
      setSendError(errMsg(e));
      setInput(text);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  function removeConversation(id: number, e: React.MouseEvent) {
    e.stopPropagation();
    setConfirmDelId(id);
  }

  async function doRemoveConversation() {
    if (!confirmDelId) return;
    try {
      await api.del(`/api/ai/conversations/${confirmDelId}`);
      toast.success("Диалог удалён");
      if (activeId === confirmDelId) await openConversation(null);
      setConfirmDelId(null);
      convs.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  function newChat() {
    void openConversation(null);
    setInput("");
    setSendError(null);
    inputRef.current?.focus();
  }

  if (meLoading) return <PageLoader label="Загружаем AI-помощника…" />;

  const list = convs.data?.items ?? [];
  const suggestions = SUGGESTIONS[role ?? "STUDENT"] ?? SUGGESTIONS.STUDENT;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={locale === "kz" ? "Даму" : locale === "en" ? "Growth" : "Развитие"}
        title={locale === "kz" ? "AI-көмекші" : locale === "en" ? "AI Assistant" : "AI-помощник"}
        sub="Задавайте вопросы об обучении: помощник отвечает только по данным вашего центра и вашим правам доступа. Каждый запрос к данным проходит серверную проверку разрешений."
        actions={
          <Button variant="secondary" icon={<MessageSquarePlus className="h-4 w-4" />} onClick={newChat}>
            Новый диалог
          </Button>
        }
      />

      {/* Status strip */}
      <Card className="mb-5" padded={false}>
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl", status.data?.external ? "bg-primary/15 text-accent" : "bg-secondary/15 text-secondary")}>
              <Bot className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                {status.data?.external ? "Внешняя языковая модель + инструменты" : "Встроенный помощник на правилах (grounded)"}
                {status.data && (
                  <span className="rounded-md bg-ink/[0.06] px-1.5 py-0.5 font-mono text-[11px] font-normal text-muted">
                    {status.data.provider} · {status.data.model}
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                {status.data?.external
                  ? "Модель получает доступ только к разрешённым инструментам чтения данных. Ключ API хранится на сервере и не покидает его. При сбое модели помощник переключается на встроенный режим."
                  : "Ключ внешней LLM не настроен, поэтому работает встроенный детерминированный помощник: он понимает типовые вопросы и получает данные через те же защищённые инструменты. Для свободных формулировок укажите AI_PROVIDER / AI_API_KEY / AI_MODEL в .env."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-success/25 bg-success/[0.07] px-2 py-1 text-success">
              <ShieldCheck className="h-3.5 w-3.5" /> Без произвольного SQL
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line/20 px-2 py-1">
              <Wrench className="h-3.5 w-3.5" /> 9 инструментов
            </span>
          </div>
        </div>
        {status.data?.note && (
          <p className="flex items-start gap-2 border-t border-line/10 px-4 py-2.5 text-xs text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" /> {status.data.note}
          </p>
        )}
      </Card>

      {!enabled ? (
        <Card>
          <EmptyState
            icon={<Bot className="h-5 w-5" />}
            title="AI-помощник отключён в настройках центра"
            text="Администратор может включить помощника в разделе «Настройки → AI-помощник». История диалогов при этом сохраняется."
          />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
          {/* History sidebar */}
          <div className={cn("space-y-4 lg:block", sidebarOpen ? "block" : "hidden")}>
            <Card variant="elevated" className="surface-crystal hidden overflow-hidden p-3 lg:block">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-primary">Quantum Core</span>
                <span className="text-muted">{sending ? "Thinking…" : "Ready"}</span>
              </div>
              <NeuralCoreDynamic size="sm" mode={sending ? "thinking" : "idle"} />
            </Card>
            <Card padded={false} className="lg:sticky lg:top-20">
              <div className="flex items-center justify-between border-b border-line/10 px-4 py-3">
                <h2 className="text-sm font-semibold">История диалогов</h2>
                <span className="text-[11px] text-muted">{list.length}</span>
              </div>
              <div className="max-h-[420px] overflow-y-auto p-2">
                {convs.loading && !convs.data ? (
                  <div className="space-y-2 p-2">
                    <div className="skeleton h-12 w-full" />
                    <div className="skeleton h-12 w-full" />
                    <div className="skeleton h-12 w-full" />
                  </div>
                ) : convs.error && !convs.data ? (
                  <ErrorState message={convs.error} onRetry={convs.reload} />
                ) : list.length === 0 ? (
                  <p className="px-2 py-6 text-center text-xs text-muted">Диалогов пока нет. Начните первый — история сохранится здесь и будет доступна только вам.</p>
                ) : (
                  <div className="space-y-1">
                    {list.map((c) => (
                      <div
                        key={c.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => void openConversation(c.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") void openConversation(c.id);
                        }}
                        className={cn(
                          "group flex cursor-pointer items-start gap-2 rounded-xl px-3 py-2.5 transition-colors",
                          activeId === c.id ? "bg-primary/15" : "hover:bg-ink/[0.04]",
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className={cn("truncate text-sm font-medium", activeId === c.id && "text-accent")}>{c.title || "Диалог"}</p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {fmtRelative(c.updated_at)} · сообщений: {c.messages}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => void removeConversation(c.id, e)}
                          className="btn-icon h-7 w-7 shrink-0 text-muted opacity-60 hover:text-danger group-hover:opacity-100"
                          aria-label={`Удалить диалог «${c.title}»`}
                          title="Удалить диалог"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <p className="border-t border-line/10 px-4 py-3 text-[11px] leading-relaxed text-muted">
                История хранится под вашим аккаунтом. Другие пользователи, включая администраторов, не видят ваши диалоги через помощника. Любой диалог можно удалить.
              </p>
            </Card>
          </div>

          {/* Chat */}
          <Card padded={false} className="flex min-h-[560px] flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line/10 px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/15 text-accent"><Sparkles className="h-4 w-4" /></span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{activeId ? list.find((c) => c.id === activeId)?.title ?? "Диалог" : "Новый диалог"}</p>
                  <p className="text-[11px] text-muted">
                    {meta ? `${meta.provider} · ${meta.model}` : me?.org?.name ?? "EduPulse"}
                  </p>
                </div>
              </div>
              <button type="button" className="btn-ghost btn-sm lg:hidden" onClick={() => setSidebarOpen((v) => !v)}>
                {sidebarOpen ? "Скрыть историю" : "История"}
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5" style={{ maxHeight: "56vh" }}>
              {loadingConv ? (
                <PageLoader label="Загружаем диалог…" />
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-primary/15 text-accent"><Bot className="h-7 w-7" /></span>
                  <h2 className="mt-4 font-display text-xl font-semibold">Чем помочь, {me?.user.name?.split(" ")[0] ?? "друг"}?</h2>
                  <p className="mt-1.5 max-w-lg text-sm text-muted">
                    Спросите о расписании, посещаемости, заданиях, прогрессе, достижениях или правилах центра. Помощник работает только с данными, которые вам разрешено видеть.
                  </p>
                  <div className="mt-6 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
                    {suggestions.map((s) => (
                      <button
                        key={s.title}
                        type="button"
                        onClick={() => void send(s.text)}
                        disabled={sending}
                        className="card card-hover px-4 py-3 text-left"
                      >
                        <p className="text-sm font-medium">{s.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted">{s.text}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => <ChatBubble key={m.id} m={m} />)
              )}
              <div ref={endRef} />
            </div>

            {sendError && (
              <div className="mx-4 mb-3 rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger sm:mx-5" role="alert">
                {sendError}
              </div>
            )}

            <div className="border-t border-line/10 p-3 sm:p-4">
              <div className="no-scrollbar mb-2.5 flex gap-1.5 overflow-x-auto">
                {[
                  ["/schedule", "Расписание"],
                  ["/progress", "Прогресс"],
                  ["/attendance", "Посещаемость"],
                  ["/assignments", "Задания"],
                  ["/rules", "Правила"],
                  ...(role === "TEACHER" || role === "ADMIN" || role === "SUPER_ADMIN" ? [["/risk", "Кому нужна помощь"]] : []),
                ].map(([cmd, lbl]) => (
                  <button
                    key={cmd}
                    type="button"
                    disabled={sending}
                    onClick={() => void send(cmd)}
                    className="shrink-0 rounded-lg border border-border bg-elevated/60 px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
                  >
                    <span className="text-accent">{cmd}</span> · {lbl}
                  </button>
                ))}
              </div>
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  className="input min-h-[46px] max-h-40 flex-1 resize-none py-2.5"
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  placeholder="Спросите о расписании, посещаемости, заданиях…"
                  maxLength={4000}
                  disabled={sending}
                  aria-label="Сообщение помощнику"
                />
                <Button
                  icon={<Send className="h-4 w-4" />}
                  onClick={() => void send()}
                  loading={sending}
                  disabled={!input.trim()}
                  className="shrink-0"
                >
                  <span className="hidden sm:inline">Отправить</span>
                </Button>
              </div>
              <p className="mt-2 text-[11px] text-muted">
                Enter — отправить, Shift+Enter — новая строка. Помощник не имеет доступа к данным других центров, чужим детям и группам.
              </p>
            </div>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelId !== null}
        onClose={() => setConfirmDelId(null)}
        onConfirm={doRemoveConversation}
        title="Удалить диалог?"
        confirmLabel="Удалить"
        message="Диалог и вся его история будут удалены без возможности восстановления."
      />
    </div>
  );
}

function renderInline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={i} className="rounded bg-bg/60 px-1 py-0.5 font-mono text-[12px] text-accent">{part.slice(1, -1)}</code>;
    }
    return <span key={i}>{part}</span>;
  });
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 break-words">
      {lines.map((line, idx) => {
        const t = line.trim();
        if (!t) return <div key={idx} className="h-1" />;
        if (t.startsWith("• ") || t.startsWith("- ")) {
          return (
            <div key={idx} className="flex gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span>{renderInline(t.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

function ChatBubble({ m }: { m: ChatMessage }) {
  const isUser = m.role === "user";
  const tools = Array.isArray(m.tool_calls) ? m.tool_calls : [];
  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", isUser ? "bg-secondary/15 text-secondary" : "bg-primary/15 text-accent")}>
        {isUser ? <UserRound className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </span>
      <div className={cn("max-w-[86%] space-y-2", isUser && "items-end")}>
        <div
          className={cn(
            "rounded-2xl px-4 py-3 text-sm leading-relaxed",
            isUser
              ? "rounded-tr-md bg-primary text-white"
              : "rounded-tl-md border border-line/12 bg-ink/[0.03]",
          )}
        >
          {m.pending ? (
            <span className="flex items-center gap-1.5 py-0.5" aria-label="Помощник печатает">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent" />
            </span>
          ) : isUser ? (
            <p className="whitespace-pre-line break-words">{m.content}</p>
          ) : (
            <FormattedReply text={m.content} />
          )}
        </div>
        {!isUser && !m.pending && tools.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tools.map((t, i) => (
              <span
                key={i}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px]",
                  t.ok === false ? "border-danger/25 bg-danger/[0.07] text-danger" : "border-line/15 bg-ink/[0.03] text-muted",
                )}
                title={t.error || (t.args ? JSON.stringify(t.args) : undefined)}
              >
                {t.ok === false ? <XCircle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3 text-success" />}
                {TOOL_LABELS[t.name] ?? t.name}
              </span>
            ))}
          </div>
        )}
        {m.created_at && !m.pending && (
          <p className={cn("text-[10px] text-muted", isUser && "text-right")}>{fmtDateTime(m.created_at)}</p>
        )}
      </div>
    </div>
  );
}
