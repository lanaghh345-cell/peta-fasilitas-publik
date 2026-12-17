const places = [
  { id: 1, name: "Taman Menteng", category: "park", type: "Taman kota", city: "Jakarta", area: "Jakarta Pusat", icon: "🌳", position: [-6.1968, 106.8326] },
  { id: 2, name: "Toilet Taman Suropati", category: "toilet", type: "Toilet umum", city: "Jakarta", area: "Jakarta Pusat", icon: "🚻", position: [-6.1994, 106.8372] },
  { id: 3, name: "Refill Station — Sabang", category: "water", type: "Air minum isi ulang", city: "Jakarta", area: "Jakarta Pusat", icon: "💧", position: [-6.1872, 106.8243] },
  { id: 4, name: "Puskesmas Gondangdia", category: "health", type: "Puskesmas", city: "Jakarta", area: "Jakarta Pusat", icon: "✚", position: [-6.1909, 106.8323] },
  { id: 5, name: "Parkir Sepeda — Bundaran HI", category: "bike", type: "Parkir sepeda", city: "Jakarta", area: "Jakarta Pusat", icon: "🚲", position: [-6.1944, 106.8231] },
  { id: 6, name: "Taman Situ Lembang", category: "park", type: "Taman kota", city: "Jakarta", area: "Jakarta Pusat", icon: "🌿", position: [-6.1984, 106.8419] },
  { id: 7, name: "Toilet Umum — Stasiun Cikini", category: "toilet", type: "Toilet umum", city: "Jakarta", area: "Jakarta Pusat", icon: "🚻", position: [-6.1962, 106.8414] },
  { id: 8, name: "Refill Station — Taman Menteng", category: "water", type: "Air minum isi ulang", city: "Jakarta", area: "Jakarta Pusat", icon: "💧", position: [-6.1956, 106.8311] },
  { id: 9, name: "Taman Lansia", category: "park", type: "Taman kota", city: "Bandung", area: "Bandung Wetan", icon: "🌳", position: [-6.9042, 107.6186] },
  { id: 10, name: "Puskesmas Tamansari", category: "health", type: "Puskesmas", city: "Bandung", area: "Bandung Wetan", icon: "✚", position: [-6.9016, 107.6052] },
  { id: 11, name: "Toilet Umum — Alun-alun Bandung", category: "toilet", type: "Toilet umum", city: "Bandung", area: "Regol", icon: "🚻", position: [-6.9218, 107.6071] },
  { id: 12, name: "Taman Kota Yogyakarta", category: "park", type: "Ruang terbuka hijau", city: "Yogyakarta", area: "Kota Yogyakarta", icon: "🌿", position: [-7.7972, 110.3695] },
  { id: 13, name: "Toilet Umum — Alun-alun Kidul", category: "toilet", type: "Toilet umum", city: "Yogyakarta", area: "Kraton", icon: "🚻", position: [-7.8123, 110.3637] },
  { id: 14, name: "Taman Bungkul", category: "park", type: "Taman kota", city: "Surabaya", area: "Wonokromo", icon: "🌳", position: [-7.2917, 112.7397] },
  { id: 15, name: "Puskesmas Ketabang", category: "health", type: "Puskesmas", city: "Surabaya", area: "Genteng", icon: "✚", position: [-7.2563, 112.7478] },
  { id: 16, name: "Taman Kota Lumintang", category: "park", type: "Taman kota", city: "Denpasar", area: "Denpasar Utara", icon: "🌿", position: [-8.6339, 115.2164] },
  { id: 17, name: "Parkir Sepeda — Lapangan Puputan", category: "bike", type: "Parkir sepeda", city: "Denpasar", area: "Denpasar Timur", icon: "🚲", position: [-8.6568, 115.2176] },
  { id: 18, name: "Taman Ahmad Yani", category: "park", type: "Taman kota", city: "Medan", area: "Medan Barat", icon: "🌳", position: [3.5883, 98.6741] },
  { id: 19, name: "Taman Pakui Sayang", category: "park", type: "Taman kota", city: "Makassar", area: "Panakkukang", icon: "🌿", position: [-5.1596, 119.4394] },
  { id: 20, name: "Taman Bekapai", category: "park", type: "Taman kota", city: "Balikpapan", area: "Balikpapan Kota", icon: "🌳", position: [-1.2738, 116.8312] },
  { id: 21, name: "Taman Imbi", category: "park", type: "Ruang terbuka hijau", city: "Jayapura", area: "Jayapura Utara", icon: "🌿", position: [-2.5337, 140.7181] }
];

const categoryNames = {
  park: "Taman & ruang terbuka",
  toilet: "Toilet umum",
  water: "Air minum",
  health: "Kesehatan",
  bike: "Parkir sepeda"
};
const map = L.map("map", { zoomControl: false, scrollWheelZoom: true });
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);
L.control.zoom({ position: "bottomright" }).addTo(map);

const markerLayer = L.featureGroup().addTo(map);
const markers = new Map();
let activeCategory = "all";
let query = "";
let sortAscending = true;
let toastTimeout;

