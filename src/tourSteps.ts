import { TourStep } from './components/OnboardingTour';

// First-login product tour. Targets are `data-tour` ids; each step lists the desktop sidebar
// target first and the mobile bottom-bar fallback second (the sidebar only exists at lg+).
export const buildTourSteps = (opts: { ownerName?: string; compact: boolean; hasRooms: boolean }): TourStep[] => {
  const name = opts.ownerName?.trim().split(/\s+/)[0];
  const inMoreMenu = opts.compact ? ' Di HP, buka lewat tombol ⋯ di menu bawah.' : '';

  return [
    {
      id: 'welcome',
      title: name ? `Selamat datang, ${name}!` : 'Selamat datang di BISNIESGO Living!',
      body: 'Tur singkat ini (±1 menit) menunjukkan tempat semua fitur penting: kamar, booking, penghuni, tagihan, dan website properti Anda.',
    },
    {
      id: 'property',
      title: 'Pilih properti',
      body: 'Punya lebih dari satu kost atau villa? Ganti properti aktif di sini, atau pilih "Semua Properti" untuk melihat gabungan datanya.',
      targets: ['property-switcher'],
    },
    {
      id: 'rooms',
      title: 'Unit Kamar',
      body: 'Mulai dari sini: tambahkan kamar lengkap dengan foto, tarif bulanan/harian, dan fasilitas. Status kosong, terisi, atau perbaikan juga diatur di menu ini.',
      targets: ['nav-rooms'],
    },
    {
      id: 'bookings',
      title: 'Booking',
      body: 'Permintaan sewa dari website publik masuk ke sini. Konfirmasi, lalu ubah menjadi penghuni dalam satu klik.',
      targets: ['nav-bookings'],
    },
    {
      id: 'tenants',
      title: 'Penghuni & Tagihan',
      body: 'Catat penghuni, buat tagihan bulanan, terima pembayaran, dan kirim pengingat WhatsApp otomatis dari menu Penghuni dan Tagihan.',
      targets: ['nav-tenants'],
    },
    {
      id: 'website',
      title: 'Website Properti',
      body: `Atur website publik Anda: pilih template, unggah gambar utama dan galeri, serta tambahkan seksi kustom.${inMoreMenu}`,
      targets: ['nav-website', 'nav-more'],
    },
    {
      id: 'preview',
      title: 'Lihat website publik',
      body: 'Buka website properti Anda seperti yang dilihat calon penghuni. Kamar berstatus kosong otomatis tampil dan bisa langsung dipesan.',
      targets: ['view-website'],
    },
    {
      id: 'settings',
      title: 'Pengaturan',
      body: `Lengkapi rekening bank, template pesan pengingat, dan data properti di menu Pengaturan.${inMoreMenu}`,
      targets: ['nav-settings', 'nav-more'],
    },
    {
      id: 'help',
      title: opts.hasRooms ? 'Siap digunakan!' : 'Siap memulai!',
      body: opts.hasRooms
        ? 'Tur ini bisa diulang kapan saja lewat tombol tanda tanya di bagian atas.'
        : 'Langkah pertama: tambahkan kamar pertama Anda. Tur ini bisa diulang kapan saja lewat tombol tanda tanya di bagian atas.',
      targets: ['tour-help'],
    },
  ];
};
