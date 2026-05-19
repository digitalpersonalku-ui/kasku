import { useState, useEffect, useCallback } from "react";
import { supabase, fetchTransactions, insertTransaction, deleteTransaction,
         deleteAllTransactions, fetchBudgets, upsertBudget, deleteAllBudgets,
         fetchSettings, upsertSetting, importTransactions } from "./supabase";
import Auth from "./Auth";

/* ═══════════════════════════════════════════════════════════
   CONSTANTS
═══════════════════════════════════════════════════════════ */
const INCOME_CATS = [
  { id: "gaji",      label: "Gaji",        icon: "💼" },
  { id: "freelance", label: "Freelance",   icon: "💻" },
  { id: "investasi", label: "Investasi",   icon: "📈" },
  { id: "bisnis",    label: "Bisnis",      icon: "🏪" },
  { id: "bonus",     label: "Bonus",       icon: "🎁" },
  { id: "lain_in",   label: "Lainnya",     icon: "✨" },
];
const EXPENSE_CATS = [
  { id: "makan",      label: "Makan & Minum", icon: "🍜" },
  { id: "transport",  label: "Transportasi",  icon: "🚗" },
  { id: "air",        label: "Air / PDAM",    icon: "💧" },
  { id: "listrik",    label: "Listrik / PLN", icon: "⚡" },
  { id: "telekomun",  label: "Telekomunikasi",icon: "📱" },
  { id: "kesehatan",  label: "Kesehatan",     icon: "🏥" },
  { id: "hiburan",    label: "Hiburan",       icon: "🎬" },
  { id: "pendidikan", label: "Pendidikan",    icon: "📚" },
  { id: "tabungan",   label: "Tabungan",      icon: "🏦" },
  { id: "sedekah",    label: "Sedekah",       icon: "🤲" },
  { id: "zakat",      label: "Zakat",         icon: "☪️" },
  { id: "rumah",      label: "Rumah",         icon: "🏠" },
  { id: "lain_ex",    label: "Lainnya",       icon: "📦" },
];
const ALL_CATS     = [...INCOME_CATS, ...EXPENSE_CATS];
const SHORT_MONTHS = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];

const todayStr = () => new Date().toISOString().slice(0, 10);
const rp       = (n) => "Rp " + Math.abs(Math.round(n)).toLocaleString("id-ID");
const catOf    = (id) => ALL_CATS.find(c => c.id === id) || { label: "Lainnya", icon: "💰" };

/* ═══════════════════════════════════════════════════════════
   THEMES
═══════════════════════════════════════════════════════════ */
const DARK = {
  bg:"#09090E", bgGrad:"radial-gradient(ellipse at 10% 0%,rgba(201,168,76,0.08) 0%,transparent 50%),radial-gradient(ellipse at 90% 100%,rgba(96,165,250,0.05) 0%,transparent 50%)",
  headerBg:"rgba(9,9,14,0.92)", navBg:"rgba(9,9,14,0.96)",
  card:"rgba(23,23,34,0.85)", border:"rgba(201,168,76,0.2)", borderSub:"rgba(255,255,255,0.05)",
  text:"#E0E0E0", textSub:"#888", textMuted:"#444", textFaint:"#222",
  gold:"#C9A84C", goldlt:"#E8C96A", golddim:"#7A5E1A", cream:"#F0E6CC",
  income:"#4ADE80", expense:"#F87171", blue:"#60A5FA", purple:"#A78BFA", orange:"#FB923C",
  inputBg:"rgba(201,168,76,0.06)", rowHover:"rgba(201,168,76,0.05)", rowBg:"rgba(255,255,255,0.015)",
  trackBg:"rgba(255,255,255,0.05)", toggleBg:"rgba(255,255,255,0.04)",
  statSubText:"#444", obsidian:"#09090E",
};
const LIGHT = {
  bg:"#F5F0E8", bgGrad:"radial-gradient(ellipse at 10% 0%,rgba(201,168,76,0.12) 0%,transparent 50%),radial-gradient(ellipse at 90% 100%,rgba(96,165,250,0.08) 0%,transparent 50%)",
  headerBg:"rgba(245,240,232,0.95)", navBg:"rgba(245,240,232,0.97)",
  card:"rgba(255,252,245,0.95)", border:"rgba(180,140,60,0.3)", borderSub:"rgba(0,0,0,0.07)",
  text:"#1A1207", textSub:"#6B5B2E", textMuted:"#9A8660", textFaint:"#C5B08A",
  gold:"#A07818", goldlt:"#C49A20", golddim:"#C49A20", cream:"#2A1E06",
  income:"#15803D", expense:"#DC2626", blue:"#1D4ED8", purple:"#7C3AED", orange:"#C2410C",
  inputBg:"rgba(160,120,24,0.08)", rowHover:"rgba(160,120,24,0.06)", rowBg:"rgba(0,0,0,0.02)",
  trackBg:"rgba(0,0,0,0.08)", toggleBg:"rgba(0,0,0,0.05)",
  statSubText:"#9A8660", obsidian:"#FFF9EE",
};

/* ═══════════════════════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════════════════════ */
function getMonthlyData(txs) {
  const map = {};
  txs.forEach(t => {
    const mk = t.date.slice(0, 7);
    if (!map[mk]) map[mk] = { income: 0, expense: 0 };
    if (t.type === "income") map[mk].income += t.amount;
    else map[mk].expense += t.amount;
  });
  return map;
}
function getYearlyData(txs) {
  const map = {};
  txs.forEach(t => {
    const yr = t.date.slice(0, 4);
    if (!map[yr]) map[yr] = { income: 0, expense: 0 };
    if (t.type === "income") map[yr].income += t.amount;
    else map[yr].expense += t.amount;
  });
  return map;
}
function getAvailableYears(txs) {
  const s = new Set(txs.map(t => t.date.slice(0, 4)));
  s.add(new Date().getFullYear().toString());
  return [...s].sort().reverse();
}

