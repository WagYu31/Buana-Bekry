# BUANA Bakery & Coffee — Audit Kunjungan Toko & BI Dashboard

Web app audit kunjungan toko (54 poin SOP Audit SC) dengan **Dashboard BI interaktif ala Power BI**, dukungan **100+ toko**, **kompresi foto otomatis**, **Import & Export Excel (.xlsx)**, serta **Cetak / Save PDF A4**.

## Fitur Utama
- **Dashboard BI Interaktif**: 4 Filter Slicer (*Bulan, Area/SPV, Nama Toko, Jenis Kunjungan*), 6 Kartu KPI, 5 Grafik (Tren Bulanan vs Target 85, Skor Bagian A–G, Distribusi KPI, Performa per Area/SPV, Pareto Top 8 Temuan), Ranking Toko Terbaik/Terendah, dan Ringkasan Bagian H.
- **Form Audit 54 Poin (`A1`–`G12`)**: Sticky Live Score Bar (`Sesuai ÷ (54 – N/A) × 100`), Evaluasi SPG/SPB (1–5), Catatan Stok Mkt SC, Bagian H (Kerusakan, Komplain, Anak Training), Temuan Utama & SLA Overdue, serta upload foto langsung dari kamera HP (kompresi otomatis ~150 KB/foto).
- **Import & Export Excel (.xlsx)**: Langsung impor data dari file Excel yang sudah diisi (mendukung format 40 tab toko vertikal maupun tabel) tanpa input ulang.
- **Cetak Laporan A4 / PDF**: Form audit resmi berlogo BUANA lengkap dengan galeri foto dan 3 blok tanda tangan.

## Deploy ke Vercel
1. Hubungkan repository ini di [vercel.com](https://vercel.com) → Framework **Vite** akan terdeteksi otomatis → klik **Deploy**.
2. *(Opsional untuk sinkronisasi Multi-HP Real-Time)*: Jalankan `supabase-schema.sql` di Supabase, lalu tambahkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di **Vercel → Settings → Environment Variables**.

---
© 2026 **Wahyu** — WhatsApp / Support: [0857-7159-3522](https://wa.me/6285771593522)
