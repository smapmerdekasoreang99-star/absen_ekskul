// Pembuat dokumen: XLSX (ExcelJS) dan PNG (canvas).
//
// Prinsip tampilan: hemat tinta printer. Latar putih, garis tipis abu-abu,
// tanpa blok warna lebar. Hanya baris judul tabel yang diberi abu sangat
// muda, dan aksen emas dipakai tipis sebagai garis, bukan bidang.
import { SEKOLAH } from './sekolah.js?v=20260923b';

// Identitas yang dipakai pada kop dan blok tanda tangan. Nilai bawaan
// berasal dari sekolah.js dan ditimpa oleh pengaturan dari database
// lewat pakaiIdentitas().
const ID = { ...SEKOLAH };
export function pakaiIdentitas(obj) {
  Object.entries(obj || {}).forEach(([k, v]) => {
    if (v !== null && v !== undefined && String(v).trim() !== '') ID[k] = v;
  });
}

const EMAS = 'FFB2861F';
const TINTA = 'FF241F17';
const GARIS = 'FFBFB8A8';
const ABU_MUDA = 'FFF5F2EA';

const BULAN = ['Januari','Februari','Maret','April','Mei','Juni',
               'Juli','Agustus','September','Oktober','November','Desember'];
export function tanggalCetak() {
  const t = new Date();
  return `${t.getDate()} ${BULAN[t.getMonth()]} ${t.getFullYear()}`;
}

let _ExcelJS = null;
async function excel() {
  if (_ExcelJS) return _ExcelJS;
  if (!window.ExcelJS) {
    await new Promise((selesai, gagal) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
      s.onload = selesai;
      s.onerror = () => gagal(new Error('Gagal memuat pustaka Excel. Periksa sambungan internet.'));
      document.head.appendChild(s);
    });
  }
  _ExcelJS = window.ExcelJS;
  return _ExcelJS;
}
// Dipakai juga oleh pembaca berkas unggahan (unggah-peserta.js), supaya
// pustakanya dimuat sekali saja dari satu tempat.
export const pustakaExcel = excel;

