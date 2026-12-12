export interface ChecklistItemDef {
  code: string;
  sectionCode: SectionCode;
  shortLabel: string;
  text: string;
}

export type SectionCode = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export interface SectionDef {
  code: SectionCode;
  title: string;
  shortTitle: string;
  count: number;
  hex: string;
  lightBg: string;
  badgeClass: string;
  headerGradient: string;
  borderAccent: string;
  items: ChecklistItemDef[];
}

export const AUDIT_SECTIONS: SectionDef[] = [
  {
    code: 'A',
    title: 'A. Pelayanan',
    shortTitle: 'A. Pelayanan',
    count: 7,
    hex: '#2563EB',
    lightBg: '#EFF6FF',
    badgeClass: 'bg-blue-100 text-blue-700 border-blue-200',
    headerGradient: 'from-blue-600 to-indigo-600',
    borderAccent: 'border-l-blue-500',
    items: [
      { code: 'A1', sectionCode: 'A', shortLabel: 'Menyapa pelanggan', text: 'SPG/SPB menyapa pelanggan saat datang' },
      { code: 'A2', sectionCode: 'A', shortLabel: 'Tawarkan promo', text: 'SPG/SPB menawarkan produk atau promo yang sedang berjalan' },
      { code: 'A3', sectionCode: 'A', shortLabel: 'Tahu harga & isi', text: 'SPG/SPB mengetahui harga dan isi produk' },
      { code: 'A4', sectionCode: 'A', shortLabel: 'Kasir sesuai SOP', text: 'Transaksi di kasir sesuai SOP (input benar, struk diberikan)' },
      { code: 'A5', sectionCode: 'A', shortLabel: 'Kemasan rapi', text: 'Produk dikemas rapi dan sesuai standar' },
      { code: 'A6', sectionCode: 'A', shortLabel: 'Ucap terima kasih', text: 'SPG/SPB mengucapkan terima kasih saat pelanggan pergi' },
      { code: 'A7', sectionCode: 'A', shortLabel: 'Antrean tertangani', text: 'Antrean tertangani dengan baik saat ramai' },
    ],
  },
  {
    code: 'B',
    title: 'B. Kebersihan',
    shortTitle: 'B. Kebersihan',
    count: 8,
    hex: '#0D9488',
    lightBg: '#F0FDFA',
    badgeClass: 'bg-teal-100 text-teal-700 border-teal-200',
    headerGradient: 'from-teal-600 to-emerald-600',
    borderAccent: 'border-l-teal-500',
    items: [
      { code: 'B1', sectionCode: 'B', shortLabel: 'Lantai bersih', text: 'Lantai toko bersih, tidak ada sampah atau remah' },
      { code: 'B2', sectionCode: 'B', shortLabel: 'Etalase & kaca', text: 'Etalase dan kaca bersih, tidak berdebu atau bernoda' },
      { code: 'B3', sectionCode: 'B', shortLabel: 'Meja kasir rapi', text: 'Meja kasir rapi dan bersih' },
      { code: 'B4', sectionCode: 'B', shortLabel: 'Rak & nampan roti', text: 'Rak dan nampan roti bersih' },
      { code: 'B5', sectionCode: 'B', shortLabel: 'Tempat sampah', text: 'Tempat sampah tertutup dan tidak penuh' },
      { code: 'B6', sectionCode: 'B', shortLabel: 'Gudang rapi', text: 'Area belakang dan gudang kecil rapi, barang tidak di lantai' },
      { code: 'B7', sectionCode: 'B', shortLabel: 'Bebas hama', text: 'Tidak ada hama (semut, kecoa, tikus)' },
      { code: 'B8', sectionCode: 'B', shortLabel: 'Jadwal kebersihan', text: 'Jadwal kebersihan harian terisi' },
    ],
  },
  {
    code: 'C',
    title: 'C. Penampilan toko dan display',
    shortTitle: 'C. Display & Toko',
    count: 7,
    hex: '#7C3AED',
    lightBg: '#F5F3FF',
    badgeClass: 'bg-violet-100 text-violet-700 border-violet-200',
    headerGradient: 'from-violet-600 to-purple-600',
    borderAccent: 'border-l-violet-500',
    items: [
      { code: 'C1', sectionCode: 'C', shortLabel: 'Display roti SOP', text: 'Display roti penuh dan tertata sesuai SOP' },
      { code: 'C2', sectionCode: 'C', shortLabel: 'Label harga', text: 'Label harga lengkap dan sesuai harga sistem' },
      { code: 'C3', sectionCode: 'C', shortLabel: 'Materi promo aktif', text: 'Materi promo (poster, banner) terpasang dan sesuai periode promo' },
      { code: 'C4', sectionCode: 'C', shortLabel: 'No promo expired', text: 'Tidak ada materi promo yang sudah kedaluwarsa' },
      { code: 'C5', sectionCode: 'C', shortLabel: 'Lampu menyala', text: 'Lampu toko dan lampu etalase menyala semua' },
      { code: 'C6', sectionCode: 'C', shortLabel: 'Signage menyala', text: 'Papan nama dan signage bersih serta menyala' },
      { code: 'C7', sectionCode: 'C', shortLabel: 'Jam operasional', text: 'Toko buka dan tutup sesuai jam operasional' },
    ],
  },
  {
    code: 'D',
    title: 'D. SPG/SPB',
    shortTitle: 'D. SPG/SPB',
    count: 7,
    hex: '#D97706',
    lightBg: '#FFFBEB',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    headerGradient: 'from-amber-500 to-orange-500',
    borderAccent: 'border-l-amber-500',
    items: [
      { code: 'D1', sectionCode: 'D', shortLabel: 'Seragam lengkap', text: 'Seragam lengkap, bersih dan rapi' },
      { code: 'D2', sectionCode: 'D', shortLabel: 'Pakai name tag', text: 'Memakai name tag' },
      { code: 'D3', sectionCode: 'D', shortLabel: 'Rambut & kuku', text: 'Rambut rapi dan tertutup sesuai standar, kuku pendek dan bersih' },
      { code: 'D4', sectionCode: 'D', shortLabel: 'Sarung tangan/jepit', text: 'Memakai sarung tangan atau penjepit saat mengambil produk' },
      { code: 'D5', sectionCode: 'D', shortLabel: 'Sesuai shift', text: 'Datang sesuai jadwal shift (cek absensi)' },
      { code: 'D6', sectionCode: 'D', shortLabel: 'Tidak main HP', text: 'Tidak bermain HP saat melayani' },
      { code: 'D7', sectionCode: 'D', shortLabel: 'Paham SOP buka/tutup', text: 'Memahami SOP buka dan tutup toko' },
    ],
  },
  {
    code: 'E',
    title: 'E. Produk dan stok',
    shortTitle: 'E. Produk & Stok',
    count: 7,
    hex: '#0284C7',
    lightBg: '#F0F9FF',
    badgeClass: 'bg-sky-100 text-sky-700 border-sky-200',
    headerGradient: 'from-sky-600 to-cyan-600',
    borderAccent: 'border-l-sky-500',
    items: [
      { code: 'E1', sectionCode: 'E', shortLabel: 'No produk expired', text: 'Tidak ada roti, basahan atau keringan yang lewat tanggal kedaluwarsa' },
      { code: 'E2', sectionCode: 'E', shortLabel: 'Urutan FIFO', text: 'Produk dijual dengan urutan FIFO (yang lama dijual lebih dulu)' },
      { code: 'E3', sectionCode: 'E', shortLabel: 'Retur dipisahkan', text: 'Retur hari sebelumnya sudah dipisahkan dan dicatat' },
      { code: 'E4', sectionCode: 'E', shortLabel: 'Form mutasi', text: 'Mutasi masuk dan keluar tercatat di form mutasi' },
      { code: 'E5', sectionCode: 'E', shortLabel: 'Stok fisik = Moka', text: 'Stok fisik beberapa produk sama dengan catatan atau moka (cek acak 5 produk)' },
      { code: 'E6', sectionCode: 'E', shortLabel: 'Bahan minuman rapi', text: 'Bahan baku minuman dan kopi tersimpan rapi dan belum kedaluwarsa' },
      { code: 'E7', sectionCode: 'E', shortLabel: 'No sold out dini', text: 'Tidak ada produk sold out sebelum jam ramai selesai' },
    ],
  },
  {
    code: 'F',
    title: 'F. Peralatan dan mesin kopi',
    shortTitle: 'F. Peralatan & Kopi',
    count: 6,
    hex: '#E11D48',
    lightBg: '#FFF1F2',
    badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
    headerGradient: 'from-rose-600 to-pink-600',
    borderAccent: 'border-l-rose-500',
    items: [
      { code: 'F1', sectionCode: 'F', shortLabel: 'Suhu etalase OK', text: 'Etalase pendingin atau penghangat berfungsi dan suhunya sesuai' },
      { code: 'F2', sectionCode: 'F', shortLabel: 'Kasir/printer/EDC', text: 'Mesin kasir, printer struk dan EDC berfungsi' },
      { code: 'F3', sectionCode: 'F', shortLabel: 'Mesin kopi OK', text: 'Mesin kopi berfungsi dan dibersihkan sesuai jadwal' },
      { code: 'F4', sectionCode: 'F', shortLabel: 'Sparepart kopi', text: 'Stok bahan dan sparepart mesin kopi cukup (pemesanan bila perlu)' },
      { code: 'F5', sectionCode: 'F', shortLabel: 'AC/lampu/listrik', text: 'AC, lampu dan stop kontak aman' },
      { code: 'F6', sectionCode: 'F', shortLabel: 'APAR aktif', text: 'APAR (alat pemadam) tersedia dan belum kedaluwarsa' },
    ],
  },
  {
    code: 'G',
    title: 'G. Area kerja minuman',
    shortTitle: 'G. Area Minuman',
    count: 12,
    hex: '#4F46E5',
    lightBg: '#EEF2FF',
    badgeClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    headerGradient: 'from-indigo-600 to-blue-700',
    borderAccent: 'border-l-indigo-500',
    items: [
      { code: 'G1', sectionCode: 'G', shortLabel: 'Area minuman rapi', text: 'Area kerja minuman bersih dan tertata dengan baik' },
      { code: 'G2', sectionCode: 'G', shortLabel: 'Alat lengkap', text: 'Alat-alat minuman lengkap' },
      { code: 'G3', sectionCode: 'G', shortLabel: 'Alat tak berkerak', text: 'Alat-alat kerja minuman bersih, tidak berkerak' },
      { code: 'G4', sectionCode: 'G', shortLabel: 'Alat berfungsi', text: 'Alat-alat minuman berfungsi dengan baik' },
      { code: 'G5', sectionCode: 'G', shortLabel: 'Saringan teh/kopi', text: 'Saringan teh atau kopi dalam kondisi baik (Tidak = sudah waktunya ganti)' },
      { code: 'G6', sectionCode: 'G', shortLabel: 'Label tgl buka', text: 'Bahan minuman (susu, sirup, bubuk teh/kopi) disimpan sesuai suhu dan diberi label tanggal buka' },
      { code: 'G7', sectionCode: 'G', shortLabel: 'Wadah es batu', text: 'Es batu disimpan di wadah bersih dan tertutup, sendok es tidak ditinggal di dalam es' },
      { code: 'G8', sectionCode: 'G', shortLabel: 'Takaran & resep', text: 'Takaran dan resep minuman sesuai standar (cek 1 minuman)' },
      { code: 'G9', sectionCode: 'G', shortLabel: 'Cup & sedotan', text: 'Gelas, cup, tutup dan sedotan tersedia cukup dan tersimpan bersih' },
      { code: 'G10', sectionCode: 'G', shortLabel: 'Suhu chiller OK', text: 'Kulkas atau chiller minuman suhunya sesuai' },
      { code: 'G11', sectionCode: 'G', shortLabel: 'Lap khusus terpisah', text: 'Lap khusus area minuman, terpisah dari lap meja atau lantai' },
      { code: 'G12', sectionCode: 'G', shortLabel: 'Lap layak pakai', text: 'Lap dalam kondisi layak pakai (tidak bau, tidak sobek, tidak berjamur)' },
    ],
  },
];

export const ALL_CHECKLIST_ITEMS: ChecklistItemDef[] = AUDIT_SECTIONS.flatMap((s) => s.items);

export const EXPRESS_NA_CODES = ['F3', 'F4', 'G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'G11', 'G12'];
