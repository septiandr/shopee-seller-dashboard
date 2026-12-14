# SHOPEE PLAYBOOK & EXPERIMENT LOGBOOK — TOKO ZERA (`shop_id: 42890975`)

> Dokumen ini adalah sumber kebenaran operasional harian untuk **Toko Zera** di Shopee. Setiap keputusan iklan, harga, dan promo wajib berlandaskan data live, dicatat efeknya, dan dipelajari polanya agar toko bertumbuh (*growth*) tanpa boncos.

---

## 1. Aturan Emas Operasional (Wajib Dipatuhi)

1. **Dilarang Mengubah Setting Secara Otomatis / Sepihak**
   - Tidak boleh mengubah Target ROAS, pause/resume campaign, budget iklan, harga produk, promo, atau deskripsi langsung tanpa persetujuan eksplisit user.
2. **Protokol Konfirmasi Wajib (`USULAN UBAH`)**
   - Jika data menunjukkan perlunya perubahan, ajukan sebagai **`USULAN UBAH`** dengan rincian:
     - Parameter yang diusulkan diubah dan angka persisnya (*sebelum → sesudah*).
     - Alasan konkret berbasis data live (spend, CPC, klik, order valid, laba bersih riil, dan perilaku algoritma).
     - Risiko dan ekspektasi hasil.
   - Eksekusi ke Shopee API hanya dilakukan **setelah user memberi konfirmasi eksplisit**.
3. **Disiplin Kesabaran (`TAHAN`)**
   - Jika kondisi belum memenuhi pemicu perubahan atau masa pantau algoritma belum cukup, putuskan **`TAHAN`** disertai alasan dan jadwal evaluasi berikutnya.
4. **Prinsip Anti-Pause ("Sebisa Mungkin Tidak Mem-pause Iklan"):**
   - **Selalu utamakan opsi non-pause terlebih dahulu.** Jika sebuah iklan kurang efisien, prioritaskan solusi optimasi seperti: (a) penyesuaian **Target ROAS** lebih ketat, (b) membatasi **Modal Harian** (*budget cap*, tidak dibiarkan `Unlimited (0)`), atau (c) perbaikan kualitas listing/hook judul/pembayaran (mis. menarik pembeli COD yang berkualitas) sebelum mempertimbangkan `pause`.
5. **Tujuan Utama: Toko Growth tapi Tidak Boncos**
   - Kejar pertumbuhan volume penjualan, peningkatan kredibilitas (*sold count*), dan akumulasi **Laba Bersih Riil** positif—bukan sekadar metrik vanity di dashboard iklan.
6. **Pembelajaran Berkelanjutan Algoritma Shopee GMV Max**
   - Setiap pemeriksaan harian wajib mempelajari respons algoritma GMV Max terhadap perubahan terakhir dan mencatat temuan baru di logbook dokumen ini.

---

## 2. Profil Toko & Unit Economics (`shop_id: 42890975`)

### A. Biaya Pokok Produksi (HPP — `config.json`)
- **HPP Cover Knalpot (`hpp_cover`):** `Rp 6.200` / pcs
- **HPP Baut / Mur (`hpp_bolt`):** `Rp 1.400` / set (`2 × Rp 700`)
- **Total HPP per unit:**
  - Varian Tanpa Baut: `Rp 6.200`
  - Varian Plus Baut / Mur: `Rp 7.600`

### B. Potongan Shopee (`config.json`)
- **Biaya Administrasi (`shopee_admin_fee_pct`):** `8,25%`
- **Biaya Layanan Gratis Ongkir XTRA (`shopee_gratis_ongkir_xtra_pct`):** `5,50%`
- **Biaya Promo / Auto Topup (`shopee_promo_auto_topup_pct`):** `3,33%`
- **PPh 22 (`shopee_pph22_pct`):** `0,50%`
- **Total potongan persentase:** `17,58%` dari omzet
- **Biaya proses pesanan (`shopee_process_fee_flat`):** `Rp 1.250` flat per pesanan