/* ═══════════════════════════════════════════════════════════
   MAIN APP
═══════════════════════════════════════════════════════════ */
export default function App() {
  const [user,    setUser]    = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [txs,     setTxs]     = useState([]);
  const [budgets, setBudgets] = useState({});
  const [loading, setLoading] = useState(true);
  const [tab,     setTab]     = useState("dashboard");
  const [toast,   setToast]   = useState(null);
  const [isDark,  setIsDark]  = useState(true);

  const [resetModal,      setResetModal]      = useState(false);
  const [exportModal,     setExportModal]     = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [pickerYear,      setPickerYear]      = useState(new Date().getFullYear());

  const [filterMonth, setFilterMonth] = useState(todayStr().slice(0, 7));
  const [recapMode,   setRecapMode]   = useState("monthly");
  const [recapYear,   setRecapYear]   = useState(new Date().getFullYear().toString());

  const [form,      setForm]      = useState({ type:"expense", amount:"", category:"makan", note:"", date:todayStr() });
  const [budgetCat, setBudgetCat] = useState("makan");
  const [budgetAmt, setBudgetAmt] = useState("");

  const T = isDark ? DARK : LIGHT;

  /* ── Auth listener ── */
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  /* ── Load data when user ready ── */
  useEffect(() => {
    if (!user) { setLoading(false); return; }
    (async () => {
      setLoading(true);
      const [txRes, bdgRes, themeVal] = await Promise.all([
        fetchTransactions(user.id),
        fetchBudgets(user.id),
        fetchSettings(user.id),
      ]);
      setTxs(txRes.data || []);
      setBudgets(bdgRes.data || {});
      if (themeVal !== null) setIsDark(themeVal === 'dark');
      setLoading(false);
    })();
  }, [user]);

  const showToast = (msg, color) => {
    setToast({ msg, color: color || T.gold });
    setTimeout(() => setToast(null), 2800);
  };

  const toggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    if (user) await upsertSetting(user.id, 'theme', next ? 'dark' : 'light');
  };

  /* ── derived ── */
  const monthTxs   = txs.filter(t => t.date.startsWith(filterMonth));
  const totalInc   = monthTxs.filter(t => t.type === "income").reduce((s,t) => s+t.amount, 0);
  const totalExp   = monthTxs.filter(t => t.type === "expense").reduce((s,t) => s+t.amount, 0);
  const balance    = totalInc - totalExp;
  const monthlyData = getMonthlyData(txs);
  const yearlyData  = getYearlyData(txs);
  const years       = getAvailableYears(txs);
  const catBD       = EXPENSE_CATS.map(c => ({
    ...c, total: monthTxs.filter(t => t.type==="expense" && t.category===c.id).reduce((s,t)=>s+t.amount,0)
  })).filter(c=>c.total>0).sort((a,b)=>b.total-a.total);

  const budgetTotalLimit = EXPENSE_CATS.reduce((s,c) => s+(budgets[c.id]||0), 0);
  const budgetTotalSpent = EXPENSE_CATS.reduce((s,c) =>
    s + monthTxs.filter(t=>t.type==="expense"&&t.category===c.id).reduce((ss,t)=>ss+t.amount,0), 0);
  const budgetTotalSisa  = budgetTotalLimit - budgetTotalSpent;

  /* ── Handlers ── */
  const addTx = async () => {
    const amt = Number(form.amount);
    if (!amt || amt <= 0) { showToast("⚠ Nominal tidak valid", T.expense); return; }
    const newTx = {
      user_id:    user.id,
      type:       form.type,
      amount:     amt,
      category:   form.category,
      note:       form.note.trim(),
      date:       form.date,
      created_at: new Date().toISOString(),
    };
    const { data, error } = await insertTransaction(newTx);
    if (error) { showToast("⚠ Gagal menyimpan: " + error.message, T.expense); return; }
    setTxs(prev => [data, ...prev]);
    setForm({ type:"expense", amount:"", category:"makan", note:"", date:todayStr() });
    showToast("✓ Transaksi disimpan", T.income);
    setTab("dashboard");
  };

  const deleteTx = async (id) => {
    const { error } = await deleteTransaction(id);
    if (error) { showToast("⚠ Gagal menghapus", T.expense); return; }
    setTxs(prev => prev.filter(t => t.id !== id));
    showToast("Transaksi dihapus", T.expense);
  };

  const setBudgetHandler = async () => {
    const amt = Number(budgetAmt);
    if (!amt || amt <= 0) return;
    const { error } = await upsertBudget(user.id, budgetCat, amt);
    if (error) { showToast("⚠ Gagal menyimpan budget", T.expense); return; }
    setBudgets(prev => ({ ...prev, [budgetCat]: amt }));
    setBudgetAmt("");
    showToast("Budget diperbarui", T.blue);
  };

  const handleReset = async () => {
    await Promise.all([deleteAllTransactions(user.id), deleteAllBudgets(user.id)]);
    setTxs([]); setBudgets({});
    setResetModal(false);
    showToast("✓ Semua data berhasil dihapus", T.expense);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setTxs([]); setBudgets({});
  };

  /* ── Export / Import ── */
  const exportJSON = () => {
    const data = { transactions: txs, budgets, exportedAt: new Date().toISOString(), version: "2.0" };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `KasKu_backup_${todayStr()}.json`; a.click();
    setExportModal(false); showToast("✓ File JSON berhasil diunduh", T.income);
  };

  const exportCSV = () => {
    const header = ["Tanggal","Jenis","Kategori","Keterangan","Nominal"];
    const rows   = txs.map(t => [
      t.date, t.type==="income"?"Pemasukan":"Pengeluaran",
      catOf(t.category).label, `"${(t.note||"").replace(/"/g,'""')}"`, t.amount
    ].join(","));
    const blob = new Blob(["\uFEFF"+[header.join(","),...rows].join("\n")], { type:"text/csv;charset=utf-8;" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `KasKu_transaksi_${todayStr()}.csv`; a.click();
    setExportModal(false); showToast("✓ File CSV berhasil diunduh", T.income);
  };

  const handleImport = () => {
    const input  = document.createElement("input");
    input.type   = "file"; input.accept = ".json";
    input.onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!Array.isArray(data.transactions)) throw new Error();
        const { data: imported, error } = await importTransactions(user.id, data.transactions);
        if (error) throw error;
        if (data.budgets) {
          await deleteAllBudgets(user.id);
          await Promise.all(Object.entries(data.budgets).map(([cat,amt]) => upsertBudget(user.id, cat, amt)));
          setBudgets(data.budgets);
        }
        setTxs(imported || data.transactions);
        setExportModal(false);
        showToast(`✓ ${data.transactions.length} transaksi berhasil diimpor`, T.income);
      } catch { showToast("⚠ File tidak valid atau rusak", T.expense); }
    };
    input.click();
  };

  const monthLabel = (m) => { const [y,mo]=m.split("-"); return `${SHORT_MONTHS[parseInt(mo)-1]} ${y}`; };

  const barMonths = Array.from({length:12},(_,i)=>{
    const mk=`${recapYear}-${String(i+1).padStart(2,"0")}`;
    return {label:SHORT_MONTHS[i], mk, ...(monthlyData[mk]||{income:0,expense:0})};
  });
  const barMax = Math.max(...barMonths.map(m=>Math.max(m.income,m.expense)),1);
  const yrInc  = barMonths.reduce((s,m)=>s+m.income,0);
  const yrExp  = barMonths.reduce((s,m)=>s+m.expense,0);
  const yrBal  = yrInc-yrExp;

  const NAV = [
    {id:"dashboard",icon:"◈",label:"Beranda"},
    {id:"add",      icon:"＋",label:"Catat"  },
    {id:"history",  icon:"≡", label:"Riwayat"},
    {id:"recap",    icon:"▦", label:"Rekap"  },
    {id:"budget",   icon:"◎", label:"Budget" },
  ];

  /* ── Inner components ── */
  const Card = ({children,style={},glow=false}) => (
    <div style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:20,padding:22,
      backdropFilter:"blur(12px)",
      boxShadow:glow?`0 0 40px rgba(201,168,76,0.07),inset 0 1px 0 ${T.border}`:`inset 0 1px 0 ${T.border}`,
      ...style}}>{children}</div>
  );
  const Lbl = ({children,mb=10}) => (
    <div style={{fontSize:9,color:T.golddim,fontFamily:"'DM Mono',monospace",letterSpacing:2,marginBottom:mb,textTransform:"uppercase"}}>{children}</div>
  );
  const inputStyle = {background:T.inputBg,border:`1px solid ${T.border}`,borderRadius:13,
    color:T.text,fontSize:13,fontFamily:"'DM Sans',sans-serif",padding:"12px 14px",width:"100%"};

  const StatCard = ({label,value,sub,color,icon}) => (
    <div style={{background:`linear-gradient(135deg,${color}18,${color}06)`,border:`1px solid ${color}30`,
      borderRadius:18,padding:"18px 16px",display:"flex",flexDirection:"column",gap:5,
      position:"relative",overflow:"hidden",boxShadow:`0 4px 20px ${color}0E`}}>
      <div style={{fontSize:22}}>{icon}</div>
      <div style={{fontSize:9,color:`${color}AA`,fontFamily:"'DM Mono',monospace",letterSpacing:1.5}}>{label}</div>
      <div style={{fontSize:16,fontWeight:700,color,fontFamily:"'Cormorant Garamond',serif",lineHeight:1.1}}>{value}</div>
      {sub&&<div style={{fontSize:10,color:T.statSubText}}>{sub}</div>}
      <div style={{position:"absolute",right:-20,bottom:-20,width:70,height:70,borderRadius:"50%",background:`${color}08`}}/>
    </div>
  );

  const MiniBar = ({label,amt,pct,color}) => (
    <div style={{marginBottom:11}}>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
        <span style={{color:T.textSub,fontSize:12}}>{label}</span>
        <span style={{color,fontFamily:"'DM Mono',monospace",fontSize:11}}>{rp(amt)}</span>
      </div>
      <div style={{height:5,background:T.trackBg,borderRadius:99}}>
        <div style={{height:"100%",width:`${Math.min(pct,100)}%`,background:`linear-gradient(90deg,${color},${color}77)`,borderRadius:99,transition:"width .7s ease"}}/>
      </div>
    </div>
  );

  const TxRow = ({tx,onDelete}) => {
    const cat=catOf(tx.category); const isInc=tx.type==="income";
    const [hover,setHover]=useState(false);
    return (
      <div onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
        style={{display:"flex",alignItems:"center",gap:12,padding:"13px 14px",
          background:hover?T.rowHover:T.rowBg,border:`1px solid ${hover?T.border:T.borderSub}`,
          borderRadius:13,marginBottom:8,transition:"all .18s"}}>
        <div style={{width:40,height:40,borderRadius:11,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,
          background:isInc?`${T.income}18`:`${T.expense}18`,border:`1px solid ${isInc?`${T.income}30`:`${T.expense}30`}`}}>{cat.icon}</div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontWeight:600,color:T.text,fontSize:13,marginBottom:2}}>{tx.note||cat.label}</div>
          <div style={{fontSize:10,color:T.textMuted,fontFamily:"'DM Mono',monospace"}}>{cat.label} · {tx.date}</div>
        </div>
        <div style={{fontWeight:700,fontSize:14,fontFamily:"'Cormorant Garamond',serif",color:isInc?T.income:T.expense}}>
          {isInc?"+":"−"}{rp(tx.amount)}
        </div>
        {hover&&<button onClick={()=>onDelete(tx.id)} style={{background:`${T.expense}18`,border:`1px solid ${T.expense}33`,
          color:T.expense,borderRadius:7,width:26,height:26,cursor:"pointer",fontSize:15,flexShrink:0,
          display:"flex",alignItems:"center",justifyContent:"center"}}>×</button>}
      </div>
    );
  };

  /* ── Guards ── */
  if (!authReady) return (
    <div style={{minHeight:"100vh",background:"#09090E",display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{color:"#C9A84C",fontFamily:"'DM Mono',monospace",fontSize:12,letterSpacing:4}}>MEMUAT…</div>
    </div>
  );
  if (!user) return <Auth onLogin={() => {}} />;
  if (loading) return (
    <div style={{minHeight:"100vh",background:T.bg,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{color:T.gold,fontFamily:"'DM Mono',monospace",fontSize:12,letterSpacing:4}}>MEMUAT DATA…</div>
    </div>
  );

  /* ════════════════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════════════════ */
  return (
    <div style={{minHeight:"100vh",background:T.bg,backgroundImage:T.bgGrad,color:T.text,fontFamily:"'DM Sans',sans-serif"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        ::-webkit-scrollbar{width:3px;} ::-webkit-scrollbar-thumb{background:${isDark?"#2A2A3A":"#C5B080"};border-radius:3px;}
        input,select,textarea{outline:none;font-family:inherit;} input[type=date]{color-scheme:${isDark?"dark":"light"};}
        select option{background:${isDark?"#17172A":"#FFFCF5"};color:${T.text};}
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes slideIn{from{opacity:0;transform:translateX(50px)}to{opacity:1;transform:translateX(0)}}
        @keyframes scaleIn{from{opacity:0;transform:scale(.93)}to{opacity:1;transform:scale(1)}}
        .page{animation:fadeUp .28s ease} .toast-anim{animation:slideIn .28s ease} .modal-anim{animation:scaleIn .2s ease}
        button{cursor:pointer;transition:opacity .15s;} button:hover{opacity:.85;} button:active{opacity:.7;}
      `}</style>

      {/* TOAST */}
      {toast&&<div className="toast-anim" style={{position:"fixed",top:20,right:16,zIndex:9999,
        background:T.card,border:`1px solid ${toast.color}44`,color:toast.color,borderRadius:12,
        padding:"11px 16px",fontFamily:"'DM Mono',monospace",fontSize:12,letterSpacing:.5,
        boxShadow:`0 8px 32px ${isDark?"rgba(0,0,0,0.6)":"rgba(0,0,0,0.2)"}`,backdropFilter:"blur(12px)"}}>{toast.msg}</div>}

      {/* RESET MODAL */}
      {resetModal&&<div onClick={()=>setResetModal(false)} style={{position:"fixed",inset:0,zIndex:9998,background:"rgba(0,0,0,0.65)",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
        <div className="modal-anim" onClick={e=>e.stopPropagation()} style={{background:T.card,border:`1px solid ${T.expense}44`,borderRadius:24,padding:"32px 28px",maxWidth:360,width:"100%",boxShadow:`0 24px 80px ${isDark?"rgba(0,0,0,0.7)":"rgba(0,0,0,0.25)"}`}}>
          <div style={{fontSize:40,textAlign:"center",marginBottom:16}}>⚠️</div>
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:700,color:T.expense,textAlign:"center",marginBottom:8}}>Reset Semua Data</div>
          <div style={{fontSize:13,color:T.textSub,textAlign:"center",lineHeight:1.6,marginBottom:28}}>Tindakan ini akan menghapus <strong style={{color:T.text}}>seluruh transaksi ({txs.length} data)</strong> dan semua budget secara permanen dari server.</div>
          <div style={{display:"flex",gap:10}}>
            <button onClick={()=>setResetModal(false)} style={{flex:1,padding:"14px 0",background:T.toggleBg,border:`1px solid ${T.borderSub}`,borderRadius:14,color:T.textSub,fontSize:14,fontWeight:600}}>Batal</button>
            <button onClick={handleReset} style={{flex:1,padding:"14px 0",background:"linear-gradient(135deg,#DC2626,#991B1B)",border:"none",borderRadius:14,color:"#fff",fontSize:14,fontWeight:700,boxShadow:"0 6px 20px rgba(220,38,38,0.4)"}}>Hapus Semua</button>
          </div>
        </div>
      </div>}

      {/* EXPORT MODAL */}
      {exportModal&&<div onClick={()=>setExportModal(false)} style={{position:"fixed",inset:0,zIndex:9997,background:"rgba(0,0,0,0.6)",backdropFilter:"blur(6px)",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
        <div className="modal-anim" onClick={e=>e.stopPropagation()} style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:24,padding:"28px 24px",maxWidth:360,width:"100%",boxShadow:`0 24px 80px ${isDark?"rgba(0,0,0,0.7)":"rgba(0,0,0,0.2)"}`,backdropFilter:"blur(16px)"}}>
          <div style={{fontSize:9,color:T.golddim,fontFamily:"'DM Mono',monospace",letterSpacing:2,marginBottom:6}}>KELOLA DATA</div>
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:24,fontWeight:700,color:T.cream,marginBottom:6}}>Export & Import</div>
          <div style={{fontSize:12,color:T.textMuted,marginBottom:20,lineHeight:1.6}}>Data tersimpan di Supabase cloud. Export sebagai backup tambahan. Total <strong style={{color:T.text}}>{txs.length} transaksi</strong>.</div>
          {[
            {fn:exportJSON,icon:"📦",label:"Export JSON",sub:"Backup lengkap — transaksi & budget",bg:`linear-gradient(135deg,${T.gold},${T.golddim})`,color:T.obsidian,shadow:`0 4px 20px ${T.gold}33`},
            {fn:exportCSV, icon:"📊",label:"Export CSV", sub:"Buka di Excel / Google Sheets",bg:`${T.blue}18`,color:T.blue},
            {fn:handleImport,icon:"📂",label:"Import JSON",sub:"Pulihkan dari file backup",bg:`${T.income}12`,color:T.income},
          ].map(b=>(
            <button key={b.label} onClick={b.fn} style={{width:"100%",padding:"14px 18px",marginBottom:10,background:b.bg,border:b.shadow?`none`:`1px solid ${b.color}33`,borderRadius:14,color:b.color,display:"flex",alignItems:"center",gap:12,textAlign:"left",boxShadow:b.shadow}}>
              <span style={{fontSize:22}}>{b.icon}</span>
              <div><div style={{fontWeight:700,fontSize:14}}>{b.label}</div><div style={{fontSize:10,opacity:.75}}>{b.sub}</div></div>
            </button>
          ))}
          <button onClick={()=>setExportModal(false)} style={{width:"100%",padding:"12px 0",marginTop:6,background:T.toggleBg,border:`1px solid ${T.borderSub}`,borderRadius:12,color:T.textMuted,fontSize:13}}>Tutup</button>
        </div>
      </div>}

      {/* MONTH PICKER */}
      {monthPickerOpen&&<div onClick={()=>setMonthPickerOpen(false)} style={{position:"fixed",inset:0,zIndex:9996,background:"rgba(0,0,0,0.55)",backdropFilter:"blur(6px)",display:"flex",alignItems:"flex-start",justifyContent:"center",paddingTop:72}}>
        <div className="modal-anim" onClick={e=>e.stopPropagation()} style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:24,padding:"22px 20px",width:320,boxShadow:`0 24px 80px ${isDark?"rgba(0,0,0,0.7)":"rgba(0,0,0,0.2)"}`,backdropFilter:"blur(16px)"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
            <button onClick={()=>setPickerYear(y=>y-1)} style={{width:34,height:34,borderRadius:10,background:T.inputBg,border:`1px solid ${T.border}`,color:T.gold,fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>‹</button>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:22,fontWeight:700,color:T.cream}}>{pickerYear}</div>
            <button onClick={()=>setPickerYear(y=>y+1)} disabled={pickerYear>=new Date().getFullYear()} style={{width:34,height:34,borderRadius:10,background:T.inputBg,border:`1px solid ${T.border}`,color:T.gold,fontSize:16,display:"flex",alignItems:"center",justifyContent:"center",opacity:pickerYear>=new Date().getFullYear()?.35:1}}>›</button>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
            {SHORT_MONTHS.map((name,i)=>{
              const mk=`${pickerYear}-${String(i+1).padStart(2,"0")}`;
              const isActive=filterMonth===mk;
              const now=new Date();
              const isFuture=pickerYear>now.getFullYear()||(pickerYear===now.getFullYear()&&i>now.getMonth());
              const hasTx=txs.some(t=>t.date.startsWith(mk));
              return (
                <button key={mk} disabled={isFuture} onClick={()=>{setFilterMonth(mk);setMonthPickerOpen(false);}} style={{
                  padding:"12px 6px",borderRadius:13,border:`1px solid ${isActive?T.gold:hasTx?T.border:T.borderSub}`,
                  background:isActive?`linear-gradient(135deg,${T.gold},${T.golddim})`:hasTx?T.inputBg:"transparent",
                  color:isActive?T.obsidian:isFuture?T.textFaint:hasTx?T.gold:T.textMuted,
                  fontFamily:"'DM Mono',monospace",fontSize:11,fontWeight:isActive?700:500,letterSpacing:.5,
                  opacity:isFuture?.3:1,cursor:isFuture?"not-allowed":"pointer",
                  display:"flex",flexDirection:"column",alignItems:"center",gap:4,
                  boxShadow:isActive?`0 4px 14px ${T.gold}44`:"none"}}>
                  {name}
                  {(hasTx||isActive)&&<div style={{width:4,height:4,borderRadius:"50%",background:isActive?T.obsidian:T.gold,opacity:.7}}/>}
                </button>
              );
            })}
          </div>
          <div style={{marginTop:14,fontSize:9,color:T.textMuted,textAlign:"center",fontFamily:"'DM Mono',monospace",letterSpacing:.5}}>◆ titik = ada transaksi</div>
        </div>
      </div>}

      {/* HEADER */}
      <div style={{position:"sticky",top:0,zIndex:100,background:T.headerBg,backdropFilter:"blur(24px)",borderBottom:`1px solid ${T.border}`,padding:"12px 18px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:10}}>
        <div>
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,fontWeight:700,color:T.cream,letterSpacing:.5}}>KasKu <span style={{color:T.gold}}>◆</span></div>
          <div style={{fontSize:8,color:T.golddim,fontFamily:"'DM Mono',monospace",letterSpacing:2.5}}>
            {user?.email?.split("@")[0]?.toUpperCase()}
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          {tab!=="recap"&&<button onClick={()=>{setPickerYear(parseInt(filterMonth.slice(0,4)));setMonthPickerOpen(true);}} style={{background:T.inputBg,border:`1px solid ${T.border}`,color:T.gold,borderRadius:10,padding:"7px 12px",fontSize:11,fontFamily:"'DM Mono',monospace",letterSpacing:.5,display:"flex",alignItems:"center",gap:6}}>
            <span style={{fontSize:13}}>📅</span>{monthLabel(filterMonth)}<span style={{fontSize:9,opacity:.6}}>▾</span>
          </button>}
          <button onClick={toggleTheme} style={{width:36,height:36,borderRadius:11,background:T.toggleBg,border:`1px solid ${T.border}`,color:T.gold,fontSize:15,display:"flex",alignItems:"center",justifyContent:"center"}}>{isDark?"☀️":"🌙"}</button>
          <button onClick={()=>setExportModal(true)} style={{width:36,height:36,borderRadius:11,background:`${T.income}15`,border:`1px solid ${T.income}33`,color:T.income,fontSize:15,display:"flex",alignItems:"center",justifyContent:"center"}}>💾</button>
          <button onClick={()=>setResetModal(true)} style={{width:36,height:36,borderRadius:11,background:`${T.expense}15`,border:`1px solid ${T.expense}33`,color:T.expense,fontSize:15,display:"flex",alignItems:"center",justifyContent:"center"}}>🗑️</button>
          <button onClick={handleLogout} title="Keluar" style={{width:36,height:36,borderRadius:11,background:T.toggleBg,border:`1px solid ${T.borderSub}`,color:T.textMuted,fontSize:15,display:"flex",alignItems:"center",justifyContent:"center"}}>⏻</button>
        </div>
      </div>

      {/* PAGE CONTENT */}
      <div style={{maxWidth:620,margin:"0 auto",padding:"22px 16px 110px"}}>

        {/* ════ DASHBOARD ════ */}
        {tab==="dashboard"&&<div className="page">
          <div style={{background:`linear-gradient(135deg,${T.gold}18,${T.gold}05)`,border:`1px solid ${T.border}`,borderRadius:24,padding:"26px 24px",marginBottom:12,textAlign:"center",boxShadow:`0 0 80px ${T.gold}08,inset 0 1px 0 ${T.border}`,position:"relative",overflow:"hidden"}}>
            <div style={{fontSize:9,color:T.golddim,fontFamily:"'DM Mono',monospace",letterSpacing:3,marginBottom:8}}>SALDO BERSIH BULAN INI · {monthLabel(filterMonth)}</div>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:40,fontWeight:700,lineHeight:1,color:balance>=0?T.goldlt:T.expense,textShadow:balance>=0?`0 0 40px ${T.gold}55`:`0 0 40px ${T.expense}44`}}>
              {balance>=0?"+":"−"}{rp(balance)}
            </div>
            <div style={{fontSize:10,color:T.textMuted,marginTop:6,fontFamily:"'DM Mono',monospace"}}>{monthTxs.length} transaksi · {monthLabel(filterMonth)}</div>
            <div style={{display:"flex",justifyContent:"center",gap:20,marginTop:14}}>
              {[{label:"MASUK",val:totalInc,color:T.income,sign:"+"},{label:"KELUAR",val:totalExp,color:T.expense,sign:"−"}].map(s=>(
                <div key={s.label} style={{textAlign:"center"}}>
                  <div style={{fontSize:9,color:`${s.color}88`,fontFamily:"'DM Mono',monospace",letterSpacing:1,marginBottom:3}}>{s.label}</div>
                  <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:16,fontWeight:700,color:s.color}}>{s.sign}{rp(s.val)}</div>
                </div>
              ))}
            </div>
            <div style={{position:"absolute",right:-70,top:-70,width:220,height:220,borderRadius:"50%",border:`1px solid ${T.gold}0A`}}/>
          </div>
          {(()=>{
            const aI=txs.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
            const aE=txs.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
            const aB=aI-aE;
            return <Card style={{marginBottom:12}}>
              <Lbl>Total Keseluruhan — Semua Waktu ({txs.length} transaksi)</Lbl>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10}}>
                {[{l:"TOTAL MASUK",v:rp(aI),c:T.income},{l:"TOTAL KELUAR",v:rp(aE),c:T.expense},{l:"SALDO BERSIH",v:(aB>=0?"+":"−")+rp(aB),c:aB>=0?T.goldlt:T.expense}].map(s=>(
                  <div key={s.l} style={{background:`${s.c}0C`,border:`1px solid ${s.c}25`,borderRadius:13,padding:"12px 10px"}}>
                    <div style={{fontSize:8,color:`${s.c}88`,fontFamily:"'DM Mono',monospace",letterSpacing:1,marginBottom:5}}>{s.l}</div>
                    <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:13,fontWeight:700,color:s.c,lineHeight:1.2}}>{s.v}</div>
                  </div>
                ))}
              </div>
            </Card>;
          })()}
          {catBD.length>0&&<Card style={{marginBottom:14}}>
            <Lbl>Rincian Pengeluaran · {monthLabel(filterMonth)}</Lbl>
            {catBD.slice(0,6).map((c,i)=><MiniBar key={c.id} label={`${c.icon} ${c.label}`} amt={c.total} pct={totalExp>0?(c.total/totalExp)*100:0} color={[T.orange,T.blue,T.purple,"#F472B6","#34D399",T.gold][i%6]}/>)}
          </Card>}
          {(()=>{
            const rI=monthTxs.filter(t=>t.type==="income").slice(0,4);
            const rE=monthTxs.filter(t=>t.type==="expense").slice(0,4);
            return <>
              {rI.length===0&&rE.length===0&&<div style={{textAlign:"center",color:T.textFaint,padding:"40px 0",fontSize:14}}>Belum ada transaksi bulan ini</div>}
              {rI.length>0&&<div style={{marginBottom:16}}>
                <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:10}}>
                  <div style={{width:3,height:16,borderRadius:99,background:T.income}}/><span style={{fontSize:9,color:T.income,fontFamily:"'DM Mono',monospace",letterSpacing:2}}>PEMASUKAN TERAKHIR</span>
                </div>
                {rI.map(tx=><TxRow key={tx.id} tx={tx} onDelete={deleteTx}/>)}
              </div>}
              {rE.length>0&&<div>
                <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:10}}>
                  <div style={{width:3,height:16,borderRadius:99,background:T.expense}}/><span style={{fontSize:9,color:T.expense,fontFamily:"'DM Mono',monospace",letterSpacing:2}}>PENGELUARAN TERAKHIR</span>
                </div>
                {rE.map(tx=><TxRow key={tx.id} tx={tx} onDelete={deleteTx}/>)}
              </div>}
              {monthTxs.length>8&&<button onClick={()=>setTab("history")} style={{width:"100%",padding:"12px",marginTop:8,background:T.inputBg,border:`1px solid ${T.border}`,borderRadius:12,color:T.gold,fontFamily:"'DM Mono',monospace",fontSize:11,letterSpacing:1}}>LIHAT SEMUA →</button>}
            </>;
          })()}
        </div>}

        {/* ════ CATAT ════ */}
        {tab==="add"&&<div className="page">
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:30,fontWeight:700,color:T.cream,marginBottom:4}}>Catat Transaksi</div>
          <div style={{fontSize:11,color:T.textMuted,marginBottom:22,fontFamily:"'DM Mono',monospace"}}>◈ Dapat memasukkan tanggal lampau kapan saja</div>
          <div style={{display:"flex",background:T.toggleBg,borderRadius:14,padding:4,marginBottom:18,gap:4}}>
            {[{v:"expense",l:"Pengeluaran",i:"🔴"},{v:"income",l:"Pemasukan",i:"🟢"}].map(o=>(
              <button key={o.v} onClick={()=>setForm(f=>({...f,type:o.v,category:o.v==="income"?"gaji":"makan"}))} style={{flex:1,padding:"13px 0",borderRadius:11,border:"none",fontWeight:700,fontSize:13,background:form.type===o.v?(o.v==="expense"?"linear-gradient(135deg,#DC2626,#991B1B)":"linear-gradient(135deg,#16A34A,#166534)"):"transparent",color:form.type===o.v?"#fff":T.textMuted,boxShadow:form.type===o.v?`0 4px 18px ${o.v==="expense"?"rgba(220,38,38,0.3)":"rgba(22,163,74,0.3)"}`:"none"}}>{o.i} {o.l}</button>
            ))}
          </div>
          <div style={{marginBottom:14}}>
            <Lbl>Nominal</Lbl>
            <div style={{position:"relative"}}>
              <span style={{position:"absolute",left:16,top:"50%",transform:"translateY(-50%)",color:T.golddim,fontFamily:"'DM Mono',monospace",fontSize:13}}>Rp</span>
              <input type="number" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} placeholder="0" style={{...inputStyle,paddingLeft:48,fontSize:26,fontFamily:"'Cormorant Garamond',serif",fontWeight:700}}/>
            </div>
          </div>
          <div style={{marginBottom:14}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
              <Lbl mb={0}>Tanggal</Lbl>
              <span style={{background:`${T.blue}22`,border:`1px solid ${T.blue}44`,color:T.blue,borderRadius:6,padding:"2px 8px",fontSize:9,fontFamily:"'DM Mono',monospace",letterSpacing:1}}>BISA TANGGAL LAMPAU</span>
            </div>
            <input type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))} style={inputStyle}/>
          </div>
          <div style={{marginBottom:14}}>
            <Lbl>Kategori</Lbl>
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:7}}>
              {(form.type==="income"?INCOME_CATS:EXPENSE_CATS).map(cat=>{
                const sel=form.category===cat.id; const ac=form.type==="income"?T.income:T.expense;
                return <button key={cat.id} onClick={()=>setForm(f=>({...f,category:cat.id}))} style={{padding:"11px 6px",borderRadius:12,border:`1px solid ${sel?`${ac}55`:T.borderSub}`,background:sel?`${ac}18`:T.rowBg,color:sel?T.text:T.textMuted,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                  <span style={{fontSize:19}}>{cat.icon}</span><span style={{fontSize:9,fontWeight:600}}>{cat.label}</span>
                </button>;
              })}
            </div>
          </div>
          <div style={{marginBottom:22}}>
            <Lbl>Keterangan (Opsional)</Lbl>
            <input value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))} placeholder="Tulis keterangan transaksi…" style={inputStyle}/>
          </div>
          <button onClick={addTx} style={{width:"100%",padding:"17px 0",background:form.type==="income"?"linear-gradient(135deg,#22C55E,#15803D)":"linear-gradient(135deg,#DC2626,#991B1B)",border:"none",borderRadius:16,color:"#fff",fontSize:16,fontWeight:700,letterSpacing:.5,boxShadow:form.type==="income"?"0 8px 28px rgba(34,197,94,0.32)":"0 8px 28px rgba(220,38,38,0.32)"}}>Simpan Transaksi</button>
        </div>}

        {/* ════ RIWAYAT ════ */}
        {tab==="history"&&<div className="page">
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:30,fontWeight:700,color:T.cream,marginBottom:4}}>Riwayat</div>
          <div style={{fontSize:11,color:T.textMuted,marginBottom:18,fontFamily:"'DM Mono',monospace"}}>{monthLabel(filterMonth)} · {monthTxs.length} transaksi</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:18}}>
            {[{l:"PEMASUKAN",v:rp(totalInc),c:T.income},{l:"PENGELUARAN",v:rp(totalExp),c:T.expense}].map(s=>(
              <div key={s.l} style={{background:`${s.c}0C`,border:`1px solid ${s.c}25`,borderRadius:14,padding:"14px 15px"}}>
                <div style={{fontSize:9,color:`${s.c}99`,fontFamily:"'DM Mono',monospace",letterSpacing:1.5,marginBottom:4}}>{s.l}</div>
                <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,fontWeight:700,color:s.c}}>{s.v}</div>
              </div>
            ))}
          </div>
          {monthTxs.length===0?<div style={{textAlign:"center",color:T.textFaint,padding:"60px 0"}}>Tidak ada transaksi</div>:monthTxs.map(tx=><TxRow key={tx.id} tx={tx} onDelete={deleteTx}/>)}
        </div>}

        {/* ════ REKAP ════ */}
        {tab==="recap"&&<div className="page">
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:30,fontWeight:700,color:T.cream,marginBottom:4}}>Rekap Keuangan</div>
          <div style={{fontSize:11,color:T.textMuted,marginBottom:18,fontFamily:"'DM Mono',monospace"}}>Analisis bulanan & tahunan</div>
          <div style={{display:"flex",gap:8,marginBottom:18,alignItems:"center",flexWrap:"wrap"}}>
            <div style={{display:"flex",background:T.toggleBg,borderRadius:10,padding:3}}>
              {["monthly","yearly"].map(m=><button key={m} onClick={()=>setRecapMode(m)} style={{padding:"8px 14px",borderRadius:8,border:recapMode===m?`1px solid ${T.border}`:"1px solid transparent",background:recapMode===m?T.inputBg:"transparent",color:recapMode===m?T.gold:T.textMuted,fontSize:10,fontFamily:"'DM Mono',monospace",letterSpacing:1.5}}>{m==="monthly"?"BULANAN":"TAHUNAN"}</button>)}
            </div>
            <select value={recapYear} onChange={e=>setRecapYear(e.target.value)} style={{background:T.inputBg,border:`1px solid ${T.border}`,color:T.gold,borderRadius:10,padding:"8px 11px",fontSize:11,fontFamily:"'DM Mono',monospace"}}>
              {years.map(y=><option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:18}}>
            {[{l:"MASUK",v:rp(yrInc),c:T.income},{l:"KELUAR",v:rp(yrExp),c:T.expense},{l:"SALDO",v:(yrBal>=0?"+":"-")+rp(yrBal),c:yrBal>=0?T.goldlt:T.expense}].map(s=>(
              <div key={s.l} style={{background:`${s.c}0C`,border:`1px solid ${s.c}25`,borderRadius:16,padding:"14px 13px"}}>
                <div style={{fontSize:8,color:`${s.c}88`,fontFamily:"'DM Mono',monospace",letterSpacing:1.5,marginBottom:5}}>{s.l} {recapYear}</div>
                <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:14,fontWeight:700,color:s.c,lineHeight:1.2}}>{s.v}</div>
              </div>
            ))}
          </div>
          {recapMode==="monthly"&&<Card style={{marginBottom:16}} glow>
            <Lbl>Grafik 12 Bulan · {recapYear}</Lbl>
            <div style={{display:"flex",alignItems:"flex-end",gap:4,height:130,paddingBottom:26}}>
              {barMonths.map((m,i)=>{const hI=(m.income/barMax)*104;const hE=(m.expense/barMax)*104;const isA=filterMonth===m.mk;return(
                <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:2,cursor:"pointer"}} onClick={()=>{setFilterMonth(m.mk);setTab("history");}}>
                  <div style={{width:"100%",display:"flex",gap:1,alignItems:"flex-end",height:104}}>
                    <div style={{flex:1,height:`${hI}px`,minHeight:m.income>0?3:0,background:isA?T.income:`${T.income}55`,borderRadius:"3px 3px 0 0",transition:"height .6s ease",boxShadow:isA?`0 0 8px ${T.income}66`:"none"}}/>
                    <div style={{flex:1,height:`${hE}px`,minHeight:m.expense>0?3:0,background:isA?T.expense:`${T.expense}55`,borderRadius:"3px 3px 0 0",transition:"height .6s ease",boxShadow:isA?`0 0 8px ${T.expense}66`:"none"}}/>
                  </div>
                  <div style={{fontSize:8,fontFamily:"'DM Mono',monospace",color:isA?T.gold:T.textFaint,fontWeight:isA?700:400,marginTop:4}}>{m.label}</div>
                </div>
              );})}
            </div>
            <div style={{display:"flex",gap:16,justifyContent:"center"}}>
              {[{c:T.income,l:"Pemasukan"},{c:T.expense,l:"Pengeluaran"}].map(x=><div key={x.l} style={{display:"flex",alignItems:"center",gap:5,fontSize:10,color:T.textMuted}}><div style={{width:8,height:8,borderRadius:2,background:x.c}}/>{x.l}</div>)}
            </div>
          </Card>}
          {recapMode==="monthly"&&<Card>
            <Lbl>Detail Per Bulan · {recapYear}</Lbl>
            {barMonths.map((m,i)=>{const bal=m.income-m.expense;if(m.income===0&&m.expense===0)return null;const isA=filterMonth===m.mk;return(
              <div key={i} onClick={()=>{setFilterMonth(m.mk);setTab("history");}} style={{display:"flex",alignItems:"center",padding:"11px 13px",background:isA?T.inputBg:T.rowBg,border:`1px solid ${isA?T.border:T.borderSub}`,borderRadius:12,marginBottom:8,cursor:"pointer"}}>
                <div style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:T.gold,width:28}}>{m.label}</div>
                <div style={{flex:1,paddingLeft:10}}><span style={{fontSize:11,color:T.income,marginRight:10}}>+{rp(m.income)}</span><span style={{fontSize:11,color:T.expense}}>−{rp(m.expense)}</span></div>
                <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:14,fontWeight:700,color:bal>=0?T.goldlt:T.expense}}>{bal>=0?"+":"-"}{rp(bal)}</div>
                <span style={{color:T.textFaint,fontSize:12,marginLeft:8}}>→</span>
              </div>
            );})}
            {barMonths.every(m=>m.income===0&&m.expense===0)&&<div style={{textAlign:"center",color:T.textFaint,padding:"28px 0",fontSize:13}}>Tidak ada data untuk {recapYear}</div>}
          </Card>}
          {recapMode==="yearly"&&<Card>
            <Lbl>Rekap Per Tahun — Semua Data</Lbl>
            {years.map(yr=>{const yd=yearlyData[yr]||{income:0,expense:0};const yb=yd.income-yd.expense;const cnt=txs.filter(t=>t.date.startsWith(yr)).length;const isA=yr===recapYear;return(
              <div key={yr} onClick={()=>{setRecapYear(yr);setRecapMode("monthly");}} style={{display:"flex",alignItems:"center",padding:"15px 15px",background:isA?T.inputBg:T.rowBg,border:`1px solid ${isA?T.border:T.borderSub}`,borderRadius:14,marginBottom:10,cursor:"pointer",boxShadow:isA?`0 0 20px ${T.gold}08`:"none"}}>
                <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:22,fontWeight:700,color:isA?T.goldlt:T.textMuted,width:54}}>{yr}</div>
                <div style={{flex:1}}><div style={{display:"flex",gap:10,marginBottom:3}}><span style={{fontSize:11,color:T.income}}>▲ {rp(yd.income)}</span><span style={{fontSize:11,color:T.expense}}>▼ {rp(yd.expense)}</span></div><div style={{fontSize:9,color:T.textMuted,fontFamily:"'DM Mono',monospace"}}>{cnt} transaksi</div></div>
                <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:16,fontWeight:700,color:yb>=0?T.goldlt:T.expense}}>{yb>=0?"+":"-"}{rp(yb)}</div>
              </div>
            );})}
          </Card>}
        </div>}

        {/* ════ BUDGET ════ */}
        {tab==="budget"&&<div className="page">
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:30,fontWeight:700,color:T.cream,marginBottom:4}}>Budget</div>
          <div style={{fontSize:11,color:T.textMuted,marginBottom:18,fontFamily:"'DM Mono',monospace"}}>{monthLabel(filterMonth)} — pantau vs target</div>
          {budgetTotalLimit>0&&<div style={{background:`linear-gradient(135deg,${T.gold}14,${T.gold}05)`,border:`1px solid ${T.border}`,borderRadius:20,padding:"20px 22px",marginBottom:18,boxShadow:`0 0 40px ${T.gold}06,inset 0 1px 0 ${T.border}`}}>
            <Lbl>Ringkasan Total Budget · {monthLabel(filterMonth)}</Lbl>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:16}}>
              {[{l:"TOTAL BUDGET",v:rp(budgetTotalLimit),c:T.gold},{l:"TOTAL TERPAKAI",v:rp(budgetTotalSpent),c:T.expense},{l:"SISA BUDGET",v:rp(budgetTotalSisa),c:budgetTotalSisa>=0?T.income:T.expense}].map(s=>(
                <div key={s.l} style={{background:`${s.c}12`,border:`1px solid ${s.c}28`,borderRadius:14,padding:"13px 12px"}}>
                  <div style={{fontSize:8,color:`${s.c}88`,fontFamily:"'DM Mono',monospace",letterSpacing:1,marginBottom:6}}>{s.l}</div>
                  <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:14,fontWeight:700,color:s.c,lineHeight:1.2}}>{s.v}</div>
                </div>
              ))}
            </div>
            <div><div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}><span style={{fontSize:10,color:T.textSub,fontFamily:"'DM Mono',monospace"}}>TOTAL PEMAKAIAN</span><span style={{fontSize:10,color:budgetTotalSpent>budgetTotalLimit?T.expense:T.gold,fontFamily:"'DM Mono',monospace"}}>{budgetTotalLimit>0?((budgetTotalSpent/budgetTotalLimit)*100).toFixed(1):0}%</span></div>
            <div style={{height:8,background:T.trackBg,borderRadius:99}}><div style={{height:"100%",width:`${Math.min((budgetTotalSpent/budgetTotalLimit)*100,100)}%`,background:budgetTotalSpent>budgetTotalLimit?`linear-gradient(90deg,${T.expense},${T.orange})`:budgetTotalSpent/budgetTotalLimit>0.8?`linear-gradient(90deg,${T.orange},${T.gold})`:`linear-gradient(90deg,${T.gold},${T.income})`,borderRadius:99,transition:"width .8s ease"}}/></div></div>
          </div>}
          <Card style={{marginBottom:18}} glow>
            <Lbl>Tambah / Ubah Budget</Lbl>
            <select value={budgetCat} onChange={e=>setBudgetCat(e.target.value)} style={{...inputStyle,marginBottom:10}}>
              {EXPENSE_CATS.map(c=><option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
            </select>
            <div style={{display:"flex",gap:10}}>
              <input type="number" value={budgetAmt} onChange={e=>setBudgetAmt(e.target.value)} placeholder="Nominal budget" style={{...inputStyle,fontFamily:"'DM Mono',monospace"}}/>
              <button onClick={setBudgetHandler} style={{padding:"12px 20px",flexShrink:0,background:`linear-gradient(135deg,${T.gold},${T.golddim})`,border:"none",borderRadius:13,color:T.obsidian,fontSize:12,fontWeight:700,boxShadow:`0 4px 16px ${T.gold}44`}}>SET</button>
            </div>
          </Card>
          {EXPENSE_CATS.map(cat=>{const limit=budgets[cat.id];const spent=monthTxs.filter(t=>t.type==="expense"&&t.category===cat.id).reduce((s,t)=>s+t.amount,0);if(!limit&&!spent)return null;const pct=limit?(spent/limit)*100:0;const over=pct>100;const warn=pct>80;const bc=over?T.expense:warn?T.orange:T.income;return(
            <div key={cat.id} style={{background:over?`${T.expense}07`:T.rowBg,border:`1px solid ${over?`${T.expense}28`:T.borderSub}`,borderRadius:16,padding:"16px 17px",marginBottom:10}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:10,alignItems:"flex-start"}}>
                <span style={{fontWeight:600,fontSize:14,color:T.text}}>{cat.icon} {cat.label}</span>
                <div style={{textAlign:"right"}}><div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:14,fontWeight:700,color:bc}}>{rp(spent)}</div>{limit&&<div style={{fontSize:9,color:T.textMuted,fontFamily:"'DM Mono',monospace"}}>dari {rp(limit)}</div>}</div>
              </div>
              {limit?<><div style={{height:6,background:T.trackBg,borderRadius:99}}><div style={{height:"100%",width:`${Math.min(pct,100)}%`,background:`linear-gradient(90deg,${bc},${bc}88)`,borderRadius:99,transition:"width .6s ease",boxShadow:over?`0 0 6px ${T.expense}55`:undefined}}/></div><div style={{marginTop:6,fontSize:9,fontFamily:"'DM Mono',monospace",color:over?T.expense:warn?T.orange:T.textMuted}}>{over?`⚠ MELEBIHI BUDGET ${pct.toFixed(0)}%`:warn?`⚡ ${pct.toFixed(0)}% TERPAKAI — HAMPIR PENUH`:`${pct.toFixed(0)}% TERPAKAI`}</div></>:<div style={{fontSize:9,color:T.textFaint,fontFamily:"'DM Mono',monospace"}}>◈ Budget belum ditetapkan</div>}
            </div>
          );})}
        </div>}

      </div>

      {/* BOTTOM NAV */}
      <div style={{position:"fixed",bottom:0,left:0,right:0,zIndex:200,background:T.navBg,backdropFilter:"blur(28px)",borderTop:`1px solid ${T.border}`,display:"flex",padding:"8px 0 18px"}}>
        {NAV.map(n=>{const active=tab===n.id;const isAdd=n.id==="add";return(
          <button key={n.id} onClick={()=>setTab(n.id)} style={{flex:1,background:"none",border:"none",display:"flex",flexDirection:"column",alignItems:"center",gap:3,padding:"6px 0"}}>
            <div style={{width:isAdd?46:40,height:isAdd?46:40,borderRadius:isAdd?15:13,display:"flex",alignItems:"center",justifyContent:"center",fontSize:isAdd?19:15,background:isAdd?(active?`linear-gradient(135deg,${T.gold},${T.golddim})`:T.inputBg):(active?T.inputBg:"transparent"),border:active&&!isAdd?`1px solid ${T.border}`:isAdd?`1px solid ${T.border}`:"none",color:active?(isAdd?T.obsidian:T.gold):T.textMuted,transition:"all .2s",boxShadow:active&&isAdd?`0 4px 18px ${T.gold}44`:undefined}}>{n.icon}</div>
            <span style={{fontSize:8,fontFamily:"'DM Mono',monospace",letterSpacing:.5,color:active?T.gold:T.textFaint}}>{n.label}</span>
          </button>
        );})}
      </div>
    </div>
  );
}
