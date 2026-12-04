// NISN untuk unduhan Admin Kesiswaan (4 Des 2026).
// NISN adalah kunci masuk siswa di aplikasi ujian, jadi tidak pernah dimuat
// bersama halaman: database hanya memberikannya untuk PIN guru yang berhak.
// Disimpan di memori halaman ini saja; hilang begitu halaman ditutup.
import { nisnPeserta } from './db.js?v=20261204d';
import { adalahPengelola } from './ui.js?v=20261204d';

let daftar = null;

/* Mengembalikan { siswa_id: nisn }, null (unduh tanpa NISN), atau false
   (dibatalkan). Pembina selalu tanpa NISN dan tidak ditanya. */
export async function mintaNisn() {
  if (!adalahPengelola()) return null;
  if (daftar) return daftar;
  const d = document.createElement('dialog');
  d.className = 'dialog-wa';
  d.innerHTML = `
    <form>
      <div class="dialog-kepala"><h2>Unduh dengan NISN?</h2>
        <button class="dialog-tutup" type="button" data-hasil="batal" aria-label="Tutup">&times;</button></div>
      <p class="dialog-info">Masukkan PIN guru milik Kepala Sekolah, Wakasek Kesiswaan, atau Staf Kesiswaan
        (PIN yang sama dengan Asesmen Merdeka). Cukup sekali selama halaman ini terbuka.</p>
      <label for="pinNisn" style="margin-top:12px">PIN guru</label>
      <input id="pinNisn" type="password" inputmode="numeric" autocomplete="off" maxlength="8">
      <p class="dialog-info peringatan" id="pesanNisn" role="alert"></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button class="tbl tbl-utama" type="submit">Unduh dengan NISN</button>
        <button class="tbl" type="button" data-hasil="tanpa">Tanpa NISN</button>
        <button class="tbl" type="button" data-hasil="batal">Batal</button>
      </div>
    </form>`;
  document.body.appendChild(d);
  return new Promise(selesai => {
    let hasil = false;
    d.addEventListener('close', () => { d.remove(); selesai(hasil); });
    d.querySelectorAll('[data-hasil]').forEach(b => b.addEventListener('click', () => {
      hasil = b.dataset.hasil === 'tanpa' ? null : false;
      d.close();
    }));
    d.querySelector('form').addEventListener('submit', async ev => {
      ev.preventDefault();
      const pesan = d.querySelector('#pesanNisn'), kirim = d.querySelector('[type=submit]');
      pesan.textContent = '';
      kirim.disabled = true;
      try {
        const isi = await nisnPeserta(d.querySelector('#pinNisn').value.trim());
        if (!d.open) return;
        if (!isi) { pesan.textContent = 'PIN salah atau tidak berhak melihat NISN.'; return; }
        hasil = daftar = isi;
        d.close();
      } catch (e) { pesan.textContent = e.message || String(e); }
      finally { kirim.disabled = false; }
    });
    d.showModal();
  });
}