### C. Daftar Produk & Campaign Iklan
| Produk | Item ID | Campaign ID | Rating | Sold Count | Status Iklan | Target ROAS | Catatan Strategis |
|---|---|---|---:|---:|---|---:|---|
| **Produk 1** (Cover Tutup Knalpot Vario 125 150 Old New Fi Airblade - Pelindung Knalpot Tebal PNP) | `50601691171` | `440527070` | `5.0` | `72+` | `ongoing` | `4.2` | Tulang punggung toko; rating sempurna; prioritas traffic utama. |
| **Produk 2** (Cover Tutup Knalpot Airblade Vario 125 150 Old New LED 2012-2025 Pelindung Knalpot Tebal PNP) | `53251197708` | `494089935` | `4.67` | `23+` | `ongoing` | `5.5` | Judul, deskripsi & 5 foto galeri dibersihkan 14 Des (`0` watermark); ROAS diketatkan tanpa pause. |
| **Produk 3** (Cover Tutup Knalpot Vario 125 / 150, PCX, Airblade – Model Baru) | `57702192586` | `494053441` | `4.44` | `55+` | `ongoing` | `4.8` | Cover HAKI Honda Genuine Parts sudah diganti; cancel rate terendah (`5,6%`); re-aktivasi dengan ROAS `4.8`. |

### D. Promo Aktif
- **Promo Diskon Harga Coret ("Promo Spesial Toko Zera"):** `discount_id: 535109040341405` (~35% off):
  - `Rp 28.000 → Rp 18.000`
  - `Rp 30.000 → Rp 19.500`
  - `Rp 33.000 → Rp 21.500`
  - `Rp 36.000 → Rp 23.500`
  - `Rp 38.000 → Rp 24.500`
  - `Rp 39.000 → Rp 25.500`
- **Paket Diskon ("Beli 2 Diskon Rp 1.000"):** `bundle_deal_id: 535107417157664`

### E. Tabel BEP ROAS per Tier Harga (1 pcs, termasuk potongan 17,58% + Rp 1.250)
- `Rp 18.000` (tanpa baut, HPP `Rp 6.200`): BEP ROAS **`2.44x`**
- `Rp 19.500` (tanpa baut, HPP `Rp 6.200`): BEP ROAS **`2.26x`**
- `Rp 21.500` (plus baut, HPP `Rp 7.600`): BEP ROAS **`2.42x`**
- `Rp 23.500` (plus baut, HPP `Rp 7.600`): BEP ROAS **`2.23x`**
- `Rp 24.500 – Rp 25.500` (plus baut, HPP `Rp 7.600`): BEP ROAS **`2.10x – 2.16x`**

> **Ambang Aman Toko:** Jaga ROAS riil (berbasis omzet pesanan valid) minimal di atas **`2.5x`** sebagai batas impas aman setelah memperhitungkan risiko pembatalan/COD dan biaya flat pesanan kecil.

---

## 3. Temuan Empiris Algoritma Shopee GMV Max (Basis Pengetahuan)

1. **Realization Ratio (~70% saat kompetisi/event):**
   - Pada `2026-12-11` (H-1 12.12), Target ROAS `3.4x` dengan budget unlimited (`budget=0`) hanya menghasilkan ROAS aktual **`2.39x`** (~70% dari target) karena CPC melonjak dari normal `Rp 700–800/klik` ke **`Rp 1.909/klik`**.
   - Implikasi: Saat biaya lelang tinggi (event promo / payday / tanggal kembar), Target ROAS perlu buffer ~30–40% di atas target ROAS aktual yang diinginkan.
2. **Throttling & Zero-Click oCPM Bleed:**
   - Target ROAS `5.7x` (5–9 Desember 2026) mencekik lelang hingga 0 order selama 5 hari berturut-turut, namun iklan tetap menyedot biaya impresi (CPM) kecil sekitar `Rp 1.066–Rp 1.343/hari` tanpa klik.
   - Implikasi: Target ROAS terlalu tinggi tetap menimbulkan biaya bocor halus; campaign yang tidak produktif lebih baik di-`pause` ketimbang dibiarkan ber-ROAS ekstrem tanpa trafik.
3. **Kanibalisasi Keyword Antar Produk Sejenis:**
   - Menjalankan 3 campaign produk cover knalpot Vario/Airblade secara bersamaan memecah pool pembelajaran (*learning data*) dan saling menaikkan bid lelang.
   - Implikasi: Fokuskan anggaran ke Produk 1 (`5.0★`) dan Produk 2 (`4.67★`), sementara Produk 3 di-`pause` selama fase stabilisasi profit.
4. **Distorsi Metrik Iklan vs Realita COD:**
   - Metrik `broad_gmv` dan `broad_order` dari dashboard iklan tetap menghitung pesanan yang kemudian dibatalkan (terutama COD).
   - Implikasi: Semua keputusan harian wajib memakai **Omzet Valid & Laba Bersih Riil** (Pesanan Valid dikurangi HPP, potongan Shopee riil, dan ad spend), bukan semata `broad_roi`.
