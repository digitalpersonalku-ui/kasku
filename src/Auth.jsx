import { useState } from 'react';
import { supabase } from './supabase';

const DARK_BG    = '#09090E';
const GOLD       = '#C9A84C';
const GOLD_DIM   = '#7A5E1A';
const CREAM      = '#F0E6CC';
const GREEN      = '#4ADE80';
const RED        = '#F87171';

export default function Auth({ onLogin }) {
  const [mode,     setMode]     = useState('login'); // login | register | forgot
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [message,  setMessage]  = useState(null); // { text, ok }

  const msg = (text, ok = false) => setMessage({ text, ok });

  const handleLogin = async () => {
    if (!email || !password) { msg('Email dan password wajib diisi'); return; }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) msg(error.message); else onLogin();
  };

  const handleRegister = async () => {
    if (!email || !password) { msg('Email dan password wajib diisi'); return; }
    if (password.length < 6)  { msg('Password minimal 6 karakter'); return; }
    setLoading(true);
    const { error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) msg(error.message);
    else msg('✓ Akun dibuat! Cek email Anda untuk verifikasi.', true);
  };

  const handleForgot = async () => {
    if (!email) { msg('Masukkan email Anda terlebih dahulu'); return; }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setLoading(false);
    if (error) msg(error.message);
    else msg('✓ Link reset password telah dikirim ke email Anda', true);
  };

  const inputStyle = {
    width: '100%', padding: '14px 16px',
    background: 'rgba(201,168,76,0.06)',
    border: '1px solid rgba(201,168,76,0.2)',
    borderRadius: 13, color: CREAM,
    fontSize: 14, fontFamily: "'DM Sans',sans-serif",
    outline: 'none', marginBottom: 12,
    boxSizing: 'border-box',
  };

  return (
    <div style={{
      minHeight: '100vh', background: DARK_BG,
      backgroundImage: 'radial-gradient(ellipse at 15% 0%,rgba(201,168,76,0.08) 0%,transparent 50%),radial-gradient(ellipse at 85% 100%,rgba(96,165,250,0.05) 0%,transparent 50%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20, fontFamily: "'DM Sans',sans-serif",
    }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;700&family=DM+Sans:wght@400;600;700&family=DM+Mono:wght@400;500&display=swap');*{box-sizing:border-box;margin:0;padding:0;}`}</style>

      <div style={{
        width: '100%', maxWidth: 400,
        background: 'rgba(23,23,34,0.9)',
        border: '1px solid rgba(201,168,76,0.2)',
        borderRadius: 24, padding: '36px 32px',
        backdropFilter: 'blur(20px)',
        boxShadow: '0 0 80px rgba(201,168,76,0.06), inset 0 1px 0 rgba(201,168,76,0.15)',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 36, fontWeight: 700, color: CREAM }}>
            KasKu <span style={{ color: GOLD }}>◆</span>
          </div>
          <div style={{ fontSize: 9, color: GOLD_DIM, fontFamily: "'DM Mono',monospace", letterSpacing: 3, marginTop: 4 }}>
            PREMIUM FINANCE TRACKER
          </div>
        </div>

        {/* Mode tabs */}
        <div style={{ display: 'flex', background: 'rgba(255,255,255,0.04)', borderRadius: 12, padding: 3, marginBottom: 24, gap: 3 }}>
          {[{ v: 'login', l: 'Masuk' }, { v: 'register', l: 'Daftar' }].map(o => (
            <button key={o.v} onClick={() => { setMode(o.v); setMessage(null); }} style={{
              flex: 1, padding: '10px 0', borderRadius: 10, border: 'none',
              background: mode === o.v ? 'rgba(201,168,76,0.15)' : 'transparent',
              color: mode === o.v ? GOLD : '#555',
              fontFamily: "'DM Sans',sans-serif", fontWeight: 600, fontSize: 13,
              cursor: 'pointer',
              border: mode === o.v ? '1px solid rgba(201,168,76,0.2)' : '1px solid transparent',
            }}>{o.l}</button>
          ))}
        </div>

        {/* Fields */}
        <div style={{ fontSize: 9, color: GOLD_DIM, fontFamily: "'DM Mono',monospace", letterSpacing: 2, marginBottom: 8 }}>EMAIL</div>
        <input type="email" value={email} onChange={e => setEmail(e.target.value)}
          placeholder="nama@email.com" style={inputStyle}
          onKeyDown={e => e.key === 'Enter' && (mode === 'login' ? handleLogin() : handleRegister())}
        />

        {mode !== 'forgot' && (
          <>
            <div style={{ fontSize: 9, color: GOLD_DIM, fontFamily: "'DM Mono',monospace", letterSpacing: 2, marginBottom: 8 }}>PASSWORD</div>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              placeholder="••••••••" style={inputStyle}
              onKeyDown={e => e.key === 'Enter' && (mode === 'login' ? handleLogin() : handleRegister())}
            />
          </>
        )}

        {/* Message */}
        {message && (
          <div style={{
            padding: '10px 14px', borderRadius: 10, marginBottom: 16,
            background: message.ok ? `${GREEN}15` : `${RED}15`,
            border: `1px solid ${message.ok ? GREEN : RED}33`,
            color: message.ok ? GREEN : RED,
            fontSize: 12, fontFamily: "'DM Mono',monospace",
          }}>{message.text}</div>
        )}

        {/* Action button */}
        <button
          onClick={mode === 'login' ? handleLogin : mode === 'register' ? handleRegister : handleForgot}
          disabled={loading}
          style={{
            width: '100%', padding: '15px 0',
            background: 'linear-gradient(135deg,#C9A84C,#7A5E1A)',
            border: 'none', borderRadius: 14, color: DARK_BG,
            fontSize: 15, fontWeight: 700, cursor: 'pointer',
            boxShadow: '0 6px 24px rgba(201,168,76,0.35)',
            opacity: loading ? .6 : 1, marginBottom: 16,
            fontFamily: "'DM Sans',sans-serif",
          }}>
          {loading ? 'Memproses…' : mode === 'login' ? 'Masuk' : mode === 'register' ? 'Buat Akun' : 'Kirim Link Reset'}
        </button>

        {/* Footer links */}
        <div style={{ textAlign: 'center', fontSize: 12, color: '#444' }}>
          {mode === 'login' && (
            <span onClick={() => { setMode('forgot'); setMessage(null); }}
              style={{ color: GOLD, cursor: 'pointer', fontFamily: "'DM Mono',monospace", fontSize: 11 }}>
              Lupa password?
            </span>
          )}
          {mode === 'forgot' && (
            <span onClick={() => { setMode('login'); setMessage(null); }}
              style={{ color: GOLD, cursor: 'pointer', fontFamily: "'DM Mono',monospace", fontSize: 11 }}>
              ← Kembali ke login
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
