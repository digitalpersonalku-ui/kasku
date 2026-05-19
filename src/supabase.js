import { createClient } from '@supabase/supabase-js';

// ─── Isi dengan URL dan Key dari dashboard Supabase Anda ───────────────────
// Lihat panduan setup di README.md
const SUPABASE_URL  = process.env.REACT_APP_SUPABASE_URL  || '';
const SUPABASE_ANON = process.env.REACT_APP_SUPABASE_ANON || '';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON);

/* ═══════════════════════════════════════════════════════════
   DATABASE HELPERS
   Semua fungsi async, return { data, error }
═══════════════════════════════════════════════════════════ */

// ── Transactions ──────────────────────────────────────────
export async function fetchTransactions(userId) {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false });
  return { data: data || [], error };
}

export async function insertTransaction(tx) {
  const { data, error } = await supabase
    .from('transactions')
    .insert([tx])
    .select()
    .single();
  return { data, error };
}

export async function deleteTransaction(id) {
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id);
  return { error };
}

export async function deleteAllTransactions(userId) {
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('user_id', userId);
  return { error };
}

export async function importTransactions(userId, txList) {
  // Hapus semua lalu insert ulang
  await deleteAllTransactions(userId);
  const rows = txList.map(t => ({
    user_id:    userId,
    type:       t.type,
    amount:     t.amount,
    category:   t.category,
    note:       t.note || '',
    date:       t.date,
    created_at: t.createdAt || new Date().toISOString(),
  }));
  const { data, error } = await supabase.from('transactions').insert(rows).select();
  return { data, error };
}

// ── Budgets ───────────────────────────────────────────────
export async function fetchBudgets(userId) {
  const { data, error } = await supabase
    .from('budgets')
    .select('*')
    .eq('user_id', userId);
  if (!data) return { data: {}, error };
  // Ubah array rows → object { category: amount }
  const obj = {};
  data.forEach(r => { obj[r.category] = r.amount; });
  return { data: obj, error };
}

export async function upsertBudget(userId, category, amount) {
  const { error } = await supabase
    .from('budgets')
    .upsert({ user_id: userId, category, amount }, { onConflict: 'user_id,category' });
  return { error };
}

export async function deleteAllBudgets(userId) {
  const { error } = await supabase.from('budgets').delete().eq('user_id', userId);
  return { error };
}

// ── Settings (tema) ───────────────────────────────────────
export async function fetchSettings(userId) {
  const { data } = await supabase
    .from('settings')
    .select('value')
    .eq('user_id', userId)
    .eq('key', 'theme')
    .single();
  return data ? data.value : null;
}

export async function upsertSetting(userId, key, value) {
  await supabase
    .from('settings')
    .upsert({ user_id: userId, key, value }, { onConflict: 'user_id,key' });
}