5. **Hipotesis Sedang Diuji (`2026-12-11` s/d `2026-12-13`):**
   - Apakah Target ROAS **`4.2x` (Produk 1)** dan **`4.8x` (Produk 2)** dengan Produk 3 **`paused`** mampu menahan lonjakan CPC saat 12.12 agar ROAS aktual mendarat di kisaran **`3.0x–3.6x`** dengan Laba Bersih Riil positif.

---

## 4. SOP Pengambilan Keputusan Harian (`TAHAN` vs `USULAN UBAH`)

### Alur Kerja Harian
1. Jalankan `bun server/daily_report.ts` (100% read-only; hanya refresh token OAuth bila kedaluwarsa).
2. Bandingkan output hari ini dengan tren 3 hari terakhir, hipotesis aktif, dan aturan di playbook ini.
3. Susun laporan ringkas ke user yang WAJIB membandingkan **Klaim Iklan vs Penjualan Closing Riil per Produk**: Saldo Iklan, Status Campaign, Performa Iklan vs Order Closing Valid/Batal/Unpaid, **ROAS Riil (`Omzet Closing Valid / Spend`)**, **Cancel Rate (%)**, Kesehatan Produk, serta **Laba Bersih Riil** (jangan pernah berpatokan pada ROAS dashboard iklan saja).
4. Putuskan **`TAHAN`** atau ajukan **`USULAN UBAH`** (dengan angka persis, alasan konkret, risiko, dan meminta konfirmasi user).
5. Catat hasil pengamatan harian & pelajaran baru ke Bagian 5.

### Kriteria `TAHAN` (Default — Jaga Fase Learning Algoritma)
- Belum genap **48 jam** sejak perubahan Target ROAS / status campaign terakhir **dan** tidak ada pemicu darurat boncos; ATAU
- Volume data campaign masih terlalu kecil (**`< 20 klik`** sejak perubahan terakhir); ATAU
- Laba Bersih Riil positif, atau rugi fase learning masih tipis (**`< Rp 15.000`** dalam 48 jam) sementara klik & atensi tetap sehat.

### Kriteria `USULAN UBAH` (Wajib Konfirmasi User Sebelum Eksekusi)
- **Darurat Boncos:** Ad spend harian **`> Rp 50.000`** dengan ROAS riil **`< 2.3x`** (di bawah BEP), ATAU rugi bersih kumulatif **`> Rp 25.000`** dalam 24–48 jam → **prioritaskan** naikkan Target ROAS `+0.4` s/d `+1.0` dan/atau pasang **Modal Harian (*daily budget cap*)** ketat (minimal Shopee **`Rp 25.000/hari`**, jangan dibiarkan `Unlimited (0)`).
- **Trafik Mati:** Sudah **`> 48 jam`** sejak perubahan terakhir, Produk 1 mendapat **`< 5 klik/hari`** dan spend **`< Rp 5.000/hari`** → usulkan turunkan Target ROAS bertahap `-0.3` s/d `-0.5`.
- **Siap Scale / Ekspansi:** Sudah **`> 72 jam`** stabil dengan ROAS riil **`> 4.0x`** dan Laba Bersih Riil positif konsisten → usulkan pelonggaran kecil Target ROAS `-0.2` s/d `-0.3` atau uji aktifkan kembali Produk 3 secara terkontrol.
- **Cancel COD Tinggi:** Tingkat pembatalan COD Produk 2 **`> 30%`** → usulkan pengetatan Target ROAS Produk 2 atau evaluasi pengaturan COD.

---

## 5. Log Keputusan & Eksperimen Harian

### `2026-12-10` — Fondasi Promo, Listing & Target ROAS Awal
- **Aksi Tereksekusi (atas arahan user):**
  - Aktivasi Harga Coret (~35% off, `discount_id: 535109040341405`) dan Paket Diskon Beli 2 Diskon Rp 1.000 (`bundle_deal_id: 535107417157664`).
  - Membalas ulasan bintang 1 `armanjave` di Produk 3 (`comment_id: 81015094064`) dengan permintaan maaf murni tanpa menjanjikan kirim baut susulan.
  - Set Target ROAS awal: Produk 1 `3.4`, Produk 2 `3.8`, Produk 3 `4.0`.
