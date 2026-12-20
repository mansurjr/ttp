"use client";
// Full AI Advisor chat layout & animations ported from dsat_front (TutorPage, ConversationList, TutorChat,
// TutorWelcome, ChatHeader, ChatThread, MessageBubble, Composer, NoticeCard).
// Preserves persistent Supabase history, server-side recall, URL ?c=<id>, and grounded DB cards/tasks.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { openConversation, removeConversation } from "@/app/(app)/advisor/actions";
import { Button } from "@/components/ui/button";
import { TextareaField } from "@/components/ui/field";
import { Icon, icons } from "@/components/ui/icons";
import { Sheet, SheetClose } from "@/components/ui/sheet";
import { advisorText as a } from "@/content/advisor";
import { date } from "@/lib/format";
import { AdvisorAnswer } from "./answer";
import { StepList } from "./steps";
import { readEvents } from "./stream";
import type { AdvisorAnswerView, ChatTurnInput, ConversationSummary, SavedMessage } from "./types";

interface UserTurn { id: number; role: "user"; text: string }
interface AdvisorTurn {
  id: number;
  messageId: string | null;
  role: "advisor";
  question: string;
  status: "working" | "done" | "stopped" | "error";
  steps: string[];
  answer: AdvisorAnswerView | null;
  reveal?: boolean;
  error: string | null;
  example: AdvisorAnswerView | null;
  dismissed: boolean;
}
type Turn = UserTurn | AdvisorTurn;

export interface ChatLimits {
  questionMaxChars: number;
  historyTurns: number;
  historyTurnMaxChars: number;
}

const STARTER_ICONS = [icons.funding, icons.matches, icons.nextMove, icons.calendar];

function hydrateMessages(saved: SavedMessage[]): { turns: Turn[]; nextId: number } {
  const turns: Turn[] = [];
  let id = 1;
  let lastQuestion = "";
  for (const msg of saved) {
    if (msg.role === "user" && msg.text) {
      lastQuestion = msg.text;
      turns.push({ id: id++, role: "user", text: msg.text });
    } else if (msg.role === "assistant" && msg.answer) {
      turns.push({
        id: id++,
        messageId: msg.id,
        role: "advisor",
        question: lastQuestion,
        status: "done",
        steps: [],
        answer: msg.answer,
        error: null,
        example: null,
        dismissed: false,
      });
    }
  }
  return { turns, nextId: id };
}

function syncUrl(conversationId: string | null) {
  if (typeof window === "undefined") return;
  const target = conversationId ? `/advisor?c=${encodeURIComponent(conversationId)}` : "/advisor";
  window.history.replaceState(null, "", target);
}

/** Local calendar date label matching groupConversations so timestamps never shift to UTC yesterday. */
function localCreatedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return date(iso.slice(0, 10));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return date(`${y}-${m}-${day}`);
}
/** Date groups matching dsat_front ConversationList: Today, Yesterday, Previous 7 days, Older. */
function groupConversations(items: ConversationSummary[]) {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const todayMs = startOfDay(now);
  const dayMs = 86_400_000;
  const buckets = {
    today: [] as ConversationSummary[],
    yesterday: [] as ConversationSummary[],
    week: [] as ConversationSummary[],
    older: [] as ConversationSummary[],
  };
  for (const item of items) {
    const t = startOfDay(new Date(item.createdAt));
    const diff = Math.round((todayMs - t) / dayMs);
    if (diff <= 0) buckets.today.push(item);
    else if (diff === 1) buckets.yesterday.push(item);
    else if (diff < 7) buckets.week.push(item);
    else buckets.older.push(item);
  }
  return [
    { label: a.historyGroups.today, items: buckets.today },
    { label: a.historyGroups.yesterday, items: buckets.yesterday },
    { label: a.historyGroups.week, items: buckets.week },
    { label: a.historyGroups.older, items: buckets.older },
  ].filter((g) => g.items.length > 0);
}

/** The last few turns before this one, used only before a conversation is persisted server-side. */
function historyBefore(turns: Turn[], id: number, limits: ChatLimits): ChatTurnInput[] {
  const history: ChatTurnInput[] = [];
  for (const turn of turns) {
    if (turn.id >= id) break;
    if (turn.role === "user") history.push({ role: "user", content: turn.text.slice(0, limits.historyTurnMaxChars) });
    else if (turn.answer?.message && !turn.answer.savedExample) history.push({ role: "assistant", content: turn.answer.message.slice(0, limits.historyTurnMaxChars) });
  }
  const last = history.slice(-limits.historyTurns);
  return last[0]?.role === "assistant" ? last.slice(1) : last;
}

