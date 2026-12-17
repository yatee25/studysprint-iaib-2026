import React, { useState } from 'react';
import { ArrowUpRight, Cpu, Send } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { SprintLiquidOrb, useSprintAssistant } from '../components/SprintAssistantDrawer';
import { localRuleAssistantProvider } from '../utils/analytics';

const PROMPTS = [
  'What should I study next?',
  'Summarise my last 7 days',
  'Which subjects are neglected?',
  'Where is my confidence lowest?',
];

export function AssistantPage() {
  const { sessions, prefersReducedMotion, navigate } = useStudy();
  const { messages, ask } = useSprintAssistant();
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    ask(input);
    setInput('');
  };

  return (
    <div className="space-y-9">
      <div className="border-b border-white/10 pb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.14em] text-[#C8B6FF] uppercase">
            Transparent Rule-Based Engine · Local Records Only
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-extrabold leading-[0.96] tracking-[-0.03em] text-[#F5F1E8]">
            SPRINT AI Assistant
          </h1>
          <p className="mt-3 text-sm text-[#F5F1E8]/72 max-w-2xl leading-relaxed">
            Grounded study recommendations computed directly from your saved browser records
            using deterministic rules — never fabricated and never pretending to call an
            external LLM.
          </p>
        </div>
        <SprintLiquidOrb reducedMotion={prefersReducedMotion} size="md" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-8 flex flex-col rounded-[30px] liquid-glass-strong overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-white/12 bg-[#0B0A12]/65 px-5 py-3.5 font-mono text-xs">
            <span className="flex items-center gap-2.5 text-[#C8B6FF]">
              <SprintLiquidOrb reducedMotion={prefersReducedMotion} />
              <span>{localRuleAssistantProvider.label}</span>
            </span>
            <span className="text-[#F5F1E8]/55 tabular-nums">
              {sessions.length} saved {sessions.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="min-h-[340px] max-h-[520px] overflow-y-auto p-5 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-2xl p-4 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-12 text-[#0B0A12] font-semibold'
                    : 'mr-6 border border-white/12 bg-[#0B0A12]/65 text-[#F5F1E8]/92'
                }`}
                style={
                  msg.role === 'user'
                    ? { background: 'linear-gradient(135deg, #FF7A3D 0%, #FF5470 100%)' }
                    : undefined
                }
              >
                <p>{msg.content}</p>
                {msg.highlights && msg.highlights.length > 0 && (
                  <ul className="mt-3 space-y-1 border-t border-white/10 pt-2.5 font-mono text-xs text-[#C8B6FF]">
                    {msg.highlights.map((h, i) => (
                      <li key={i}>· {h}</li>
                    ))}
                  </ul>
                )}
                {msg.recommendedAction && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(msg.recommendedAction!.page, {
                        prefillSubject: msg.recommendedAction!.prefillSubject,
                      })
                    }
                    className="mt-3 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D8F078] hover:underline"
                  >
                    <span>{msg.recommendedAction.label}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-white/10 px-5 py-3 flex flex-wrap gap-2">
            {PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => ask(prompt)}
                className="min-h-[36px] rounded-full border border-white/16 bg-[#0B0A12]/65 px-3.5 py-1.5 font-mono text-xs text-[#F5F1E8]/85 hover:border-[#C8B6FF] hover:text-[#C8B6FF] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-3 border-t border-white/12 bg-[#0B0A12]/70 p-4"
          >
            <label htmlFor="full-ai-input" className="sr-only">
              Ask SPRINT AI
            </label>
            <input
              id="full-ai-input"
              type="text"
              placeholder="Ask about your weekly summary, neglected subjects, or confidence..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 min-h-[44px] rounded-full border border-white/16 bg-[#131124] px-4 py-2 text-sm text-[#F5F1E8] placeholder:text-[#F5F1E8]/40 focus:outline-none focus:ring-2 focus:ring-[#C8B6FF]"
            />
            <button
              type="submit"
              className="liquid-btn-violet inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-2 font-display text-sm font-extrabold whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              <span>Ask</span>
            </button>
          </form>
        </section>

        <aside className="lg:col-span-4 liquid-glass rounded-[26px] p-6 space-y-4">
          <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-[#C8B6FF] uppercase">
            <Cpu className="h-4 w-4" />
            <span>How SPRINT AI Works</span>
          </div>
          <h2 className="font-display text-xl font-extrabold text-[#F5F1E8]">
            Honest, deterministic local rules
          </h2>
          <p className="text-sm leading-relaxed text-[#F5F1E8]/72">
            Rather than calling a paid API or pretending canned text comes from an LLM,
            this assistant evaluates your rolling 7-day hours, subject inactivity gaps, and
            confidence averages directly.
          </p>
          <ul className="space-y-2.5 font-mono text-xs text-[#F5F1E8]/65 border-t border-white/10 pt-4 leading-relaxed">
            <li>· Zero API keys or secrets in browser code.</li>
            <li>· Works offline with instant latency.</li>
            <li>· Built behind StudyAssistantProvider for future API integration.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