async function logoBase64() {
  try {
    const res = await fetch(ID.logo);
    const blob = await res.blob();
    return await new Promise(r => {
      const fr = new FileReader();
      fr.onload = () => r(fr.result.split(',')[1]);
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function simpan(blob, namaBerkas) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = namaBerkas;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const tepi = { style: 'thin', color: { argb: GARIS } };
const tepiHalus = { style: 'thin', color: { argb: 'FFE3DDCF' } };
const tepiTegas = { style: 'thin', color: { argb: 'FF8C8474' } };
const KAKI_HALAMAN = { oddFooter: '&R&8Halaman &P dari &N' };

/* Baris berurutan dengan kunci sama (satu siswa, satu kegiatan) dijadikan
   satu kelompok: kolom yang disebut digabung sehingga isinya tercetak sekali,
   antarbaris dalam kelompok bergaris halus, antarkelompok bergaris tegas. */
export function kelompokBaris(kunci) {
  const hasil = [];
  kunci.forEach((k, i) => {
    const akhir = hasil[hasil.length - 1];
    if (akhir && akhir.k === k) akhir.sampai = i;
    else hasil.push({ k, dari: i, sampai: i });
  });
  return hasil;
}
function rapikanKelompok(ws, rAwal, kunci, kolomGabung, K) {
  kelompokBaris(kunci).forEach(({ dari, sampai }) => {
    for (let i = dari; i <= sampai; i++)
      for (let k = 1; k <= K; k++)
        ws.getCell(rAwal + i, k).border = { left: tepi, right: tepi,
          top: i === dari ? tepiTegas : tepiHalus, bottom: i === sampai ? tepiTegas : tepiHalus };
    if (sampai > dari) kolomGabung.forEach(k => ws.mergeCells(rAwal + dari, k, rAwal + sampai, k));
  });
}

const semuaTepi = { top: tepi, left: tepi, bottom: tepi, right: tepi };

/* Penjaga: bila assets/kop-dokumen.js tidak termuat, unduhan gagal dengan
   pesan yang bisa ditindaklanjuti, bukan "undefined". */
function kopBersama() {
  if (!window.KopDokumen) throw new Error(
    'Berkas assets/kop-dokumen.js belum termuat, sehingga kop dokumen tidak bisa dibuat. '
    + 'Muat ulang halaman; bila tetap gagal, laporkan ke operator.');
  return window.KopDokumen;
}

/* Identitas sekolah apa adanya dari v_penanda_tangan, termasuk tata letak
   kopnya. Bila belum termuat — mode contoh, atau Data Induk tidak terbaca —
   disusun seadanya dari nilai bawaan di sekolah.js supaya kop tetap jadi. */
function profilKop() {
  return ID.profil || { nama_sekolah: ID.nama, alamat: ID.alamat, kota: ID.kota };
}

/* Kop surat. Susunan dan letaknya tidak ditentukan di sini melainkan di
   assets/kop-dokumen.js — berkas yang sama persis di keempat aplikasi dan
   membaca tata letak yang diatur operator di Data Induk → Profil Dokumen.
   Mengembalikan nomor baris kosong pertama sesudah kop. */
async function kop(ws, wb, judul, subjudul, lebarKolom) {
  const logo = await logoBase64();
  return kopBersama().kopExcel(ws, {
    wb, logo: logo ? { base64: logo } : null,
    profil: profilKop(), judul, sub: subjudul,
    kolomAkhir: lebarKolom, warnaGaris: EMAS
  });
}

function barisJudulTabel(ws, baris, judulKolom) {
  judulKolom.forEach((t, i) => {
    const sel = ws.getCell(baris, i + 1);
    sel.value = t;
    sel.font = { name: 'Calibri', size: 10, bold: true, color: { argb: TINTA } };
    sel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ABU_MUDA } };
    sel.border = semuaTepi;
    sel.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  ws.getRow(baris).height = 28;
  // Kepala tabel: kata tidak terpotong di tengah (pasKepalaExcel, 4 Oktober 2026).
  // Lebar kolom sudah dipasang pemanggil sebelum kop, jadi aman dipanggil di sini.
  if (window.pasKepalaExcel) window.pasKepalaExcel(ws, baris, baris, { kolomAkhir: judulKolom.length });
}

function selIsi(ws, r, k, nilai, opsi = {}) {
  const sel = ws.getCell(r, k);
  sel.value = nilai;
  sel.font = { name: 'Calibri', size: 10, bold: !!opsi.tebal, color: { argb: TINTA } };
  sel.border = semuaTepi;
  sel.alignment = { vertical: 'middle', horizontal: opsi.rata || 'left', wrapText: !!opsi.bungkus,
                    ...(!opsi.rata || opsi.rata === 'left' ? { indent: 1 } : {}) };
  if (opsi.rupiah) sel.numFmt = '#,##0';
  return sel;
}

// =====================================================================
// B. NILAI EKSTRAKURIKULER PER KELAS
// baris: [{ siswa_id, nama, ekskul, predikat, keterangan, deskripsi }]
// =====================================================================
function ringkasanNilai(baris) {
  const n = p => baris.filter(b => (b.predikat || '') === p).length;
  return `${new Set(baris.map(b => b.siswa_id)).size} siswa · ${baris.length} nilai kegiatan · ` +
    ['A', 'B', 'C', 'D'].filter(n).map(p => `${p}: ${n(p)}`).concat(n('') ? ['belum dinilai: ' + n('')] : []).join(' · ');
}
export async function unduhNilaiKelasXLSX({ kelas, periode, baris, namaBerkas, judulKategori, nisn }) {
  const ExcelJS = await excel();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(kelas.replace(/[\\/*?:[\]]/g, '-'), {
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
                 margins: { left: 0.5, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } },
    headerFooter: KAKI_HALAMAN
  });
  // Kolom NISN (bila ada) tepat sebelum nama; kolom sesudahnya bergeser satu.
  const o = nisn ? 1 : 0, K = 6 + o;
  ws.columns = [{ width: 5 }, ...(nisn ? [{ width: 13 }] : []), { width: 32 }, { width: 20 },
                { width: 9 }, { width: 17 }, { width: 38 }];
  // Baris awal tabel mengikuti tinggi kop, yang berubah bila operator
  // memperbesar logo atau tulisannya.
  let r = await kop(ws, wb, `NILAI ${judulKategori || "EKSTRAKURIKULER"} — KELAS ${kelas}`,
                    periode, K);
  barisJudulTabel(ws, r, ['No.', ...(nisn ? ['NISN'] : []), 'Nama Siswa', 'Kegiatan',
                          'Nilai', 'Keterangan', 'Deskripsi']);
  ws.pageSetup.printTitlesRow = `${r}:${r}`;
  r++;
  const rAwal = r, kunci = baris.map(b => b.siswa_id);
  const nomor = [];
  kelompokBaris(kunci).forEach((x, n) => { for (let i = x.dari; i <= x.sampai; i++) nomor[i] = n + 1; });
  baris.forEach((b, i) => {
    selIsi(ws, r, 1, nomor[i], { rata: 'center' });
    if (nisn) selIsi(ws, r, 2, nisn[b.siswa_id] || '—', { rata: 'center' });
    selIsi(ws, r, 2 + o, b.nama);
    selIsi(ws, r, 3 + o, b.ekskul);
    selIsi(ws, r, 4 + o, b.predikat || '—', { rata: 'center', tebal: true });
    selIsi(ws, r, 5 + o, b.keterangan || (b.predikat ? '' : 'Belum dinilai'));
    selIsi(ws, r, 6 + o, b.deskripsi || '', { bungkus: true });
    // Tinggi dihitung sendiri: Excel tidak menghitungnya untuk baris bersel gabungan.
    ws.getRow(r).height = Math.max(20, 6 + 14 * Math.ceil(String(b.deskripsi || '').length / 36));
    r++;
  });
  rapikanKelompok(ws, rAwal, kunci, nisn ? [1, 2, 3] : [1, 2], K);
  r++;
  ws.mergeCells(r, 1, r, K);
  ws.getCell(r, 1).value = ringkasanNilai(baris);
  ws.getCell(r, 1).font = { name: 'Calibri', size: 9, italic: true, color: { argb: TINTA } };
  r += 2;
  const biasa = { name: 'Calibri', size: 10, color: { argb: TINTA } };
  const tebalGaris = { name: 'Calibri', size: 10, bold: true, color: { argb: TINTA } };

  // Yang menandatangani adalah pejabat yang berwenang atas isi dokumen —
  // untuk ekstrakurikuler itu Wakasek Kesiswaan — dan Kepala Sekolah
  // mengetahui. Nama pembina tidak lagi menjadi kolom tanda tangan karena
  // satu berkas kelas memuat banyak kegiatan dengan pembina berbeda-beda.
  // Proporsional terhadap lebar kop (kop-dokumen.js → ttdExcel, 28 September 2026).
  void biasa; void tebalGaris;
  kopBersama().ttdExcel(ws, r, { kolomAkhir: ws.columns.length, blok: [
    { atas: ['Mengetahui,', 'Kepala Sekolah,'], nama: ID.kepalaSekolah },
    { atas: [`${ID.kota}, ${tanggalCetak()}`, 'Wakasek Kesiswaan,'], nama: ID.kesiswaan }
  ] });

  const buf = await wb.xlsx.writeBuffer();
  simpan(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
         namaBerkas);
}

// =====================================================================
// C. TABEL BERKOP (28 September 2026)
// Satu penulis untuk unduhan tabel di Rekapitulasi, Nilai Siswa, dan Blanko
// Daftar Hadir, mengikuti standar Profil Dokumen di Data Induk:
// kop → keterangan → tabel → catatan kaki → tanda tangan.
//
//   judul, sub     tulisan di bawah identitas sekolah
//   keterangan     [[label, isi]] di atas tabel, mis. Kegiatan, Pembina
//   kolom          [{ t, w, rata: 'left'|'center'|'right', bungkus }]
//   baris          [[nilai…]]; sel boleh { v, rata, indent }
//   kelompok       { kunci: [per baris], kolom: [nomor kolom yang digabung] }
//   jumlah         baris penutup bertebal, boleh null
//   catatanBawah   [teks] tepat di bawah tabel
//   tinggiBaris    tinggi baris isi (poin), mis. untuk ruang paraf
//   ttd            blok untuk KopDokumen.ttdExcel — lihat ttdPembina()
//   melintang      true untuk kertas lanskap
// =====================================================================
const namaLembar = t => String(t || 'Lembar').replace(/[\\/*?:[\]]/g, '-').slice(0, 31);

async function tulisTabel(wb, o) {
  const kolom = o.kolom, K = kolom.length;
  const ws = wb.addWorksheet(namaLembar(o.lembar || o.judul), {
    pageSetup: { paperSize: 9, orientation: o.melintang ? 'landscape' : 'portrait',
                 fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
                 margins: { left: 0.5, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } },
    headerFooter: KAKI_HALAMAN
  });
  ws.columns = kolom.map(k => ({ width: k.w || 12 }));
  let r = await kop(ws, wb, o.judul, o.sub || '', K);

  const biasa = { name: 'Calibri', size: 10, color: { argb: TINTA } };
  const barisPenuh = (teks, font) => {
    if (K > 1) ws.mergeCells(r, 1, r, K);
    const c = ws.getCell(r, 1);
    c.value = teks;
    if (font) c.font = font;
    c.alignment = { vertical: 'middle', horizontal: 'left' };
    ws.getRow(r).height = 18;
    r++;
  };
  (o.keterangan || []).forEach(([label, isi]) => barisPenuh({ richText: [
    { text: label + ' : ', font: { ...biasa, bold: true } },
    { text: String(isi ?? ''), font: biasa }] }));
  if ((o.keterangan || []).length) r++;

  const rKepala = r;
  barisJudulTabel(ws, r, kolom.map(k => k.t));
  r++;
  const rAwal = r;
  o.baris.forEach(b => {
    kolom.forEach((k, j) => {
      const x = b[j];
      const obj = x !== null && typeof x === 'object' && 'v' in x;
      const sel = selIsi(ws, r, j + 1, obj ? x.v : (x ?? ''),
                         { rata: (obj && x.rata) || k.rata, bungkus: k.bungkus });
      if (obj && 'indent' in x) sel.alignment = { ...sel.alignment, indent: x.indent };
    });
    if (o.tinggiBaris) ws.getRow(r).height = o.tinggiBaris;
    r++;
  });
  if (o.kelompok) rapikanKelompok(ws, rAwal, o.kelompok.kunci, o.kelompok.kolom, K);
  if (o.jumlah) {
    kolom.forEach((k, j) => {
      const sel = selIsi(ws, r, j + 1, o.jumlah[j] ?? '', { rata: k.rata, tebal: true });
      sel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ABU_MUDA } };
    });
    r++;
  }
  if ((o.catatanBawah || []).length) {
    r++;
    o.catatanBawah.forEach(t => barisPenuh(t, biasa));
  }

  // Satu penanda tangan: catatan kaki ("Dicetak dari …") ditulis sebaris
  // dengan tempat, tanggal, rata kiri dari tepi tabel, supaya tidak memakan
  // baris sendiri (6 Oktober 2026). Dua blok atau lebih memenuhi lebar
  // halaman, jadi catatan kakinya tetap di baris sendiri seperti dulu.
  if ((o.ttd || []).length === 1) {
    const rTtd = r + 2;
    kopBersama().ttdExcel(ws, rTtd, { kolomAkhir: K, blok: o.ttd });
    const profil = profilKop(), kaki = kopBersama().tataLetak(profil.tata_letak).kaki;
    const t = ws.getCell(rTtd, K), sampai = (t.isMerged ? t.master.col : K) - 1;
    if (kaki.tampil && profil.catatan_kaki && sampai >= 1) {
      if (sampai > 1) ws.mergeCells(rTtd, 1, rTtd, sampai);
      const c = ws.getCell(rTtd, 1);
      c.value = profil.catatan_kaki;
      c.font = { name: 'Calibri', size: 8, italic: true, color: { argb: 'FF808080' } };
      c.alignment = { horizontal: 'left', vertical: 'middle' };
    }
  } else {
    r = kopBersama().kakiExcel(ws, r + 1, { profil: profilKop(), kolomAkhir: K });
    if ((o.ttd || []).length) kopBersama().ttdExcel(ws, r + 1, { kolomAkhir: K, blok: o.ttd });
  }
  ws.pageSetup.printTitlesRow = `${rKepala}:${rKepala}`;
  return ws;
}

export async function unduhTabelXLSX(o) {
  const ExcelJS = await excel();
  const wb = new ExcelJS.Workbook();
  await tulisTabel(wb, o);
  const buf = await wb.xlsx.writeBuffer();
  simpan(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
         o.namaBerkas);
}

/* Blok tanda tangan. Pembina menandatangani berkas kegiatannya sendiri;
   berkas yang memuat kegiatan beberapa pembina ditandatangani Wakasek
   Kesiswaan. `tanggal: false` untuk blanko yang tanggalnya ditulis tangan. */
export function ttdPembina(nama, jabatan = 'Pembina Ekskul,', { tanggal = true } = {}) {
  return { atas: [`${ID.kota}, ${tanggal ? tanggalCetak() : '......................'}`, jabatan], nama };
}
/* Kegiatan Tahfidz ditandatangani Koordinator Tahfidz, bukan pembimbing
   halaqahnya; namanya belum tercatat, jadi ditulis tangan (6 Oktober 2026). */
export const kegiatanTahfidz = nama => /tah?fi[dz]/i.test(String(nama || ''));
export function ttdKoordinatorTahfidz({ tanggal = true } = {}) {
  return ttdPembina('', 'Koordinator Tahfidz,', { tanggal });
}
/* Penanda tangan berkas satu kegiatan: Koordinator Tahfidz untuk Tahfidz;
   selainnya para pembimbingnya (paling banyak tiga) dengan nama terisi —
   yang paling kanan memuat tempat, tanggal. */
export function ttdKegiatan(kegiatan, pembina, { tanggal = true, jabatan = 'Pembina,' } = {}) {
  if (kegiatanTahfidz(kegiatan)) return [ttdKoordinatorTahfidz({ tanggal })];
  const nama = (pembina || []).filter(Boolean);
  return (nama.length ? nama : ['']).slice(0, 3).map((n, i, semua) =>
    i === semua.length - 1 ? ttdPembina(n, jabatan, { tanggal }) : { atas: ['', jabatan], nama: n });
}
export function ttdKesiswaan() {
  return { atas: [`${ID.kota}, ${tanggalCetak()}`, 'Wakasek Kesiswaan,'], nama: ID.kesiswaan };
}

// =====================================================================
// D. BLANKO DAFTAR HADIR PER PERTEMUAN (28 September 2026)
// Satu lembar untuk satu pertemuan: tanggal, tempat, dan materi dikosongkan
// untuk ditulis tangan; tiap peserta mendapat kotak tanda tangan berselang
// kiri-kanan (1 di kiri, 2 di kanan, …) supaya paraf tidak bertumpuk.
// Dipakai halaman Laporan Kegiatan dan Data Peserta — berkasnya sama persis.
//
//   pembina   daftar nama pembimbing (paling banyak tiga yang bertanda tangan)
//   peserta   [{ nama, kelas }]
// =====================================================================
export async function unduhBlankoHadirXLSX({ kegiatan, kategori, jadwal, tempat, pembina = [], peserta, namaBerkas }) {
  const titik = '..............................................';
  const cadangan = 3;   // baris kosong untuk peserta yang belum terdaftar
  const baris = [...peserta, ...Array.from({ length: cadangan }, () => ({ nama: '', kelas: '' }))]
    .map((s, i) => {
      const no = i + 1;
      return [no, s.nama, s.kelas || '',
              { v: `${no}.`, rata: 'left', indent: no % 2 ? 0 : 11 }, ''];
    });
  const nama = pembina.filter(Boolean);
  const ttd = ttdKegiatan(kegiatan, nama, { tanggal: false });
  await unduhTabelXLSX({
    judul: `DAFTAR HADIR ${(kategori || 'Ekstrakurikuler').toUpperCase()}`,
    sub: `${kegiatan}${ID.tahunAjaran ? ` · Tahun Pelajaran ${ID.tahunAjaran}` : ''}`,
    lembar: 'Daftar Hadir',
    keterangan: [
      ['Kegiatan', kegiatan],
      ['Pembina', nama.join(', ') || titik],
      ['Jadwal', jadwal || titik],
      ['Hari/Tanggal', titik],
      ['Tempat', tempat || titik],
      ['Materi', titik]
    ],
    kolom: [
      { t: 'No.', w: 5, rata: 'center' },
      { t: 'Nama Siswa', w: 32 },
      { t: 'Kelas', w: 9, rata: 'center' },
      { t: 'Tanda Tangan', w: 30 },
      { t: 'Keterangan', w: 14 }
    ],
    baris,
    tinggiBaris: 24,
    catatanBawah: [`Jumlah hadir : ............ dari ${peserta.length} peserta`],
    ttd,
    namaBerkas
  });
}

// ---- PNG: digambar langsung di canvas, tanpa pustaka luar ------------
/* Gambar nilai satu kelas di atas kanvas. Dipakai untuk unduhan PNG dan
   pratinjau "Kirim ke Wali Kelas". Tanpa blok tanda tangan: cukup catatan
   bahwa gambar dicetak oleh Admin Kesiswaan (29 September 2026). */
export async function gambarNilaiKelas({ kelas, periode, baris, judulKategori }) {
  const skala = 2;                    // supaya tajam di layar HP
  const lebar = 1000;
  const padding = 40;
  const judulKop = `NILAI ${judulKategori || "EKSTRAKURIKULER"} — KELAS ${kelas}`;
  // Tinggi kop mengikuti tata letak yang diatur operator, bukan angka tetap.
  const tinggiKop = kopBersama().tinggiKopKanvas(profilKop(), judulKop, periode);
  const tinggiJudul = 44;
  const tinggiBaris = 40;
  const tinggi = tinggiKop + tinggiJudul + baris.length * tinggiBaris + 64;

  const kanvas = document.createElement('canvas');
  kanvas.width = lebar * skala;
  kanvas.height = tinggi * skala;
  const g = kanvas.getContext('2d');
  g.scale(skala, skala);

  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, lebar, tinggi);

  const logo = await new Promise(r => {
    const im = new Image();
    im.onload = () => r(im);
    im.onerror = () => r(null);
    im.src = ID.logo;
  });

  // Kop digambar oleh modul yang sama dengan yang menulis berkas Excel,
  // jadi gambar PNG dan xlsx tidak bisa berbeda tata letaknya.
  kopBersama().kopKanvas(g, {
    logo, profil: profilKop(), judul: judulKop, sub: periode, padding, lebar
  });

  const kolom = [
    { t: 'No.', w: 44, rata: 'center' },
    { t: 'Nama Siswa', w: 250 },
    { t: 'Kegiatan', w: 190 },
    { t: 'Nilai', w: 80, rata: 'center' },
    { t: 'Keterangan', w: 156 },
    { t: 'Deskripsi', w: 200 }
  ];
  // tinggiKop sudah memuat jarak renggang di bawah garis kop.
  let y = tinggiKop;
  let x = padding;

  g.fillStyle = '#F5F2EA';
  g.fillRect(padding, y, lebar - padding * 2, tinggiJudul - 8);
  g.fillStyle = '#241F17';
  g.font = 'bold 13px Arial, sans-serif';
  kolom.forEach(k => {
    const tx = k.rata === 'center' ? x + k.w / 2 : x + 10;
    g.textAlign = k.rata === 'center' ? 'center' : 'left';
    g.fillText(k.t, tx, y + 24);
    x += k.w;
  });
  y += tinggiJudul - 8;

  g.strokeStyle = '#D8D0BF';
  g.lineWidth = 1;
  g.font = '13px Arial, sans-serif';
  let nomor = 0;
  baris.forEach((b, i) => {
    const awal = !i || baris[i - 1].siswa_id !== b.siswa_id;
    const akhir = !baris[i + 1] || baris[i + 1].siswa_id !== b.siswa_id;
    if (awal) nomor++;
    const isi = [awal ? String(nomor) : '', awal ? b.nama : '', b.ekskul, b.predikat || '—',
                 b.keterangan || '', b.deskripsi || ''];
    x = padding;
    g.fillStyle = '#241F17';
    kolom.forEach((k, j) => {
      g.textAlign = k.rata === 'center' ? 'center' : 'left';
      const tx = k.rata === 'center' ? x + k.w / 2 : x + 10;
      g.font = (j === 3 ? 'bold ' : '') + '13px Arial, sans-serif';
      g.fillText(potong(g, isi[j], k.w - 18), tx, y + 25);
      x += k.w;
    });
    // Garis penuh antarsiswa; antarkegiatan satu siswa garis muda mulai kolom Kegiatan.
    g.strokeStyle = akhir ? '#A89F8C' : '#E6E0D3';
    g.beginPath();
    g.moveTo(akhir ? padding : padding + kolom[0].w + kolom[1].w, y + tinggiBaris);
    g.lineTo(lebar - padding, y + tinggiBaris);
    g.stroke();
    y += tinggiBaris;
  });

  // Catatan pengesahan, rata kiri di bawah tabel.
  const yCatatan = y + 34;
  g.textAlign = 'left';
  g.fillStyle = '#241F17';
  g.font = 'bold 13px Arial, sans-serif';
  const label = 'Catatan : ';
  g.fillText(label, padding, yCatatan);
  const xIsi = padding + g.measureText(label).width + 4;
  g.font = 'italic 13px Arial, sans-serif';
  g.fillStyle = '#4A4335';
  g.fillText('Gambar ini dicetak oleh Admin Kesiswaan, sehingga sah untuk digunakan sebagai nilai rapor.',
             xIsi, yCatatan);

  return kanvas;
}

export function kanvasKeBlob(kanvas) {
  return new Promise(r => kanvas.toBlob(r, 'image/png'));
}

export async function simpanKanvasPNG(kanvas, namaBerkas) {
  simpan(await kanvasKeBlob(kanvas), namaBerkas);
}

export async function unduhNilaiKelasPNG({ namaBerkas, ...arg }) {
  await simpanKanvasPNG(await gambarNilaiKelas(arg), namaBerkas);
}

function potong(g, teks, maks) {
  let t = String(teks || '');
  if (g.measureText(t).width <= maks) return t;
  while (t.length > 3 && g.measureText(t + '…').width > maks) t = t.slice(0, -1);
  return t + '…';
}
