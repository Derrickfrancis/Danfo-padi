"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLanguage, useT } from "@/hooks/useLanguage";
import { HELP_LIMITS, type HelpMessage } from "@/lib/help-chat";
import type { MessageKey } from "@/lib/messages";
import { primaryButton } from "@/lib/ui";

const FAILURE_KEYS: Record<string, MessageKey> = {
  off: "help.off",
  busy: "help.busy",
  invalid: "help.invalid",
  failed: "help.failed",
};

const SUGGESTIONS: MessageKey[] = ["help.try1", "help.try2", "help.try3"];

// The help chat. The conversation lives only in this screen: it is not saved, and leaving the
// screen forgets it. Each question is sent with the conversation so far, so answers have context.
export function HelpChat() {
  const t = useT();
  const lang = useLanguage();
  const [messages, setMessages] = useState<HelpMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);

  // Keep the newest words in view as the answer arrives.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, sending]);

  // Leaving the screen stops an answer that is still arriving.
  useEffect(() => () => request.current?.abort(), []);

  const full = messages.length + 2 > HELP_LIMITS.maxMessages;

  async function ask(question: string) {
    const text = question.trim().slice(0, HELP_LIMITS.maxQuestionChars);
    if (text === "" || sending) return;
    if (full) {
      setProblem("help.full");
      return;
    }
    const history: HelpMessage[] = [
      ...messages.map((m) => ({
        role: m.role,
        content: m.content.slice(0, HELP_LIMITS.maxAnswerChars),
      })),
      { role: "user", content: text },
    ];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setProblem(null);
    setSending(true);

    const controller = new AbortController();
    request.current = controller;
    let answer = "";
    let failure: MessageKey | null = null;
    try {
      const res = await fetch("/api/help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang, messages: history }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => null)) as { code?: string } | null;
        failure = FAILURE_KEYS[data?.code ?? ""] ?? "help.failed";
      } else {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          answer += decoder.decode(value, { stream: true });
          const shown = answer;
          setMessages([...history, { role: "assistant", content: shown }]);
        }
        answer += decoder.decode();
        if (answer.trim() === "") failure = "help.failed";
      }
    } catch {
      if (controller.signal.aborted) return;
      failure = answer === "" ? "help.failed" : null;
    } finally {
      if (request.current === controller) request.current = null;
      setSending(false);
    }

    if (failure) {
      // Take the unanswered question back out, and put it in the box so it can be sent again.
      setMessages(messages);
      setInput(text);
      setProblem(failure);
    } else {
      setMessages([...history, { role: "assistant", content: answer.trim() }]);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  function startOver() {
    request.current?.abort();
    setMessages([]);
    setProblem(null);
    setSending(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-6 pb-4" aria-live="polite">
        <p className="max-w-[85%] self-start rounded-card bg-primary-light px-4 py-3 text-[15px] leading-normal">
          {t("help.intro")}
        </p>

        {messages.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((key) => (
              <button
                key={key}
                type="button"
                className="min-h-11 rounded-pill border border-line-mid bg-surface px-4 py-2 text-left text-sm font-semibold text-accent"
                onClick={() => void ask(t(key))}
              >
                {t(key)}
              </button>
            ))}
          </div>
        )}

        {messages.map((m, index) =>
          m.role === "user" ? (
            <p
              key={index}
              className="max-w-[85%] self-end rounded-card bg-primary px-4 py-3 text-[15px] leading-normal whitespace-pre-wrap text-white"
            >
              {m.content}
            </p>
          ) : m.content === "" ? (
            <p key={index} role="status" className="self-start px-1 text-sm text-muted motion-safe:animate-pulse">
              {t("help.thinking")}
            </p>
          ) : (
            <p
              key={index}
              className="max-w-[85%] self-start rounded-card bg-primary-light px-4 py-3 text-[15px] leading-normal whitespace-pre-wrap"
            >
              {m.content}
            </p>
          ),
        )}

        {problem && (
          <p role="alert" className="text-sm font-semibold text-accent">
            {t(problem)}
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="flex flex-col gap-2 border-t border-line-soft px-6 pt-3 pb-3">
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="help-question">
            {t("help.placeholder")}
          </label>
          <input
            id="help-question"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("help.placeholder")}
            maxLength={HELP_LIMITS.maxQuestionChars}
            autoComplete="off"
            className="h-[52px] min-w-0 flex-1 rounded-field border border-line-mid bg-surface px-4 text-base text-ink"
          />
          <button
            type="submit"
            className={`${primaryButton} w-auto! px-5`}
            disabled={sending || input.trim() === ""}
          >
            {t("help.send")}
          </button>
        </div>
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs leading-normal text-muted">{t("help.disclaimer")}</p>
          {messages.length > 0 && (
            <button
              type="button"
              className="min-h-11 flex-none border-0 bg-transparent px-1 text-xs font-bold text-accent"
              onClick={startOver}
            >
              {t("help.clear")}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
