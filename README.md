# KasKu ◆ — Panduan Deploy ke Vercel + Supabase

Ikuti langkah di bawah ini secara berurutan. Tidak memerlukan keahlian coding.

---

## LANGKAH 1 — Buat Akun Supabase (Database)

1. Buka **https://supabase.com** → klik **Start your project**
2. Daftar dengan akun Google atau email
3. Klik **New Project**
   - Organization: (biarkan default)
   - Name: `kasku`
   - Database Password: buat password kuat (simpan!)
   - Region: pilih **Southeast Asia (Singapore)**
4. Tunggu project selesai dibuat (~2 menit)

---

## LANGKAH 2 — Buat Tabel Database di Supabase

Buka **SQL Editor** di sidebar kiri Supabase, lalu jalankan query berikut:

```sql
-- Tabel transaksi
CREATE TABLE transactions (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('income','expense')),
  amount     NUMERIC NOT NULL CHECK (amount > 0),
  category   TEXT NOT NULL,
  note       TEXT DEFAULT '',
  date       DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabel budget
CREATE TABLE budgets (
  id       UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id  UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  category TEXT NOT NULL,
  amount   NUMERIC NOT NULL CHECK (amount > 0),
  UNIQUE(user_id, category)
);

-- Tabel settings (tema dll)
CREATE TABLE settings (
  id      UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  key     TEXT NOT NULL,
  value   TEXT NOT NULL,
  UNIQUE(user_id, key)
);

-- Keamanan: hanya bisa akses data milik sendiri (Row Level Security)
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets      ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings     ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_own_transactions" ON transactions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "user_own_budgets"      ON budgets      FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "user_own_settings"     ON settings     FOR ALL USING (auth.uid() = user_id);
```

Klik **Run** (Ctrl+Enter). Pastikan muncul pesan "Success".

---

## LANGKAH 3 — Ambil API Key Supabase

1. Di sidebar Supabase → **Project Settings** → **API**
2. Salin dua nilai berikut:
   - **Project URL** → contoh: `https://abcdefgh.supabase.co`
   - **anon public** key → string panjang dimulai `eyJ...`

---

## LANGKAH 4 — Upload Kode ke GitHub

1. Buka **https://github.com** → daftar/login
2. Klik **New repository** → nama: `kasku` → **Create repository**
3. Download dan install **GitHub Desktop** dari https://desktop.github.com
4. Clone repository yang baru dibuat
5. **Salin semua file** dari folder `kasku` ini ke dalam folder repository
6. Di GitHub Desktop → klik **Commit to main** → **Push origin**

---

## LANGKAH 5 — Deploy ke Vercel

1. Buka **https://vercel.com** → daftar dengan akun GitHub
2. Klik **Add New Project** → pilih repository `kasku`
3. Di bagian **Environment Variables**, tambahkan:

   | Name | Value |
   |------|-------|
   | `REACT_APP_SUPABASE_URL` | URL dari Langkah 3 |
   | `REACT_APP_SUPABASE_ANON` | anon key dari Langkah 3 |

4. Klik **Deploy** → tunggu ~3 menit
5. Vercel akan memberikan URL seperti: `https://kasku-xxx.vercel.app`

---

## SELESAI! 🎉

Aplikasi Anda sekarang:
- ✅ Bisa diakses dari **HP, laptop, tablet mana pun**
- ✅ Data tersimpan **permanen di cloud Supabase**
- ✅ Setiap akun punya data **terpisah & aman**
- ✅ Bisa **daftar & login** dengan email
- ✅ **Gratis** untuk penggunaan personal

---

## Tips Tambahan

### Membagikan ke Keluarga
Cukup kirimkan URL Vercel. Mereka bisa daftar akun sendiri dan punya data terpisah.

### Custom Domain (Opsional)
Di Vercel → Settings → Domains → tambahkan domain Anda sendiri (misal: kasku.namadomain.com)

### Backup Data
Fitur Export JSON dan CSV tetap tersedia di dalam aplikasi sebagai backup tambahan.

---

## Struktur File

```
kasku/
├── public/
│   └── index.html
├── src/
│   ├── App.jsx        ← Aplikasi utama
│   ├── Auth.jsx       ← Halaman login/daftar
│   ├── supabase.js    ← Koneksi database
│   └── index.js       ← Entry point
├── .env.example       ← Template environment variables
├── package.json
├── vercel.json
└── README.md          ← File ini
```
