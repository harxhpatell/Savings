import React, { useState, useEffect, useCallback } from "react";
import { Zap, Plus, Trash2, RadioTower, SlidersHorizontal, ExternalLink, ChevronRight, X } from "lucide-react";

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function formatDate(key) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
function rupee(n) { return `₹${Math.round(n).toLocaleString("en-IN")}`; }

export default function SavingsPassbook() {
  const [loaded, setLoaded] = useState(false);
  const [dailyLimit, setDailyLimit] = useState(200);
  const [upiId, setUpiId] = useState("");
  const [expenses, setExpenses] = useState([]);
  const [history, setHistory] = useState([]);
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [limitDraft, setLimitDraft] = useState("200");
  const [upiDraft, setUpiDraft] = useState("");
  const [justClosed, setJustClosed] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const settingsRes = await window.storage.get("settings").catch(() => null);
        if (settingsRes?.value) {
          const s = JSON.parse(settingsRes.value);
          setDailyLimit(s.dailyLimit ?? 200);
          setLimitDraft(String(s.dailyLimit ?? 200));
          setUpiId(s.upiId ?? "");
          setUpiDraft(s.upiId ?? "");
        }
      } catch (e) {}
      try {
        const todayRes = await window.storage.get("today").catch(() => null);
        if (todayRes?.value) {
          const t = JSON.parse(todayRes.value);
          if (t.date === todayKey()) setExpenses(t.expenses || []);
        }
      } catch (e) {}
      try {
        const histRes = await window.storage.get("history").catch(() => null);
        if (histRes?.value) setHistory(JSON.parse(histRes.value));
      } catch (e) {}
      setLoaded(true);
    })();
  }, []);

  const persistToday = useCallback(async (list) => {
    try { await window.storage.set("today", JSON.stringify({ date: todayKey(), expenses: list })); } catch (e) {}
  }, []);
  const persistSettings = useCallback(async (limit, upi) => {
    try { await window.storage.set("settings", JSON.stringify({ dailyLimit: limit, upiId: upi })); } catch (e) {}
  }, []);
  const persistHistory = useCallback(async (list) => {
    try { await window.storage.set("history", JSON.stringify(list.slice(0, 90))); } catch (e) {}
  }, []);

  const spentToday = expenses.reduce((s, e) => s + e.amount, 0);
  const leftover = Math.max(0, dailyLimit - spentToday);
  const overspent = spentToday > dailyLimit;
  const pct = Math.min(100, (spentToday / dailyLimit) * 100);

  const addExpense = () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { setError("Enter an amount above zero"); return; }
    setError("");
    const entry = { id: Date.now(), desc: desc.trim() || "Expense", amount: amt };
    const next = [...expenses, entry];
    setExpenses(next);
    persistToday(next);
    setDesc(""); setAmount("");
  };
  const removeExpense = (id) => {
    const next = expenses.filter((e) => e.id !== id);
    setExpenses(next);
    persistToday(next);
  };
  const saveSettings = () => {
    const lim = parseFloat(limitDraft);
    if (!lim || lim <= 0) { setError("Daily limit must be above zero"); return; }
    setError("");
    setDailyLimit(lim);
    setUpiId(upiDraft.trim());
    persistSettings(lim, upiDraft.trim());
    setShowSettings(false);
  };
  const closeDay = () => {
    const record = { date: todayKey(), limit: dailyLimit, spent: spentToday, saved: leftover, items: expenses };
    const nextHistory = [record, ...history.filter((h) => h.date !== todayKey())];
    setHistory(nextHistory);
    persistHistory(nextHistory);
    setExpenses([]);
    persistToday([]);
    setJustClosed(record);
  };
  const upiLink = (amt, dateLabel) => {
    if (!upiId) return null;
    const params = new URLSearchParams({ pa: upiId, pn: "Self Savings Transfer", am: amt.toFixed(2), cu: "INR", tn: `Daily savings ${dateLabel}` });
    return `upi://pay?${params.toString()}`;
  };

  if (!loaded) {
    return (
      <div style={{ minHeight: "100vh", background: "#060911", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'JetBrains Mono', monospace", color: "#00E5FF", fontSize: 13, letterSpacing: "0.08em" }}>
        INITIALIZING PASSBOOK…
      </div>
    );
  }

  const streak = history.filter((h) => h.saved > 0).length;
  const totalSaved = history.reduce((s, h) => s + h.saved, 0);

  return (
    <div style={{ minHeight: "100vh", background: "#060911", fontFamily: "'Space Grotesk', system-ui, sans-serif", color: "#E8EEF9", display: "flex", justifyContent: "center", position: "relative" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; }
        .passbook { width: 100%; max-width: 480px; position: relative; z-index: 1; }
        .grid-bg { position: fixed; inset: 0; z-index: 0;
          background-image:
            linear-gradient(rgba(0,229,255,0.05) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,229,255,0.05) 1px, transparent 1px);
          background-size: 28px 28px;
          -webkit-mask-image: radial-gradient(ellipse 70% 55% at 50% 0%, black 30%, transparent 75%);
                  mask-image: radial-gradient(ellipse 70% 55% at 50% 0%, black 30%, transparent 75%);
        }
        button { font-family: inherit; cursor: pointer; }
        input { font-family: inherit; }
        input:focus, button:focus-visible { outline: 1px solid #00E5FF; outline-offset: 2px; }
        .mono { font-family: 'JetBrains Mono', monospace; }
        .glass { background: rgba(15,23,42,0.65); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid rgba(0,229,255,0.18); }
        .glow-cyan { box-shadow: 0 0 24px rgba(0,229,255,0.15); }
        .glow-green { box-shadow: 0 0 24px rgba(57,255,136,0.18); }
        @media (prefers-reduced-motion: no-preference) {
          .pulse { animation: pulseGlow 2.2s ease-in-out infinite; }
          .badge-anim { animation: badgeIn 0.45s cubic-bezier(0.34,1.56,0.64,1); }
        }
        @keyframes pulseGlow { 0%,100% { box-shadow: 0 0 14px rgba(57,255,136,0.35);} 50% { box-shadow: 0 0 28px rgba(57,255,136,0.7);} }
        @keyframes badgeIn { 0% { opacity:0; transform: scale(0.6);} 100% { opacity:1; transform: scale(1);} }
        .expense-row:hover .del-btn { opacity: 1; }
        .scanline { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(180deg, transparent 0%, rgba(0,229,255,0.04) 50%, transparent 100%); }
      `}</style>

      <div className="grid-bg" />

      <div className="passbook">
        {/* Header */}
        <div style={{ padding: "30px 24px 22px", position: "relative", overflow: "hidden", borderBottom: "1px solid rgba(0,229,255,0.15)" }}>
          <div style={{ position: "absolute", top: -60, right: -40, width: 200, height: 200, borderRadius: "50%", background: "radial-gradient(circle, rgba(176,38,255,0.18) 0%, transparent 70%)" }} />
          <div style={{ position: "absolute", top: -40, left: -50, width: 180, height: 180, borderRadius: "50%", background: "radial-gradient(circle, rgba(0,229,255,0.12) 0%, transparent 70%)" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", position: "relative" }}>
            <div>
              <div className="mono" style={{ fontSize: 10.5, letterSpacing: "0.22em", color: "#00E5FF", fontWeight: 600, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                <Zap size={11} strokeWidth={2.5} /> DAILY SAVINGS PROTOCOL
              </div>
              <div style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1, background: "linear-gradient(90deg, #E8EEF9 0%, #00E5FF 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                HDFC → SBI
              </div>
              <div style={{ fontSize: 12, color: "#7C8BA6", marginTop: 6 }}>
                Autonomous leftover routing, daily
              </div>
            </div>
            <button onClick={() => setShowSettings(true)} style={{ background: "rgba(0,229,255,0.08)", border: "1px solid rgba(0,229,255,0.25)", borderRadius: 10, padding: 9, color: "#00E5FF", display: "flex" }} aria-label="Settings">
              <SlidersHorizontal size={17} />
            </button>
          </div>
        </div>

        {/* Balance card */}
        <div className="glass glow-cyan" style={{ margin: "20px 16px 0", borderRadius: 14, padding: 20, position: "relative", overflow: "hidden" }}>
          <div className="scanline" />
          <div className="mono" style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, letterSpacing: "0.1em", color: "#7C8BA6", fontWeight: 600, marginBottom: 12 }}>
            <span>TODAY · {formatDate(todayKey())}</span>
            <span>LIMIT {rupee(dailyLimit)}</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
            <div className="mono" style={{
              fontSize: 36, fontWeight: 700,
              color: overspent ? "#FF3864" : "#39FF88",
              textShadow: overspent ? "0 0 18px rgba(255,56,100,0.5)" : "0 0 18px rgba(57,255,136,0.45)"
            }}>
              {rupee(leftover)}
            </div>
            <div style={{ fontSize: 12, color: "#7C8BA6" }}>to transfer</div>
          </div>
          <div className="mono" style={{ fontSize: 12, color: "#7C8BA6" }}>
            SPENT {rupee(spentToday)} / {rupee(dailyLimit)}{overspent && " — OVER LIMIT"}
          </div>
          <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 4, marginTop: 14, overflow: "hidden" }}>
            <div style={{
              height: "100%", width: `${pct}%`,
              background: overspent ? "linear-gradient(90deg,#FF3864,#B026FF)" : "linear-gradient(90deg,#00E5FF,#39FF88)",
              boxShadow: overspent ? "0 0 10px rgba(255,56,100,0.6)" : "0 0 10px rgba(0,229,255,0.6)",
              transition: "width 0.3s ease"
            }} />
          </div>
        </div>

        {/* Add expense */}
        <div style={{ padding: "22px 16px 8px" }}>
          <div className="mono" style={{ fontSize: 10.5, letterSpacing: "0.1em", color: "#7C8BA6", fontWeight: 600, marginBottom: 10 }}>
            &gt; LOG EXPENSE
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What for? (optional)"
              style={{ flex: 1, padding: "11px 13px", border: "1px solid rgba(0,229,255,0.2)", borderRadius: 9, fontSize: 14, background: "rgba(15,23,42,0.6)", color: "#E8EEF9" }} />
            <input value={amount} onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addExpense()} type="number" placeholder="₹"
              className="mono" style={{ width: 92, padding: "11px 13px", border: "1px solid rgba(0,229,255,0.2)", borderRadius: 9, fontSize: 14, background: "rgba(15,23,42,0.6)", color: "#E8EEF9" }} />
            <button onClick={addExpense} style={{ background: "linear-gradient(135deg,#00E5FF,#B026FF)", color: "#060911", border: "none", borderRadius: 9, padding: "0 15px", display: "flex", alignItems: "center", fontWeight: 700 }}>
              <Plus size={18} />
            </button>
          </div>
          {error && <div style={{ color: "#FF3864", fontSize: 12.5, marginBottom: 6 }}>{error}</div>}
          <div>
            {expenses.length === 0 && <div style={{ fontSize: 13, color: "#4E5A73", padding: "10px 2px", fontStyle: "italic" }}>No transactions logged today.</div>}
            {expenses.map((e) => (
              <div key={e.id} className="expense-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 2px", borderBottom: "1px solid rgba(0,229,255,0.08)" }}>
                <span style={{ fontSize: 14 }}>{e.desc}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ fontSize: 14, fontWeight: 500, color: "#E8EEF9" }}>{rupee(e.amount)}</span>
                  <button className="del-btn" onClick={() => removeExpense(e.id)} style={{ opacity: 0.35, background: "none", border: "none", color: "#FF3864", display: "flex", transition: "opacity 0.15s" }} aria-label="Remove">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Close day */}
        <div style={{ padding: "18px 16px 8px" }}>
          <button onClick={closeDay} disabled={leftover <= 0} className={leftover > 0 ? "pulse" : ""}
            style={{
              width: "100%",
              background: leftover > 0 ? "linear-gradient(135deg,#39FF88,#00E5FF)" : "rgba(255,255,255,0.05)",
              color: leftover > 0 ? "#060911" : "#4E5A73",
              border: "none", borderRadius: 11, padding: 15, fontSize: 14.5, fontWeight: 700,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8, letterSpacing: "0.02em"
            }}>
            <RadioTower size={17} />
            CLOSE DAY · ROUTE {rupee(leftover)} TO SBI
          </button>
          {!upiId && <div style={{ fontSize: 12, color: "#4E5A73", marginTop: 10, textAlign: "center" }}>Add your SBI UPI ID in settings for a one-tap transfer link.</div>}
        </div>

        {/* Confirmation */}
        {justClosed && (
          <div className="glass badge-anim" style={{ margin: "10px 16px", borderRadius: 14, padding: 20, textAlign: "center", border: "1px solid rgba(57,255,136,0.3)" }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", border: "2px solid #39FF88", color: "#39FF88", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px", boxShadow: "0 0 22px rgba(57,255,136,0.45)" }}>
              <RadioTower size={24} />
            </div>
            <div className="mono" style={{ fontWeight: 700, fontSize: 19, color: "#39FF88" }}>{rupee(justClosed.saved)} SYNCED</div>
            <div style={{ fontSize: 12.5, color: "#7C8BA6", margin: "5px 0 16px" }}>{formatDate(justClosed.date)} · written to ledger history</div>
            {upiId ? (
              <a href={upiLink(justClosed.saved, formatDate(justClosed.date))}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "linear-gradient(135deg,#00E5FF,#B026FF)", color: "#060911", padding: "11px 20px", borderRadius: 9, fontSize: 14, fontWeight: 700, textDecoration: "none" }}>
                OPEN UPI APP <ExternalLink size={15} />
              </a>
            ) : (
              <div style={{ fontSize: 12.5, color: "#4E5A73" }}>Transfer this manually via your bank app.</div>
            )}
            <div>
              <button onClick={() => setJustClosed(null)} style={{ marginTop: 14, background: "none", border: "none", color: "#7C8BA6", fontSize: 12.5, textDecoration: "underline" }}>Dismiss</button>
            </div>
          </div>
        )}

        {/* History */}
        {history.length > 0 && (
          <div style={{ padding: "22px 16px 32px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
              <div className="mono" style={{ fontSize: 10.5, letterSpacing: "0.1em", color: "#7C8BA6", fontWeight: 600 }}>&gt; LEDGER HISTORY</div>
              <div className="mono" style={{ fontSize: 11.5, color: "#7C8BA6" }}>{streak} SYNCED · {rupee(totalSaved)} TOTAL</div>
            </div>
            <div className="glass" style={{ borderRadius: 12, padding: "4px 14px" }}>
              {history.map((h) => (
                <div key={h.date} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 44, borderBottom: "1px solid rgba(0,229,255,0.06)" }}>
                  <span style={{ fontSize: 13.5 }}>{formatDate(h.date)}</span>
                  <span className="mono" style={{ fontSize: 12.5, color: "#7C8BA6" }}>{rupee(h.spent)}</span>
                  <span className="mono" style={{ fontSize: 13.5, fontWeight: 600, color: h.saved > 0 ? "#39FF88" : "#FF3864" }}>
                    {h.saved > 0 ? `+${rupee(h.saved)}` : "—"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Settings modal */}
      {showSettings && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(6,9,17,0.75)", backdropFilter: "blur(4px)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 10 }}>
          <div className="glass" style={{ width: "100%", maxWidth: 480, borderRadius: "18px 18px 0 0", padding: 26, borderBottom: "none" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div style={{ fontWeight: 700, fontSize: 17, color: "#00E5FF" }}>Settings</div>
              <button onClick={() => setShowSettings(false)} style={{ background: "none", border: "none", color: "#E8EEF9" }}><X size={20} /></button>
            </div>
            <label className="mono" style={{ fontSize: 11, fontWeight: 600, color: "#7C8BA6", letterSpacing: "0.06em", display: "block", marginBottom: 7 }}>DAILY SPENDING LIMIT (₹)</label>
            <input value={limitDraft} onChange={(e) => setLimitDraft(e.target.value)} type="number"
              className="mono" style={{ width: "100%", padding: "13px 14px", border: "1px solid rgba(0,229,255,0.25)", borderRadius: 9, fontSize: 15, marginBottom: 18, background: "rgba(6,9,17,0.6)", color: "#E8EEF9" }} />
            <label className="mono" style={{ fontSize: 11, fontWeight: 600, color: "#7C8BA6", letterSpacing: "0.06em", display: "block", marginBottom: 7 }}>YOUR SBI UPI ID</label>
            <input value={upiDraft} onChange={(e) => setUpiDraft(e.target.value)} placeholder="yourname@sbi"
              style={{ width: "100%", padding: "13px 14px", border: "1px solid rgba(0,229,255,0.25)", borderRadius: 9, fontSize: 15, marginBottom: 6, background: "rgba(6,9,17,0.6)", color: "#E8EEF9" }} />
            <div style={{ fontSize: 12, color: "#4E5A73", marginBottom: 20 }}>Used only to pre-fill the transfer amount. Stored on this device only.</div>
            {error && <div style={{ color: "#FF3864", fontSize: 13, marginBottom: 10 }}>{error}</div>}
            <button onClick={saveSettings} style={{ width: "100%", background: "linear-gradient(135deg,#00E5FF,#B026FF)", color: "#060911", border: "none", borderRadius: 10, padding: 14, fontSize: 14.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
              SAVE <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