- **Pelajaran:** Menurunkan ROAS dari `5.7x` ke `3.4x–4.0x` menghidupkan kembali impresi & klik secara instan setelah 5 hari macet.

### `2026-12-11` — Evaluasi H-1 12.12 & Rem Lonjakan CPC
- **Data Live:**
  - CPC melonjak ke `Rp 1.909/klik` (27 klik = `Rp 51.549` pada campaign aktif; total ad spend hari itu `Rp 57.554`).
  - Pesanan valid: 3 order (7 pcs), Real GMV `Rp 123.000`, Potongan Shopee `-Rp 25.373`, HPP `-Rp 43.400`, Laba Kotor `+Rp 54.227`, Laba Bersih Riil **`-Rp 3.327`**.
  - Saldo iklan malam (`19:48 WIB`): `Rp 208.063`.
- **Keputusan Tereksekusi (`19:48 WIB`):**
  - Produk 1 (`440527070`): Target ROAS `3.4 → 4.2` (`ongoing`)
  - Produk 2 (`494089935`): Target ROAS `3.8 → 4.8` (`ongoing`)
  - Produk 3 (`494053441`): `paused` (sebelumnya `4.0`)
- **Rekap Penutupan Full Day `2026-12-11` (Tarikan Live 13 Des):**
  - Total Ad Spend: `Rp 59.987` (Imp `2.448`, Klik `56`, Avg CPC `Rp 1.071`, Broad Iklan `5` ord / `Rp 164.500` / ROAS `2.74x`).
  - Pesanan Valid: `5` order (`9 pcs`), Omzet Valid `Rp 168.500`, Fee `-Rp 35.874`, HPP `-Rp 57.200`, Laba Kotor `+Rp 75.426`.
  - **Laba Bersih Riil Full Day: `+Rp 15.439`** (`ROAS Riil 2.81x`) berkat tambahan order malam hari.

### `2026-12-12` — Hari 1 Masa Pantau (12.12): CPC Mereda, tapi Cancel COD Produk 2 Tembus 50%
- **Data Live (Penutupan Hari):**
  - Total Iklan: `3.762` imp, `63` klik, Spend `Rp 47.724` (Avg CPC turun menjadi `Rp 758`), Broad `6` ord / `Rp 131.500` (ROAS Iklan `2.76x`).
    - Produk 1 (`440527070`, Target ROAS `4.2`): `1.987` imp, `26` klik (CTR `1,31%`), Spend `Rp 22.226` (CPC `Rp 855`), Broad `2` ord / `Rp 45.000` (ROAS `2.02x`).
    - Produk 2 (`494089935`, Target ROAS `4.8`): `1.774` imp, `37` klik (CTR `2,09%`), Spend `Rp 25.498` (CPC `Rp 689`), Broad `4` ord / `Rp 86.500` (ROAS `3.39x`).
    - Produk 3 (`494053441`, `PAUSED`): `1` imp, `0` klik, Spend `Rp 0`.
  - Pesanan Riil: `4` Valid (`4 pcs`: 2 pcs P1, 2 pcs P2), `0` Unpaid, **`2` Batal (`2 pcs`, keduanya COD di Produk 2)**.
  - Omzet Valid `Rp 90.000`, Fee `-Rp 20.828`, HPP `-Rp 30.400`, Laba Kotor `+Rp 38.772`, Ad Spend `Rp 47.724` → **Laba Bersih Riil `-Rp 8.952`** (`ROAS Riil 1.89x`).
- **Temuan Algoritma:**
  - Menaikkan Target ROAS + jeda Produk 3 berhasil memutus kebocoran CPM Produk 3 (`Rp 0`) dan menurunkan Avg CPC dari `Rp 1.071` menjadi `Rp 758`.
  - Terkonfirmasi jebakan *vanity metric*: Iklan mencatat ROAS `3.39x` pada Produk 2 sehingga memberi 37 klik, namun 2 dari 4 order COD-nya dibatalkan (`cancel rate` Produk 2 hari itu `50%`).