function ConversationSidebar({
  conversations,
  activeId,
  loadingId,
  deletingId,
  closeOnSelect = false,
  onNew,
  onSelect,
  onDelete,
}: {
  conversations: ConversationSummary[];
  activeId: string | null;
  loadingId: string | null;
  deletingId: string | null;
  closeOnSelect?: boolean;
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const groups = groupConversations(conversations);
  const newBtn = (
    <Button
      variant="unstyled"
      onClick={onNew}
      aria-current={!activeId ? "page" : undefined}
      className="flex h-9 w-full shrink-0 cursor-pointer items-center gap-2 rounded-full bg-surface px-3.5 text-sm font-medium text-navy outline-none hover:bg-line/70"
    >
      <Icon icon={icons.edit} size={15} className="text-muted" />
      {a.newChat}
    </Button>
  );

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-2 p-2.5">
      {closeOnSelect ? <SheetClose asChild>{newBtn}</SheetClose> : newBtn}
      <nav aria-label={a.historyTitle} className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
        {groups.length === 0 ? (
          <p className="px-3 pt-4 text-sm text-muted">{a.historyEmpty}</p>
        ) : (
          groups.map((group) => (
            <div key={group.label}>
              <p className="px-3 pt-3 pb-1 text-xs font-medium text-muted">{group.label}</p>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const active = item.id === activeId;
                  const selectBtn = (
                    <Button
                      variant="unstyled"
                      disabled={loadingId === item.id}
                      onClick={() => onSelect(item.id)}
                      aria-current={active ? "page" : undefined}
                      className="min-w-0 flex-1 cursor-pointer text-left outline-none"
                    >
                      <span className="block truncate text-[14px] font-medium text-ink">
                        {loadingId === item.id ? a.loadingChat : item.title}
                      </span>
                      <span className="block truncate text-xs text-muted">{localCreatedDate(item.createdAt)}</span>
                    </Button>
                  );
                  return (
                    <li
                      key={item.id}
                      className={`group flex items-center gap-1 rounded-2xl px-3 py-2 transition-colors duration-150 ${
                        active ? "bg-surface" : "hover:bg-surface/70"
                      }`}
                    >
                      {closeOnSelect ? <SheetClose asChild>{selectBtn}</SheetClose> : selectBtn}
                      <Button
                        variant="unstyled"
                        disabled={deletingId === item.id}
                        onClick={() => onDelete(item.id)}
                        aria-label={`${a.deleteChat}: ${item.title}`}
                        title={a.deleteChat}
                        className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted opacity-70 hover:bg-bad-soft hover:text-bad hover:opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                      >
                        <Icon icon={icons.trash} size={14} />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </nav>
    </div>
  );
}

function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  busy,
  maxChars,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onStop: () => void;
  busy: boolean;
  maxChars: number;
}) {
  const canSend = !busy && value.trim().length > 0;
  const remaining = maxChars - value.length;

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (canSend) event.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <div className="chat-box rounded-[26px] border border-line bg-card p-2 pl-4 shadow-2xs transition-colors duration-150 focus-within:border-line-strong">
        <div className="flex items-end gap-2">
          <TextareaField
            id="advisor-question"
            label={a.input.label}
            hideLabel
            value={value}
            onChange={(next) => onChange(next.slice(0, maxChars))}
            onKeyDown={onKeyDown}
            maxLength={maxChars}
            rows={1}
            placeholder={a.input.placeholder}
            className="min-w-0 flex-1 gap-0"
            textareaClassName="max-h-52 min-h-9 w-full resize-none bg-transparent py-1.5 text-base leading-6 text-ink outline-none [field-sizing:content] placeholder:text-muted sm:text-[15px]"
          />
          {remaining < 100 ? (
            <span className="shrink-0 self-center text-xs text-muted tabular-nums">{a.input.counter(remaining)}</span>
          ) : null}
          {busy ? (
            <Button
              variant="unstyled"
              onClick={onStop}
              aria-label={a.input.stop}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-navy text-page hover:opacity-85"
            >
              <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true">
                <rect width="12" height="12" rx="2.5" />
              </svg>
            </Button>
          ) : (
            <Button
              type="submit"
              variant="unstyled"
              disabled={!canSend}
              aria-label={a.input.send}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-blue text-white disabled:cursor-default disabled:opacity-45"
            >
              <Icon icon={icons.send} size={18} />
            </Button>
          )}
        </div>
      </div>
      <p className="mt-2.5 text-center text-xs text-muted">{a.privacy}</p>
    </form>
  );
}

function Welcome({
  firstName,
  disabled,
  onPick,
  children,
}: {
  firstName: string | null;
  disabled: boolean;
  onPick: (question: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <section aria-labelledby="advisor-empty" className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center px-4 pt-8 pb-12 sm:px-6">
        <div className="tutor-welcome-enter mb-7 text-center">
          <div className="mb-4 flex flex-col items-center gap-2.5">
            <div className="flex size-16 items-center justify-center rounded-full bg-info-soft">
              {/* eslint-disable-next-line @next/next/no-img-element -- official TopTierPrep mark */}
              <img src="/brand/toptier-mark.svg" alt="" aria-hidden="true" width={44} height={44} className="rounded-full shadow-xs" />
            </div>
            <p className="text-xs font-semibold text-blue">
              {firstName ? a.greeting(firstName) : a.greetingAnon}
            </p>
          </div>
          <h2 id="advisor-empty" className="font-display text-[26px] font-semibold tracking-tight text-navy sm:text-[32px]">
            {a.emptyTitle}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">{a.emptySub}</p>
        </div>

        {children}

        <div className="tutor-welcome-enter mt-4 flex flex-wrap justify-center gap-2">
          {a.suggestions.map((question, index) => (
            <Button
              key={question}
              variant="unstyled"
              disabled={disabled}
              onClick={() => onPick(question)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-line bg-card px-3.5 py-1.5 text-left text-[13px] font-medium text-ink shadow-2xs hover:bg-surface hover:text-navy disabled:pointer-events-none disabled:opacity-50"
            >
              <Icon icon={STARTER_ICONS[index % STARTER_ICONS.length]} size={15} className="text-muted" />
              {question}
            </Button>
          ))}
        </div>
      </section>
    </div>
  );
}

function NoticeCard({ turn, disabled, onRetry, onDismiss, onAsk }: {
  turn: AdvisorTurn;
  disabled: boolean;
  onRetry: () => void;
  onDismiss: () => void;
  onAsk: (question: string) => void;
}) {
  if (turn.example) {
    return (
      <div className="space-y-4">
        <AdvisorAnswer answer={turn.example} onAsk={onAsk} disabled={disabled} showFollowUps={false} />
        <Button variant="secondary" onClick={onRetry} disabled={disabled} className="px-4 py-2">
          <Icon icon={icons.refresh} size={15} />
          {a.errors.retry}
        </Button>
      </div>
    );
  }
  if (turn.dismissed) return null;
  return (
    <div role="alert" className="tutor-msg-enter flex gap-3 rounded-xl border border-warn/30 bg-warn-soft/75 p-4 text-warn">
      <Icon icon={icons.warning} size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-semibold">{a.errors.busyTitle}</p>
        <p className="text-sm leading-relaxed">{turn.error ?? a.errors.busy}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button variant="primarySmall" onClick={onRetry} disabled={disabled}>
            <Icon icon={icons.refresh} size={15} />
            {a.errors.retry}
          </Button>
          <Button
            variant="unstyled"
            onClick={onDismiss}
            className="inline-flex cursor-pointer items-center justify-center rounded-full px-3.5 py-2 text-sm font-medium text-warn hover:bg-warn/10"
          >
            {a.errors.dismiss}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AdvisorChat({
  firstName,
  initialConversations = [],
  initialConversationId = null,
  initialMessages = [],
  limits,
}: {
  firstName: string | null;
  initialConversations?: ConversationSummary[];
  initialConversationId?: string | null;
  initialMessages?: SavedMessage[];
  limits: ChatLimits;
}) {
  const [turns, setTurns] = useState<Turn[]>(() => hydrateMessages(initialMessages).turns);
  const [conversations, setConversations] = useState<ConversationSummary[]>(initialConversations);
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId);
  const [loadingChatId, setLoadingChatId] = useState<string | null>(null);
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const nextId = useRef(initialMessages.length + 1);
  const controller = useRef<AbortController | null>(null);
  const activeTurnId = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const working = turns.some((t) => t.role === "advisor" && t.status === "working");

  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    const el = scrollRef.current;
    const thread = el?.firstElementChild;
    if (!el || !thread) return;

    // Follow the text until the reader scrolls up. Tall cards should land on their first heading.
    let following = true;
    const onScroll = () => {
      following = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    };
    const resize = new ResizeObserver(() => {
      if (!following) return;
      const cards = thread.lastElementChild?.querySelector<HTMLElement>("[data-advisor-cards]");
      el.scrollTop = cards ? Math.max(el.scrollTop, cards.offsetTop - 12) : el.scrollHeight;
    });
    el.scrollTop = el.scrollHeight;
    el.addEventListener("scroll", onScroll);
    resize.observe(thread);
    return () => {
      el.removeEventListener("scroll", onScroll);
      resize.disconnect();
    };
  }, [turns.length, conversationId]);

  const patch = (id: number, change: (turn: AdvisorTurn) => Partial<AdvisorTurn>) =>
    setTurns((all) => all.map((t) => (t.id === id && t.role === "advisor" ? { ...t, ...change(t) } : t)));

  async function run(id: number, question: string, history: ChatTurnInput[], currentConversationId: string | null) {
    const abort = new AbortController();
    controller.current = abort;
    activeTurnId.current = id;
    const timeout = setTimeout(() => abort.abort("timeout"), 55_000);
    let finished = false;
    try {
      const response = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history, ...(currentConversationId ? { conversationId: currentConversationId } : {}) }),
        signal: abort.signal,
      });
      for await (const event of readEvents(response)) {
        if (event.type === "step") patch(id, (t) => ({ steps: [...t.steps, event.text] }));
        else if (event.type === "answer") {
          finished = true;
          const reveal = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          patch(id, () => ({ status: "done", answer: event.answer, reveal, messageId: event.messageId ?? null }));
          if (event.conversationId) {
            const savedId = event.conversationId;
            setConversationId(savedId);
            syncUrl(savedId);
            setConversations((all) => {
              if (all.some((item) => item.id === savedId)) return all;
              return [{ id: savedId, title: event.title ?? question.slice(0, 60), createdAt: new Date().toISOString() }, ...all];
            });
          }
        } else {
          finished = true;
          patch(id, () => ({ status: "error", error: event.message, example: event.example }));
        }
      }
    } catch {
      if (abort.signal.aborted && abort.signal.reason !== "timeout") return;
    } finally {
      clearTimeout(timeout);
      if (activeTurnId.current === id) activeTurnId.current = null;
    }
    if (!finished) patch(id, () => ({ status: "error", error: a.errors.busy, example: null }));
  }

  function stop() {
    const id = activeTurnId.current;
    controller.current?.abort("user");
    if (id != null) patch(id, () => ({ status: "stopped" }));
    activeTurnId.current = null;
  }

  function newChat() {
    controller.current?.abort("reset");
    activeTurnId.current = null;
    setTurns([]);
    setConversationId(null);
    setDraft("");
    setHistoryError(null);
    syncUrl(null);
  }

  async function selectChat(id: string) {
    controller.current?.abort("switch");
    activeTurnId.current = null;
    setLoadingChatId(id);
    setHistoryError(null);
    try {
      const result = await openConversation(id);
      if (!result.ok) {
        setHistoryError(a.openChatError);
        return;
      }
      const next = hydrateMessages(result.messages);
      nextId.current = next.nextId;
      setTurns(next.turns);
      setConversationId(id);
      setDraft("");
      syncUrl(id);
    } catch {
      setHistoryError(a.openChatError);
    } finally {
      setLoadingChatId(null);
    }
  }

  async function deleteChat(id: string) {
    setDeletingChatId(id);
    try {
      const result = await removeConversation(id);
      if (!result.ok) return;
      setConversations((all) => all.filter((item) => item.id !== id));
      if (id === conversationId) newChat();
    } finally {
      setDeletingChatId(null);
    }
  }

  function ask(text: string) {
    const question = text.trim().slice(0, limits.questionMaxChars);
    if (!question || working) return;
    const userId = nextId.current++;
    const advisorId = nextId.current++;
    const history = historyBefore(turns, userId, limits);
    setHistoryError(null);
    setTurns((all) => [
      ...all,
      { id: userId, role: "user", text: question },
      { id: advisorId, messageId: null, role: "advisor", question, status: "working", steps: [], answer: null, error: null, example: null, dismissed: false },
    ]);
    setDraft("");
    void run(advisorId, question, history, conversationId);
  }

  function retry(turn: AdvisorTurn) {
    if (working) return;
    patch(turn.id, () => ({ status: "working", steps: [], error: null, example: null, dismissed: false }));
    void run(turn.id, turn.question, historyBefore(turns, turn.id - 1, limits), conversationId);
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(draft);
  };

  const composer = (
    <Composer
      value={draft}
      onChange={setDraft}
      onSubmit={submit}
      onStop={stop}
      busy={working}
      maxChars={limits.questionMaxChars}
    />
  );

  const firstQuestion = turns.find((t): t is UserTurn => t.role === "user")?.text;
  const userTyping = draft.trim().length > 0;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 gap-3">
      {/* Desktop conversation sidebar matching dsat_front TutorPage */}
      <aside className="hidden w-[280px] shrink-0 overflow-hidden rounded-2xl border border-line bg-card lg:flex">
        <ConversationSidebar
          conversations={conversations}
          activeId={conversationId}
          loadingId={loadingChatId}
          deletingId={deletingChatId}
          onNew={newChat}
          onSelect={selectChat}
          onDelete={deleteChat}
        />
      </aside>

      {/* Main chat canvas */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-card/85">
        <header className="flex shrink-0 items-center gap-2 px-3 pt-3 pb-1 sm:px-4">
          <div className="lg:hidden">
            <Sheet
              title={a.historyTitle}
              description={a.historyDesc}
              closeLabel={a.closeHistory}
              trigger={
                <Button
                  variant="unstyled"
                  aria-label={a.history}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-card px-3 text-sm font-medium text-navy hover:border-blue hover:text-blue"
                >
                  <Icon icon={icons.history} size={15} />
                  {a.history}
                </Button>
              }
            >
              <ConversationSidebar
                conversations={conversations}
                activeId={conversationId}
                loadingId={loadingChatId}
                deletingId={deletingChatId}
                closeOnSelect
                onNew={newChat}
                onSelect={selectChat}
                onDelete={deleteChat}
              />
            </Sheet>
          </div>

          <div className="flex h-9 min-w-0 items-center gap-2 rounded-full border border-line bg-card px-3.5 shadow-2xs">
            {/* eslint-disable-next-line @next/next/no-img-element -- official TopTierPrep mark */}
            <img src="/brand/toptier-mark.svg" alt="" aria-hidden="true" width={18} height={18} className="rounded-[5px]" />
            <span className="truncate text-[14px] font-medium text-ink">{firstQuestion ?? a.newChatTitle}</span>
          </div>

          <span className="flex-1" />

          {turns.length > 0 ? (
            <Button
              variant="unstyled"
              onClick={newChat}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-sm font-medium text-navy hover:border-blue hover:text-blue lg:hidden"
            >
              <Icon icon={icons.edit} size={14} />
              {a.newChat}
            </Button>
          ) : null}
        </header>

        {historyError ? <p role="alert" className="px-4 pt-2 text-sm text-bad">{historyError}</p> : null}

        {turns.length === 0 ? (
          <Welcome firstName={firstName} disabled={working} onPick={ask}>
            {composer}
          </Welcome>
        ) : (
          <>
            <div ref={scrollRef} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
              <ol aria-label={a.conversation} aria-live="polite" className="mx-auto w-full max-w-3xl flex-1 space-y-7 px-4 pt-4 pb-6 sm:px-6">
                {turns.map((turn, index) => {
                  const isLastTurn = index === turns.length - 1;
                  return turn.role === "user" ? (
                    <li key={turn.id} className="tutor-msg-enter ml-auto max-w-[85%]">
                      <span className="sr-only">{a.you}: </span>
                      <p className="whitespace-pre-line break-words rounded-[18px] border border-line bg-card px-4 py-2.5 text-[15px] leading-relaxed text-ink shadow-2xs">
                        {turn.text}
                      </p>
                    </li>
                  ) : (
                    <li key={turn.id} className="min-w-0 space-y-4">
                      <span className="sr-only">{a.advisor}: </span>
                      {/* Shown only while working; completely removed once the answer arrives */}
                      <StepList steps={turn.steps} working={turn.status === "working"} />
                      {turn.status === "done" && turn.answer ? (
                        <AdvisorAnswer
                          answer={turn.answer}
                          reveal={isLastTurn && turn.reveal}
                          onAsk={ask}
                          disabled={working}
                          showFollowUps={isLastTurn && !working && !userTyping}
                          conversationId={conversationId}
                          messageId={turn.messageId}
                        />
                      ) : null}
                      {turn.status === "stopped" ? (
                        <div className="tutor-msg-enter flex flex-wrap items-center gap-3 text-xs text-muted">
                          <span>{a.input.stopped}</span>
                          <Button variant="link" onClick={() => retry(turn)} disabled={working} className="min-h-0">
                            {a.errors.retry}
                          </Button>
                        </div>
                      ) : null}
                      {turn.status === "error" ? (
                        <NoticeCard
                          turn={turn}
                          disabled={working}
                          onRetry={() => retry(turn)}
                          onDismiss={() => patch(turn.id, () => ({ dismissed: true }))}
                          onAsk={ask}
                        />
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="mx-auto w-full max-w-3xl shrink-0 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
              {composer}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
