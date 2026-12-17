# RuangKota — Peta Fasilitas Publik

Website statis responsif untuk mencari fasilitas publik di sekitar posisi pengguna. Setelah pengguna menekan tombol lokasi dan mengizinkan akses, situs mencari fasilitas dalam radius 3 km melalui Overpass API/OpenStreetMap.

## Menjalankan lokal

Buka `index.html` di browser. Koneksi internet diperlukan untuk memuat peta dan font.

## Deploy ke Netlify

1. Masuk ke [Netlify](https://app.netlify.com/) dan pilih **Add new site → Import an existing project**.
2. Hubungkan GitHub, lalu pilih repository privat `lanaghh345-cell/peta-fasilitas-publik`.
3. Biarkan build command kosong dan gunakan publish directory `.`.
4. Deploy. Netlify akan memberikan URL publik untuk situs.

`netlify.toml` sudah menetapkan publish directory. Repository tetap privat; kode yang dikirim ke browser sebagai bagian situs statis tetap dapat dilihat pengunjung.

## Pencarian fasilitas dan privasi

Koordinat perangkat dikirim ke layanan Overpass API untuk mencari data OpenStreetMap dalam radius 3 km. Situs ini tidak memiliki backend dan tidak menyimpan koordinat. Jika fasilitas tidak ditemukan, peta hanya menampilkan lokasi pengguna. Koneksi internet dan izin lokasi browser diperlukan.

Data fasilitas berasal dari OpenStreetMap dan dapat tidak lengkap atau berubah. Ubin peta disediakan oleh OpenStreetMap.
