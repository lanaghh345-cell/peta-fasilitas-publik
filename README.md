# RuangKota — Peta Fasilitas Publik

Website statis responsif untuk mencari fasilitas publik di sekitar posisi pengguna. Setelah pengguna menekan tombol lokasi dan mengizinkan akses, situs mencari fasilitas dalam radius 3 km melalui Overpass API/OpenStreetMap. Jika tidak ada hasil, pencarian diperluas sampai radius 25 km, dengan fasilitas yang berlabel kota pengguna diprioritaskan.

## Menjalankan lokal

Buka `index.html` di browser. Koneksi internet diperlukan untuk memuat peta dan font.

## Deploy ke Netlify

1. Masuk ke [Netlify](https://app.netlify.com/) dan pilih **Add new site → Import an existing project**.
2. Hubungkan GitHub, lalu pilih repository privat `lanaghh345-cell/peta-fasilitas-publik`.
3. Biarkan build command kosong dan gunakan publish directory `.`.
4. Deploy. Netlify akan memberikan URL publik untuk situs.

`netlify.toml` sudah menetapkan publish directory. Repository tetap privat; kode yang dikirim ke browser sebagai bagian situs statis tetap dapat dilihat pengunjung.

## Pencarian fasilitas dan privasi

Koordinat perangkat dikirim ke Nominatim untuk mengenali nama kota dan ke Overpass API untuk mencari fasilitas OpenStreetMap. Pencarian awal mencakup radius 3 km, lalu diperluas sampai 25 km jika hasil awal kosong. Situs ini tidak memiliki backend dan tidak menyimpan koordinat. Jika pencarian diperluas juga kosong, peta hanya menampilkan lokasi pengguna. Koneksi internet dan izin lokasi browser diperlukan.

Data fasilitas berasal dari OpenStreetMap dan dapat tidak lengkap atau berubah. Ubin peta disediakan oleh OpenStreetMap.
