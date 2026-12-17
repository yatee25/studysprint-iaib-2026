import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Send, X } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { AssistantMessage } from '../types/study';
import { localRuleAssistantProvider } from '../utils/analytics';
import { createStableId } from '../utils/storage';

const QUICK_PROMPTS = [
  'What should I study next?',
  'Summarise my last 7 days',
  'Which subjects are neglected?',
  'Where is my confidence lowest?',
];

export function SprintLiquidOrb({
  reducedMotion = false,
  size = 'sm',
}: {
  reducedMotion?: boolean;
  size?: 'sm' | 'md';
}) {
  const dim = size === 'md' ? 'h-10 w-10' : 'h-7 w-7';
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${dim} ${
        reducedMotion ? '' : 'animate-liquid-morph'
      }`}
      style={{
        background:
          'radial-gradient(circle at 30% 28%, #FFFFFF 0%, #C8B6FF 30%, #8B5CF6 64%, #FF5470 100%)',
        boxShadow: '0 0 18px rgba(139, 92, 246, 0.55)',
      }}
    >
      <span
        className="h-2 w-2 rounded-full bg-white/85"
        style={{ transform: 'translate(-22%, -24%)' }}
      />
    </span>
  );
}

export function useSprintAssistant() {
  const { sessions, settings, todayStr } = useStudy();
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    {
      id: 'welcome-msg',
      role: 'assistant',
      timestamp: new Date().toISOString(),
      ...localRuleAssistantProvider.respond(
        'Summarise my last 7 days',
        sessions,
        settings,
        todayStr
      ),
    },
  ]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome-msg') {
        return [
          {
            id: 'welcome-msg',
            role: 'assistant',
            timestamp: new Date().toISOString(),
            ...localRuleAssistantProvider.respond(
              'Summarise my last 7 days',
              sessions,
              settings,
              todayStr
            ),
          },
        ];
      }
      return prev;
    });
  }, [sessions, settings, todayStr]);

  const ask = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: AssistantMessage = {
      id: createStableId('usr'),
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
      source: 'rule-engine',
    };

    const reply = localRuleAssistantProvider.respond(trimmed, sessions, settings, todayStr);
    const botMsg: AssistantMessage = {
      id: createStableId('ast'),
      role: 'assistant',
      timestamp: new Date().toISOString(),
      ...reply,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  return { messages, ask };
}

export function SprintAssistantDrawer() {
  const { assistantOpen, setAssistantOpen, prefersReducedMotion, navigate } = useStudy();
  const { messages, ask } = useSprintAssistant();
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, assistantOpen]);

  if (!assistantOpen) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    ask(input);
    setInput('');
  };

  return (
    <aside
      aria-label="SPRINT AI Assistant Panel"
      role="dialog"
      aria-modal="false"
      className="fixed bottom-4 right-4 z-50 flex h-[540px] max-h-[82vh] w-[calc(100vw-2rem)] sm:w-[412px] flex-col rounded-[28px] liquid-glass-strong shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/12 bg-[#0B0A12]/65 px-4 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <SprintLiquidOrb reducedMotion={prefersReducedMotion} />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-extrabold tracking-wide text-[#F5F1E8] leading-none">
              SPRINT AI
            </h2>
            <p className="mt-1 font-mono text-[10px] text-[#C8B6FF] truncate">
              {localRuleAssistantProvider.label}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAssistantOpen(false);
              navigate('assistant');
            }}
            className="rounded-full px-2.5 py-1 font-mono text-[11px] text-[#F5F1E8]/75 hover:bg-white/10 hover:text-[#C8B6FF] whitespace-nowrap"
          >
            Full View
          </button>
          <button
            type="button"
            onClick={() => setAssistantOpen(false)}
            aria-label="Close SPRINT AI panel"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#F5F1E8]/70 hover:bg-white/10 hover:text-[#F5F1E8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="border-b border-white/10 bg-[#8B5CF6]/12 px-4 py-2 font-mono text-[10px] text-[#C8B6FF]">
        Local rule engine · Analyses saved browser sessions directly
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-2xl p-3.5 text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'ml-8 text-[#0B0A12] font-semibold'
                : 'mr-4 border border-white/12 bg-[#0B0A12]/68 text-[#F5F1E8]/92'
            }`}
            style={
              msg.role === 'user'
                ? { background: 'linear-gradient(135deg, #FF7A3D 0%, #FF5470 100%)' }
                : undefined
            }
          >
            <p>{msg.content}</p>
            {msg.highlights && msg.highlights.length > 0 && (
              <ul className="mt-2.5 space-y-1 border-t border-white/10 pt-2 font-mono text-[11px] text-[#C8B6FF]">
                {msg.highlights.map((h, i) => (
                  <li key={i}>· {h}</li>
                ))}
              </ul>
            )}
            {msg.recommendedAction && (
              <button
                type="button"
                onClick={() => {
                  setAssistantOpen(false);
                  navigate(msg.recommendedAction!.page, {
                    prefillSubject: msg.recommendedAction!.prefillSubject,
                  });
                }}
                className="mt-3 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D8F078] hover:underline"
              >
                <span>{msg.recommendedAction.label}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 px-3 py-2.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => ask(q)}
            className="shrink-0 rounded-full border border-white/14 bg-[#0B0A12]/65 px-3 py-1.5 font-mono text-[11px] text-[#F5F1E8]/82 hover:border-[#C8B6FF] hover:text-[#C8B6FF] whitespace-nowrap"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-white/12 bg-[#0B0A12]/70 p-3"
      >
        <label htmlFor="drawer-ai-input" className="sr-only">
          Ask SPRINT AI a question about your study records
        </label>
        <input
          id="drawer-ai-input"
          type="text"
          placeholder="Ask about trends, gaps, or next priority..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 min-h-[40px] rounded-full border border-white/16 bg-[#131124] px-4 py-1.5 text-xs text-[#F5F1E8] placeholder:text-[#F5F1E8]/40 focus:outline-none focus:ring-2 focus:ring-[#C8B6FF]"
        />
        <button
          type="submit"
          aria-label="Send prompt to SPRINT AI"
          className="liquid-btn-violet flex h-[40px] w-[40px] items-center justify-center rounded-full shrink-0"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
}