### `2026-12-13` (s/d `23:28 WIB`) — Hari 2 Masa Pantau: Produk 1 Pulih (`3.06x`), Saldo Aman `Rp 133.173`
- **Data Live:**
  - **Saldo Iklan:** `Rp 133.173`
  - **Setting Aktif:** P1 `440527070` (`ONGOING`, ROAS `4.2`), P2 `494089935` (`ONGOING`, ROAS `4.8`), P3 `494053441` (`PAUSED`, ROAS `4.0`).
  - **Iklan Hari Ini:** `1.330` imp, `34` klik, Spend `Rp 26.543` (Avg CPC `Rp 781`), Broad `3` ord / `Rp 68.500` (ROAS Iklan `2.58x`).
    - Produk 1: `737` imp, `22` klik (CTR `2,99%`), Spend `Rp 22.421` (CPC `Rp 1.019`), Broad `3` ord / `Rp 68.500` (ROAS `3.06x`).
    - Produk 2: `593` imp, `12` klik (CTR `2,02%`), Spend `Rp 4.122` (CPC `Rp 344`), Broad `0` ord / `Rp 0`.
    - Produk 3: `0` imp, `0` klik, `Rp 0`.
  - **Pesanan Riil Hari Ini:** `2` Valid (`2 pcs`, semua Produk 1), `1` Unpaid (`261213RC2CUYG1` SeaBank `Rp 23.500`, Produk 1), `0` Batal.
  - Omzet Valid `Rp 45.000`, Fee `-Rp 10.414`, HPP `-Rp 15.200`, Laba Kotor `+Rp 19.386`, Ad Spend `Rp 26.543` → **Laba Bersih Riil sementara `-Rp 7.157`** (jika `1` order UNPAID terbayar → estimasi `+Rp 3.360`).
  - **Kumulatif 3 Hari (`11–13 Des`):** `11` Valid (`15 pcs`), Omzet `Rp 303.500`, Laba Kotor `+Rp 133.584`, Ad Spend `Rp 134.254` → **Net `-Rp 670` (impas sambil naikkan sold count: P1 `72`, P2 `23`, P3 `55`)**.
- **Keputusan Hari Ini:** **`TAHAN`** semua setting (tidak ada perubahan API).
  - *Alasan:* (1) Produk 1 sehat dengan CTR `2,99%`, ROAS `3.06x`, dan `0` cancel; (2) Produk 2 spend-nya otomatis mengerem ke `Rp 4.122` oleh algoritma dan tidak memicu batas rugi darurat (`> Rp 25.000`); (3) Produk 3 nol kebocoran; (4) total 3 hari praktis impas (`-Rp 670`).
  - *Watchlist Besok (`2026-12-14`):* Pantau apakah Produk 2 tetap seret / memicu cancel COD lagi; jika boncos atau cancel COD terulang >30%, ajukan **`USULAN UBAH`** dengan konfirmasi user (opsi: naikkan Target ROAS P2 `4.8 → 5.3` atau pause P2).

### `2026-12-14` (`07:48 WIB`) — Audit ROAS Klaim Iklan vs Penjualan Closing Riil per Produk (`11–14 Des`)
- **Upgrade Laporan (`server/daily_report.ts`):** Ditambahkan Bagian `[4B]` yang membandingkan langsung **Klaim Iklan** (`broad_order`, `broad_gmv`, `broad_roi`) vs **Closing Riil** (`order valid non-batal`, `cancel rate`, `close rate`, **`ROAS Riil`**, dan **Laba Bersih Riil**) per produk.
- **Data Live 4 Hari (`11–14 Des 2026` s/d `07:48 WIB`, Saldo Iklan `Rp 129.987`):**
  - **Produk 1 (`#50601691171`, Cmp `440527070`, `ONGOING`, ROAS `4.2`):**
    - Iklan: `88` klik, Spend `Rp 99.619`, Klaim `10` ord / `Rp 278.000` (ROAS Iklan `2.79x`).
    - Closing Riil: **`9` ord / `13 pcs`** (`0` batal [`0%`], `1` unpaid `13 Des`), Close Rate **`10.2%`**, Omzet Closing `Rp 258.500`.
    - **ROAS Riil: `2.59x`** | **Laba Bersih Riil: `+Rp 14.579` (UNTUNG)**.
  - **Produk 2 (`#53251197708`, Cmp `494089935`, `ONGOING`, ROAS `4.8`):**
    - Iklan: `67` klik, Spend `Rp 36.459`, Klaim `4` ord / `Rp 86.500` (ROAS Iklan `2.37x`).
    - Closing Riil: hanya **`2` ord / `2 pcs`** (**`2` batal [`50%`]**, `0` unpaid), Close Rate hanya **`3.0%`**, Omzet Closing hanya `Rp 45.000`.
    - **ROAS Riil: `1.23x` (di bawah BEP ~`2.23x`)** | **Laba Bersih Riil: `-Rp 17.073` (BONCOS — memakan seluruh laba Produk 1)**.
    - Pagi `14 Des` sudah terpakai `Rp 1.522` (`4` klik, `0` order).
  - **Produk 3 (`#57702192586`, Cmp `494053441`, `PAUSED`) & 19 Campaign `CLOSED/ENDED`:** Spend `Rp 0` setelah pause (`Rp 1.343` hanya sisa 11 Des sebelum di-pause).