map.fitBounds([[-10.9, 95], [5.9, 141.2]], { padding: [45, 45], maxZoom: 5 });

function markerIcon(place) {
  return L.divIcon({
    className: "",
    html: `<div class="facility-marker ${place.category}"><span>${place.icon}</span></div>`,
    iconSize: [35, 35],
    iconAnchor: [17, 30],
    popupAnchor: [0, -29]
  });
}

function createMarkers() {
  places.forEach((place) => {
    const marker = L.marker(place.position, { icon: markerIcon(place), title: place.name });
    marker.bindPopup(`<div class="popup-title">${place.name}</div><div class="popup-detail">${categoryNames[place.category] || place.type} · ${place.area}</div>`);
    marker.on("click", () => selectCard(place.id));
    markers.set(place.id, marker);
  });
}

function visiblePlaces() {
  const normalizedQuery = query.trim().toLocaleLowerCase("id");
  return places.filter((place) => {
    const matchesCategory = activeCategory === "all" || place.category === activeCategory;
    const searchable = `${place.name} ${place.type} ${place.city} ${place.area} ${categoryNames[place.category] || ""}`.toLocaleLowerCase("id");
    return matchesCategory && searchable.includes(normalizedQuery);
  });
}

function render() {
  const filtered = visiblePlaces().sort((first, second) => {
    const nameOrder = first.name.localeCompare(second.name, "id");
    return sortAscending ? nameOrder : -nameOrder;
  });
  const list = document.getElementById("places-list");
  list.replaceChildren();
  markerLayer.clearLayers();
  filtered.forEach((place) => {
    const marker = markers.get(place.id);
    marker.addTo(markerLayer);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "place-card";
    card.dataset.placeId = String(place.id);
    card.setAttribute("aria-label", `${place.name}, ${place.city}`);
    card.innerHTML = `
      <span class="place-icon ${place.category}" aria-hidden="true">${place.icon}</span>
      <span class="place-info">
        <span class="place-title">${place.name}</span>
        <span class="place-meta"><span>${place.city}</span><span class="separator">·</span><span class="place-distance">${place.type}</span></span>
      </span>
      <span class="place-arrow" aria-hidden="true">›</span>`;
    card.addEventListener("click", () => {
      selectCard(place.id);
      map.flyTo(place.position, Math.max(map.getZoom(), 16), { duration: 0.6 });
      marker.openPopup();
    });
    list.append(card);
  });
  document.getElementById("empty-state").hidden = filtered.length !== 0;
  const status = `${filtered.length} fasilitas ditemukan`;
  document.getElementById("map-status-text").textContent = status;
  document.querySelectorAll("[data-category-count]").forEach((count) => {
    const category = count.dataset.categoryCount;
    const total = category === "all" ? places.length : places.filter((place) => place.category === category).length;
    count.textContent = String(total).padStart(2, "0");
  });
}

function selectCard(id) {
  document.querySelectorAll(".place-card").forEach((card) => {
    card.classList.toggle("selected", Number(card.dataset.placeId) === id);
  });
}

document.querySelectorAll(".category-chip").forEach((button) => {
  button.addEventListener("click", () => {
    activeCategory = button.dataset.category;
    document.querySelectorAll(".category-chip").forEach((chip) => {
      const selected = chip === button;
      chip.classList.toggle("active", selected);
      chip.setAttribute("aria-pressed", String(selected));
    });
    render();
  });
});

document.getElementById("search-input").addEventListener("input", (event) => {
  query = event.target.value;
  render();
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.getElementById("search-input").focus();
  }
  if (event.key === "Escape") document.getElementById("search-input").blur();
});

document.getElementById("sort-button").addEventListener("click", () => {
  sortAscending = !sortAscending;
  document.getElementById("sort-button").setAttribute("aria-label", `Urutkan ${sortAscending ? "A–Z" : "Z–A"}`);
  render();
  showToast(sortAscending ? "Nama diurutkan A–Z" : "Nama diurutkan Z–A");
});

document.getElementById("locate-button").addEventListener("click", () => {
  if (!("geolocation" in navigator)) {
    showToast("Browser ini tidak mendukung fitur lokasi");
    return;
  }
  showToast("Meminta akses lokasi…");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const position = [coords.latitude, coords.longitude];
      L.circleMarker(position, {
        radius: 8,
        color: "#fff",
        weight: 3,
        fillColor: "#4b9464",
        fillOpacity: 1
      }).addTo(map).bindPopup("Lokasi kamu").openPopup();
      map.flyTo(position, 15, { duration: 0.8 });
      showToast("Lokasimu ditemukan");
    },
    (error) => {
      const messages = {
        1: "Izin lokasi ditolak. Aktifkan akses lokasi di browser.",
        2: "Lokasi tidak dapat ditemukan. Coba lagi sebentar lagi.",
        3: "Permintaan lokasi terlalu lama. Coba lagi."
      };
      showToast(messages[error.code] || "Lokasi gagal dimuat. Coba lagi.");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
});

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 2800);
}

createMarkers();
render();
