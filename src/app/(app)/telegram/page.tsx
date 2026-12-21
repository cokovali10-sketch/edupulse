"use client";

import { useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Copy,
  ExternalLink,
  Info,
  Link2,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  Unlink,
  XCircle,
} from "lucide-react";
import { api, errMsg, fmtDateTime, fmtRelative } from "@/lib/client";
import { useApi } from "@/lib/hooks";
import { useMe } from "@/lib/me";
import { useToast } from "@/components/providers";
import { Badge, Button, Card, ConfirmDialog, ErrorState, PageHeader, PageLoader, SectionTitle, StatCard, cn } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */

export default function TelegramPage() {
  const { can, role, loading: meLoading } = useMe();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<any>("/api/telegram/link");
  const [pending, setPending] = useState<{ code: string; expiresAt: string; deepLink: string | null; botUsername: string | null; configured: boolean } | null>(null);
  const [busy, setBusy] = useState<"generate" | "unlink" | "process" | "test" | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [lastProcess, setLastProcess] = useState<any | null>(null);

  const canProcess = role === "SUPER_ADMIN" || can("settings.manage");

  useEffect(() => {
    if (data?.lastCode && !pending && !data?.account) {
      setPending({
        code: data.lastCode.code,
        expiresAt: data.lastCode.expiresAt,
        deepLink: data.botUsername ? `https://t.me/${data.botUsername}?start=link_${data.lastCode.code}` : null,
        botUsername: data.botUsername ?? null,
        configured: Boolean(data.configured),
      });
    }
  }, [data, pending]);

  async function generate() {
    setBusy("generate");
    try {
      const res = await api.post<any>("/api/telegram/link", {});
      setPending(res);
      toast.success("Одноразовый код создан. Он действует 15 минут.");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  async function unlink() {
    setBusy("unlink");
    try {
      await api.del("/api/telegram/link");
      toast.success("Telegram отвязан");
      setConfirmUnlink(false);
      setPending(null);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  async function sendTest() {
    setBusy("test");
    try {
      await api.post("/api/telegram/test", {});
      toast.success("Тестовое сообщение доставлено в Telegram!");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
      reload();
    } finally {
      setBusy(null);
    }
  }

  async function processQueue() {
    setBusy("process");
    try {
      const res = await api.post<any>("/api/telegram/process", {});
      setLastProcess(res);
      if (!res.configured) toast.error("TELEGRAM_BOT_TOKEN не настроен — отправка недоступна. Напоминания поставлены в очередь.");
      else toast.success(`Обработка очереди: отправлено ${res.sent ?? 0}, ошибок ${res.failed ?? 0}, пропущено ${res.skipped ?? 0}. Поставлено напоминаний: ${res.queuedReminders ?? 0}.`);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Скопировано в буфер обмена");
    } catch {
      toast.error("Не удалось скопировать — выделите текст вручную");
    }
  }

  if (meLoading) return <PageLoader label="Загружаем Telegram…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Развитие"
        title="Telegram-уведомления"
        sub="Привяжите Telegram, чтобы получать уведомления об отсутствии на занятии, новых заданиях, достижениях и изменениях расписания прямо в мессенджер. Привязка подтверждается одноразовым кодом."
        actions={
          <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} onClick={reload} disabled={loading}>
            Обновить
          </Button>
        }
      />

      {loading && !data ? (
        <Card><PageLoader /></Card>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data ? (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-5">
            {/* Connection state */}
            <Card className="relative overflow-hidden">
              <div className={cn("pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full blur-3xl", data.account ? "bg-success/20" : "bg-secondary/20")} />
              <div className="relative">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl", data.account ? "bg-success/15 text-success" : "bg-secondary/15 text-secondary")}>
                      <Send className="h-6 w-6" />
                    </span>
                    <div>
                      <h2 className="font-display text-xl font-bold">{data.account ? "Telegram привязан" : "Telegram не привязан"}</h2>
                      <p className="mt-0.5 text-sm text-muted">
                        {data.account
                          ? `Уведомления приходят в чат ${data.account.chatId}${data.account.username ? ` (@${data.account.username})` : ""}`
                          : "Привяжите аккаунт, чтобы дублировать важные уведомления в Telegram."}
                      </p>
                    </div>
                  </div>
                  {data.account ? <Badge tone="success"><CheckCircle2 className="mr-1 h-3 w-3" /> Активно</Badge> : <Badge tone="muted">Не подключено</Badge>}
                </div>

                {data.account && (
                  <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line/12 bg-ink/[0.025] px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted">Привязан {fmtDateTime(data.account.linkedAt)} · {fmtRelative(data.account.linkedAt)}</p>
                      <p className="mt-0.5 text-xs text-muted">Канал доставки: Telegram. Уведомления на сайте продолжают приходить всегда.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" size="sm" icon={<Send className="h-3.5 w-3.5" />} onClick={() => void sendTest()} loading={busy === "test"} disabled={busy !== null}>
                        Тест отправки
                      </Button>
                      <Button variant="ghost" size="sm" icon={<Unlink className="h-3.5 w-3.5" />} onClick={() => setConfirmUnlink(true)} loading={busy === "unlink"} disabled={busy !== null}>
                        Отвязать
                      </Button>
                    </div>
                  </div>
                )}

                {!data.account && (
                  <div className="mt-5 space-y-4">
                    {!data.configured && (
                      <div className="flex items-start gap-2.5 rounded-2xl border border-warning/25 bg-warning/[0.07] px-4 py-3 text-sm text-muted">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                        <span><span className="font-medium text-ink">Бот ещё не настроен на сервере.</span> Укажите <code className="kbd">TELEGRAM_BOT_TOKEN</code> в файле <code className="kbd">.env</code> и перезапустите приложение. После этого здесь появится ссылка на бота. Привязка через код работает и без бота — код можно отправить боту вручную, когда он будет запущен.</span>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                      <Button icon={<Link2 className="h-4 w-4" />} onClick={() => void generate()} loading={busy === "generate"}>
                        {pending ? "Создать новый код" : "Привязать Telegram"}
                      </Button>
                      {data.botUsername && (
                        <a href={`https://t.me/${data.botUsername}`} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5 text-sm">
                          <ExternalLink className="h-3.5 w-3.5" /> @{data.botUsername}
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {pending && !data.account && (
                  <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/[0.06] p-4">
                    <p className="text-sm font-semibold">Код привязки</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <code className="rounded-xl border border-primary/30 bg-[rgb(var(--c-bg))]/70 px-4 py-2.5 font-mono text-2xl font-bold tracking-[0.2em] text-accent">{pending.code}</code>
                      <Button variant="secondary" size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => void copy(pending.deepLink ? `/start link_${pending.code}` : pending.code)}>
                        {pending.deepLink ? "Скопировать команду" : "Скопировать код"}
                      </Button>
                    </div>
                    <ol className="mt-4 space-y-2 text-sm text-muted">
                      {pending.deepLink ? (
                        <>
                          <li className="flex gap-2"><span className="font-semibold text-accent">1.</span> Откройте бота <a href={pending.deepLink} target="_blank" rel="noopener noreferrer" className="link">@{pending.botUsername}</a> и нажмите «Start» — команда <code className="kbd">/start link_{pending.code}</code> подставится автоматически.</li>
                          <li className="flex gap-2"><span className="font-semibold text-accent">2.</span> Бот ответит подтверждением — обновите эту страницу, статус изменится на «Привязан».</li>
                        </>
                      ) : (
                        <>
                          <li className="flex gap-2"><span className="font-semibold text-accent">1.</span> Отправьте вашему Telegram-боту команду <code className="kbd">/start link_{pending.code}</code>.</li>
                          <li className="flex gap-2"><span className="font-semibold text-accent">2.</span> После запуска бота (<code className="kbd">npm run telegram</code>) и настройки токена обновите страницу — статус изменится на «Привязан».</li>
                        </>
                      )}
                      <li className="flex gap-2"><span className="font-semibold text-accent">3.</span> Код одноразовый и действует до <span className="font-medium text-ink">{fmtDateTime(pending.expiresAt)}</span>.</li>
                    </ol>
                    {!data.configured && (
                      <p className="mt-3 rounded-xl bg-warning/10 px-3 py-2 text-xs text-warning">
                        Без TELEGRAM_BOT_TOKEN бот не запустится и не сможет принять код. Код можно использовать позже — до истечения срока.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </Card>

            {/* What arrives */}
            <Card>
              <SectionTitle title="Какие уведомления приходят в Telegram" sub="Настраивается администратором в разделе «Настройки → Telegram»" />
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Отсутствие на занятии", "Родители узнают о пропуске сразу после сохранения журнала преподавателем.", <BellRing key="a" className="h-4 w-4" />],
                  ["Новые задания и проверка", "Ученики получают задание, а также оценку и отзыв преподавателя.", <CheckCircle2 key="b" className="h-4 w-4" />],
                  ["Достижения и XP", "Когда ученик открывает новое достижение или получает награду.", <Send key="c" className="h-4 w-4" />],
                  ["Расписание и напоминания", "Изменения расписания и напоминания о занятиях накануне.", <RefreshCw key="d" className="h-4 w-4" />],
                ].map(([title, text, icon]) => (
                  <div key={title as string} className="flex gap-3 rounded-2xl border border-line/10 bg-ink/[0.02] p-3.5">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-secondary/15 text-secondary">{icon}</span>
                    <div>
                      <p className="text-sm font-medium">{title as string}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{text as string}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-muted">
                Уведомления в Telegram отправляются через очередь: запись создаётся при событии, а воркер доставляет её и помечает как отправленную. Повторная отправка одного и того же уведомления исключена атомарным захватом записи в очереди.
              </p>
            </Card>

            {Array.isArray(data.recentDeliveries) && data.recentDeliveries.length > 0 && (
              <Card>
                <SectionTitle title="История доставок в Telegram" sub="Статус последних 10 отправок" />
                <div className="space-y-2">
                  {data.recentDeliveries.map((d: any) => (
                    <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-elevated/40 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{d.title}</p>
                        {d.error && <p className="truncate text-[11px] text-danger">{d.error}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge tone={d.status === "SENT" ? "success" : d.status === "FAILED" ? "danger" : "warning"}>
                          {d.status === "SENT" ? "Доставлено" : d.status === "FAILED" ? "Ошибка" : "В очереди"}
                        </Badge>
                        <span className="text-[11px] text-muted">{fmtRelative(d.sent_at || d.created_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Right column: status + admin tools */}
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <StatCard
                label="Статус бота"
                value={data.configured ? "Настроен" : "Не настроен"}
                hint={data.configured ? (data.botUsername ? `@${data.botUsername}` : "токен принят, имя бота загружается") : "нужен TELEGRAM_BOT_TOKEN"}
                icon={<Send className="h-5 w-5" />}
                tone={data.configured ? "success" : "warning"}
              />
              <StatCard
                label="Личный кабинет"
                value={data.account ? "Привязан" : "Не привязан"}
                hint={data.account ? `чат ${data.account.chatId}` : "привяжите Telegram по коду"}
                icon={<ShieldCheck className="h-5 w-5" />}
                tone={data.account ? "success" : "secondary"}
              />
            </div>

            {canProcess && (
              <Card>
                <SectionTitle title="Очередь доставки" sub="Только для администраторов центра" />
                <p className="text-xs leading-relaxed text-muted">
                  Воркер обрабатывает очередь уведомлений и ставит напоминания о занятиях на ближайшие 90 минут. В продакшене запускайте его по cron или держите процесс <code className="kbd">npm run telegram</code>.
                </p>
                <Button className="mt-4 w-full justify-center" icon={<Play className="h-4 w-4" />} onClick={() => void processQueue()} loading={busy === "process"}>
                  Обработать очередь сейчас
                </Button>
                {lastProcess && (
                  <div className="mt-4 space-y-1.5 rounded-2xl border border-line/12 bg-ink/[0.025] p-3.5 text-xs">
                    <p className="flex items-center justify-between"><span className="text-muted">Бот настроен</span><span>{lastProcess.configured ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <XCircle className="h-3.5 w-3.5 text-danger" />}</span></p>
                    <p className="flex items-center justify-between"><span className="text-muted">Поставлено напоминаний</span><span className="font-semibold">{lastProcess.queuedReminders ?? 0}</span></p>
                    <p className="flex items-center justify-between"><span className="text-muted">Отправлено</span><span className="font-semibold text-success">{lastProcess.sent ?? 0}</span></p>
                    <p className="flex items-center justify-between"><span className="text-muted">Ошибок доставки</span><span className="font-semibold text-danger">{lastProcess.failed ?? 0}</span></p>
                    <p className="flex items-center justify-between"><span className="text-muted">Пропущено (уже отправлено)</span><span className="font-semibold">{lastProcess.skipped ?? 0}</span></p>
                  </div>
                )}
              </Card>
            )}

            {canProcess && (
              <Card>
                <SectionTitle title="Запуск бота" sub="Long-polling, отдельный процесс" />
                <div className="space-y-3 text-sm">
                  <div className="rounded-xl border border-line/12 bg-[rgb(var(--c-bg))]/60 p-3 font-mono text-xs">
                    <p className="flex items-center gap-2 text-muted"><Terminal className="h-3.5 w-3.5" /> .env</p>
                    <p className="mt-1.5">TELEGRAM_BOT_TOKEN=123456:ABC…</p>
                    <p>TELEGRAM_POLLING=true</p>
                  </div>
                  <div className="rounded-xl border border-line/12 bg-[rgb(var(--c-bg))]/60 p-3 font-mono text-xs">
                    <p className="flex items-center gap-2 text-muted"><Terminal className="h-3.5 w-3.5" /> терминал</p>
                    <p className="mt-1.5">npm run telegram</p>
                  </div>
                  <p className="text-xs leading-relaxed text-muted">
                    Бот поддерживает команды <code className="kbd">/start</code>, <code className="kbd">/link КОД</code>, <code className="kbd">/unlink</code>, <code className="kbd">/status</code>, <code className="kbd">/help</code> и кнопку «Отвязать». Альтернатива polling — вебхук: укажите URL <code className="kbd">/api/telegram/webhook</code> и секрет <code className="kbd">TELEGRAM_WEBHOOK_SECRET</code>.
                  </p>
                </div>
              </Card>
            )}

            <div className="flex items-start gap-2.5 rounded-2xl border border-secondary/25 bg-secondary/[0.07] px-4 py-3 text-sm text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
              <span>Без токена бота платформа работает полностью: уведомления доступны в колокольчике на сайте и в журнале уведомлений. Telegram-доставка включается сразу после добавления токена — код уже готов.</span>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmUnlink}
        onClose={() => busy !== "unlink" && setConfirmUnlink(false)}
        onConfirm={unlink}
        loading={busy === "unlink"}
        title="Отвязать Telegram?"
        confirmLabel="Отвязать"
        message="Уведомления перестанут приходить в Telegram (на сайте они сохранятся)."
      />
    </div>
  );
}
