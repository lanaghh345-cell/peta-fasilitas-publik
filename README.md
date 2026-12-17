# RuangKota — Peta Fasilitas Publik

Website statis responsif untuk menjelajahi contoh fasilitas publik di beberapa kota Indonesia. Peta menggunakan Leaflet dan ubin OpenStreetMap.

## Menjalankan lokal

Buka `index.html` di browser. Koneksi internet diperlukan untuk memuat peta dan font.

## Deploy ke Netlify

1. Masuk ke [Netlify](https://app.netlify.com/) dan pilih **Add new site → Import an existing project**.
2. Hubungkan GitHub, lalu pilih repository privat `lanaghh345-cell/peta-fasilitas-publik`.
3. Biarkan build command kosong dan gunakan publish directory `.`.
4. Deploy. Netlify akan memberikan URL publik untuk situs.

`netlify.toml` sudah menetapkan publish directory. Repository tetap privat; kode yang dikirim ke browser sebagai bagian situs statis tetap dapat dilihat pengunjung.

## Catatan data

Pin fasilitas dan nama lokasi pada prototipe ini adalah data contoh, bukan direktori resmi atau data terverifikasi. Ubin peta disediakan oleh OpenStreetMap.
