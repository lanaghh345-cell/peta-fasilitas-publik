# RuangKota — Peta Fasilitas Publik

Website statis responsif untuk mencari fasilitas publik di sekitar posisi pengguna. Kategori mencakup taman, toilet, air minum, kesehatan, parkir sepeda, transportasi umum, pendidikan, dan layanan publik. Setelah pengguna menekan tombol lokasi dan mengizinkan akses, situs mencari fasilitas dalam radius 3 km melalui Overpass API/OpenStreetMap. Jika kosong, situs mencoba batas administrasi kota pengguna, lalu memperluas pencarian bertahap dari 25 km hingga 800 km, berhenti saat menemukan fasilitas.

## Menjalankan lokal

Buka `index.html` di browser. Koneksi internet diperlukan untuk memuat peta dan font.

## Deploy ke Netlify

1. Masuk ke [Netlify](https://app.netlify.com/) dan pilih **Add new site → Import an existing project**.
2. Hubungkan GitHub, lalu pilih repository privat `lanaghh345-cell/peta-fasilitas-publik`.
3. Biarkan build command kosong dan gunakan publish directory `.`.
4. Deploy. Netlify akan memberikan URL publik untuk situs.

`netlify.toml` sudah menetapkan publish directory. Repository tetap privat; kode yang dikirim ke browser sebagai bagian situs statis tetap dapat dilihat pengunjung.

## Pencarian fasilitas dan privasi

Koordinat perangkat dikirim ke Nominatim untuk mengenali nama/batas administrasi kota dan ke Overpass API untuk mencari fasilitas OpenStreetMap. Pencarian dilakukan bertahap: radius sekitar 3 km, seluruh batas kota jika tersedia, lalu radius 25, 50, 100, 200, 400, dan maksimal 800 km hingga fasilitas ditemukan. Hasil berlabel kota pengguna diprioritaskan. Situs ini tidak memiliki backend dan tidak menyimpan koordinat. Jika tidak ada data sampai radius maksimum atau layanan data gagal, peta tetap menampilkan lokasi pengguna. Koneksi internet dan izin lokasi browser diperlukan.

Data fasilitas berasal dari OpenStreetMap dan dapat tidak lengkap atau berubah. Ubin peta disediakan oleh OpenStreetMap.
