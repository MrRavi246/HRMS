import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Sparkles,
  Send,
  UserCheck,
  TrendingDown,
  AlertTriangle,
  FileSearch,
  CheckCircle,
  Lightbulb,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';

export const AIPanel: React.FC = () => {
  const { aiInsights, candidates, setModalState } = useHRMS();
  const [promptInput, setPromptInput] = useState('');
  const [messages, setMessages] = useState<
    { role: 'user' | 'assistant'; text: string; time: string }[]
  >([
    {
      role: 'assistant',
      text: "Hello Aarav, I am your CMK HRMS Intelligence Copilot. I've analyzed your team's attendance trends, hiring candidate matching scores, and leave schedules for September 2026. What would you like to inspect today?",
      time: '10:00 AM',
    },
  ]);

  const suggestedPrompts = [
    'Analyze candidate Vikram Sengupta match for Senior Full Stack role',
    'Forecast overtime cost impact for Engineering sprint Q3',
    'Summarize department leave overlap for upcoming festival week',
    'Check high attrition risk indicators across teams',
  ];

  const handleSend = () => {
    if (!promptInput.trim()) return;
    const userText = promptInput;
    setPromptInput('');
    const newMsg = {
      role: 'user' as const,
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, newMsg]);

    setTimeout(() => {
      let reply = "Based on our current HR dataset and policy parameters:";
      if (userText.toLowerCase().includes('vikram') || userText.toLowerCase().includes('candidate')) {
        reply = "Vikram Sengupta demonstrates a 96% match with our Senior Full Stack opening. Key strengths: 5.5 years in high-concurrency Laravel APIs, React 18, and PostgreSQL indexing. Recommendation: Fast-track to final cultural fit round.";
      } else if (userText.toLowerCase().includes('overtime') || userText.toLowerCase().includes('cost')) {
        reply = "Engineering overtime increased by 4.2 hours/employee over the last 14 days due to the v2.4 sprint deadline. Projected overtime payout is ₹1.45 Lakhs, which is within the quarterly contingency budget.";
      } else if (userText.toLowerCase().includes('leave') || userText.toLowerCase().includes('festival')) {
        reply = "From 10 Sep to 18 Sep, 7 out of 14 core backend engineers have requested leave. Recommendation: Request minimum 3 engineers to adjust shift schedules to ensure uninterrupted production on-call coverage.";
      } else {
        reply = "I've evaluated the parameters across all 428 active employee profiles. No major compliance violations or salary disparities were detected.";
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: reply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* 1. Top AI Predictive Insights Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {aiInsights.map((insight) => (
          <Card
            key={insight.id}
            className="flex flex-col justify-between bg-gradient-to-br from-white to-accent-50/40 border-accent-100/80"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-accent-100 text-accent-700 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <Badge variant="purple" dot>{insight.type.toUpperCase()}</Badge>
                </div>
                {insight.score && (
                  <span className="text-xs font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-md border border-brand-200/50">
                    {insight.score}% Conf.
                  </span>
                )}
              </div>
              <h4 className="text-sm font-bold text-primaryText mb-1">{insight.title}</h4>
              <p className="text-xs text-secondaryText leading-relaxed">{insight.description}</p>
            </div>

            {insight.actionLabel && (
              <div className="mt-4 pt-3 border-t border-accent-100/50">
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, candidateProfile: candidates[0] }))}
                  className="text-xs font-bold text-accent-700 hover:text-accent-800 flex items-center gap-1 hover:underline"
                >
                  {insight.actionLabel} →
                </button>
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* 2. Interactive AI Assistant Chat Interface */}
      <Card className="flex flex-col h-[520px] justify-between p-6">
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-primaryText">CMK HRMS AI Talent & Analytics Copilot</h3>
                <p className="text-xs text-secondaryText">Natural language queries against attendance, recruitment & payroll</p>
              </div>
            </div>
            <Badge variant="success" dot>Model v2.5 Online</Badge>
          </div>

          {/* Messages Stream */}
          <div className="py-4 space-y-3 overflow-y-auto max-h-[300px] pr-2">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex gap-3 text-xs ${
                  m.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {m.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-xl bg-accent-100 text-accent-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                )}
                <div
                  className={`p-3.5 rounded-2xl max-w-lg leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-brand-500 text-white rounded-tr-none'
                      : 'bg-slate-50 border border-slate-100 text-primaryText rounded-tl-none'
                  }`}
                >
                  <p>{m.text}</p>
                  <span
                    className={`block text-[10px] mt-1.5 ${
                      m.role === 'user' ? 'text-brand-100' : 'text-slate-400'
                    }`}
                  >
                    {m.time}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Suggested Prompts & Input Box */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-[11px] font-bold text-secondaryText flex items-center gap-1 shrink-0">
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Suggestions:
            </span>
            {suggestedPrompts.map((sp, i) => (
              <button
                key={i}
                onClick={() => {
                  setPromptInput(sp);
                }}
                className="text-[11px] bg-slate-50 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 px-3 py-1 rounded-full border border-slate-200 text-secondaryText whitespace-nowrap transition-colors"
              >
                {sp}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Ask anything about employee records, salary calculations, attrition, or candidates..."
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              className="flex-1 bg-slate-50 text-xs px-4 py-2.5 rounded-2xl border border-border focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10 outline-none transition-all"
            />
            <Button
              size="md"
              variant="primary"
              onClick={handleSend}
              icon={<Send className="w-4 h-4" />}
              className="px-5"
            >
              Ask AI
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};
