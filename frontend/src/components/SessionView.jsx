import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import MathMessage from "./MathMessage.jsx";

export default function SessionView({ conceptId, onClose }) {
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    api.startSession(conceptId).then(({ session_id, message }) => {
      setSessionId(session_id);
      setMessages([{ role: "assistant", content: message }]);
    });
  }, [conceptId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    if (!input.trim() || busy) return;
    const userMessage = input.trim();
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setInput("");
    setBusy(true);

    try {
      const { message, completed } = await api.sendMessage(sessionId, userMessage);
      setMessages((prev) => [...prev, { role: "assistant", content: message }]);
      if (completed) {
        const result = await api.getSessionSummary(sessionId);
        setSummary(result);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[600px] flex-col rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <span className="text-sm font-medium text-slate-900">Study session</span>
        <button onClick={onClose} className="text-sm text-slate-400 hover:text-slate-700">
          Close
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                m.role === "user" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-900"
              }`}
            >
              <MathMessage content={m.content} invert={m.role === "user"} />
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {summary ? (
        <div className="border-t border-slate-200 p-4 text-sm">
          <p className="font-medium text-slate-900">Session complete</p>
          <p className="text-slate-500">
            Confidence: {Math.round((summary.confidence_before ?? 0) * 100)}% →{" "}
            {Math.round((summary.confidence_after ?? 0) * 100)}%
          </p>
        </div>
      ) : (
        <div className="flex gap-2 border-t border-slate-200 p-3">
          <input
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            placeholder="Type your answer..."
            value={input}
            disabled={busy || !sessionId}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
          />
          <button
            onClick={send}
            disabled={busy || !sessionId}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Send
          </button>
        </div>
      )}
    </div>
  );
}