- **Temuan Algoritma & Historis 30 Hari (`orders` DB):**
  - ROAS dashboard iklan Produk 2 terlihat `2.37x` (hampir impas), padahal **ROAS Riil-nya cuma `1.23x`** karena **`50%` pesanan COD batal (`2/4`)** dalam 4 hari terakhir.
  - Data historis 30 hari mengonfirmasi pola struktural:
    - **Produk 1:** `5` batal dari `50` order (`10%`, `3` di antaranya COD) — stabil & profitabel.
    - **Produk 2:** `8` batal dari `24` order (**`33,3%`**, dan **`6 dari 8` yang batal memakai COD!**). Hook awal judul **`(Bisa COD)`** diduga kuat memancing pembeli COD impulsif yang mudah membatalkan pesanan.
    - **Produk 3:** hanya `1` batal dari `18` order (**`5,6%`** — terendah di toko!).
- **Keputusan & Eksekusi Disetujui User (`2026-12-14`, Terverifikasi Live via API):**
  - **Audit Visual & Teknis API:** Ditemukan typo cover P1 (`TAHAN TAHAN`, `1 MUR & 2 BAUT`), watermark toko lain (`K modified motoshop` / `Universal All Matic` + foto bengkel berantakan) di P2, serta logo **`HONDA GENUINE PARTS`** (risiko HAKI) di cover P3. Selain itu OpenAPI `/api/v2/ads/edit_manual_product_ads` menolak budget harian `25000` (API hanya menerima `0` atau `>= 100000`, sehingga cap Rp `25.000` bila dibutuhkan harus diset dari Seller Center UI).
  - **Perubahan Tereksekusi (Bagian A & B):**
    1. **Iklan (Semua `ONGOING` — Anti-Pause):**
       - Produk 1 (`440527070`): tetap `ongoing`, Target ROAS **`4.2`**.
       - Produk 2 (`494089935`): tetap `ongoing`, Target ROAS dinaikkan **`4.8 → 5.5`**.
       - Produk 3 (`494053441`): di-**`resume`** menjadi `ongoing` dengan Target ROAS **`4.8`** (setelah cover HAKI diganti bersih).
    2. **Judul & Deskripsi (`/api/v2/product/update_item`):**
       - Judul Produk 2 (`53251197708`) diperbarui menjadi `"Cover Tutup Knalpot Airblade Vario 125 150 Old New LED 2012-2025 Pelindung Knalpot Tebal PNP"` (hapus `(Bisa COD)` dan klaim mutlak `Plus Baut`).
       - Deskripsi **P1, P2, dan P3** diseragamkan: membedakan secara tegas varian `Tanpa Baut` vs `+ Baut (2 Baut + 2 Mur)`.
    3. **Gambar Produk (`/api/v2/media_space/upload_image` + `update_item`, masing-masing 5 slide bersih):**
       - Cover P1 baru (`sg-11134201-82591-mwp1nohnzo5r96`): fix typo `TAHAN`, `2 MUR & 2 BAUT`, label `VARIO OLD & NEW`, dan ganti slide 5 ber-watermark HP dengan foto terpasang bersih.
       - Cover P2 baru (`sg-11134201-825a9-mwp1noq2qghsd0`): label `VARIO MODEL OLD & NEW`, `OPSI + BAUT: 2 MUR & 2 BAUT`, hapus 4 slide lama ber-watermark/bengkel/tag Honda palsu, ganti foto terpasang Vario New & Old yang rapi.
       - Cover P3 baru (`sg-11134201-825bb-mwp1ueo87dhd32` — revisi v2): menampilkan 2 produk utuh penuh tanpa terpotong/tumpang tindih (Model Old motif karbon + Model New hitam doff ABS), hapus 100% logo `HONDA GENUINE PARTS` & nomor part resmi, dan membersihkan galeri menjadi 5 slide bebas stiker/watermark.
  - **Masa Pantau Baru:** **48 jam (`14–16 Des 2026`)** — cek setiap hari lewat `bun server/daily_report.ts` tanpa ubah setting selama masa pantau kecuali darurat boncos.
