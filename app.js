const SEARCH_RADIUS_METERS = 3000;
const categoryNames = {
  park: "Taman & ruang terbuka",
  toilet: "Toilet umum",
  water: "Air minum",
  health: "Kesehatan",
  bike: "Parkir sepeda"
};
const categoryIcons = {
  park: "🌳",
  toilet: "🚻",
  water: "💧",
  health: "✚",
  bike: "🚲"
};
const map = L.map("map", { zoomControl: false, scrollWheelZoom: true });
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);
L.control.zoom({ position: "bottomright" }).addTo(map);
map.fitBounds([[-10.9, 95], [5.9, 141.2]], { padding: [45, 45], maxZoom: 5 });

const markerLayer = L.featureGroup().addTo(map);
const markers = new Map();
let userMarker;
let places = [];
let userPosition;
let activeCategory = "all";
let query = "";
let sortAscending = true;
let searchRequest = 0;
let isSearching = false;
let searchError = false;
let toastTimeout;

function getCategory(tags) {
  if (tags.amenity === "toilets") return "toilet";
  if (tags.amenity === "drinking_water") return "water";
  if (tags.amenity === "bicycle_parking") return "bike";
  if (["hospital", "clinic", "doctors", "pharmacy"].includes(tags.amenity)) return "health";
  if (["park", "playground", "garden"].includes(tags.leisure)) return "park";
  return null;
}

function getCoordinates(element) {
  if (Number.isFinite(element.lat) && Number.isFinite(element.lon)) {
    return [element.lat, element.lon];
  }
  if (Number.isFinite(element.center?.lat) && Number.isFinite(element.center?.lon)) {
    return [element.center.lat, element.center.lon];
  }
  return null;
}

function distanceInMeters(from, to) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const [lat1, lon1] = from.map(radians);
  const [lat2, lon2] = to.map(radians);
  const latitudeDelta = lat2 - lat1;
  const longitudeDelta = lon2 - lon1;
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(longitudeDelta / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function formatDistance(meters) {
  return meters < 1000
    ? `${Math.round(meters)} m`
    : `${(meters / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`;
}

function getPlaceName(tags, category) {
  return tags.name || tags["name:id"] || categoryNames[category];
}

function makeOverpassQuery(latitude, longitude) {
  const selectors = [
    '["leisure"~"^(park|playground|garden)$"]',
    '["amenity"~"^(toilets|drinking_water|bicycle_parking)$"]',
    '["amenity"~"^(hospital|clinic|doctors|pharmacy)$"]'
  ];
  const search = selectors
    .map((selector) => `node(around:${SEARCH_RADIUS_METERS},${latitude},${longitude})${selector};way(around:${SEARCH_RADIUS_METERS},${latitude},${longitude})${selector};relation(around:${SEARCH_RADIUS_METERS},${latitude},${longitude})${selector};`)
    .join("");
  return `[out:json][timeout:25];(${search});out center tags;`;
}

async function findNearbyFacilities(position) {
  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: `data=${encodeURIComponent(makeOverpassQuery(position[0], position[1]))}`,
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) {
    throw new Error(`Layanan data peta merespons ${response.status}.`);
  }
  const data = await response.json();
  if (!Array.isArray(data.elements)) {
    throw new Error("Format data fasilitas dari layanan peta tidak dikenali.");
  }
  const unique = new Map();
  data.elements.forEach((element) => {
    const category = getCategory(element.tags || {});
    const coordinates = getCoordinates(element);
    if (!category || !coordinates) return;
    const id = `${element.type}/${element.id}`;
    if (!unique.has(id)) {
      unique.set(id, {
        id,
        name: getPlaceName(element.tags || {}, category),
        category,
        type: categoryNames[category],
        area: element.tags?.["addr:suburb"] || element.tags?.["addr:city"] || element.tags?.["addr:district"] || "Sekitar lokasi",
        position: coordinates,
        distance: distanceInMeters(position, coordinates)
      });
    }
  });
  return [...unique.values()].sort((first, second) => first.distance - second.distance);
}

function createFacilityMarker(place) {
  const icon = L.divIcon({
    className: "",
    html: `<div class="facility-marker ${place.category}"><span>${categoryIcons[place.category]}</span></div>`,
    iconSize: [35, 35],
    iconAnchor: [17, 30],
    popupAnchor: [0, -29]
  });
  const marker = L.marker(place.position, { icon, title: place.name });
  const popup = document.createElement("div");
  const title = document.createElement("div");
  title.className = "popup-title";
  title.textContent = place.name;
  const detail = document.createElement("div");
  detail.className = "popup-detail";
  detail.textContent = `${categoryNames[place.category]} · ${formatDistance(place.distance)}`;
  popup.append(title, detail);
  marker.bindPopup(popup);
  marker.on("click", () => selectCard(place.id));
  markers.set(place.id, marker);
}

function visiblePlaces() {
  const normalizedQuery = query.trim().toLocaleLowerCase("id");
  return places.filter((place) => {
    const matchesCategory = activeCategory === "all" || place.category === activeCategory;
    const searchable = `${place.name} ${place.type} ${place.area}`.toLocaleLowerCase("id");
    return matchesCategory && searchable.includes(normalizedQuery);
  }).sort((first, second) => {
    const distanceOrder = first.distance - second.distance;
    return sortAscending ? distanceOrder : -distanceOrder;
  });
}

function render() {
  const filtered = visiblePlaces();
  const list = document.getElementById("places-list");
  list.replaceChildren();
  markerLayer.clearLayers();

  filtered.forEach((place) => {
    const marker = markers.get(place.id);
    if (marker) marker.addTo(markerLayer);

    const card = document.createElement("button");
    card.type = "button";
    card.className = "place-card";
    card.dataset.placeId = place.id;
    card.setAttribute("aria-label", `${place.name}, ${formatDistance(place.distance)}`);

    const icon = document.createElement("span");
    icon.className = `place-icon ${place.category}`;
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = categoryIcons[place.category];
    const info = document.createElement("span");
    info.className = "place-info";
    const title = document.createElement("span");
    title.className = "place-title";
    title.textContent = place.name;
    const meta = document.createElement("span");
    meta.className = "place-meta";
    const area = document.createElement("span");
    area.textContent = place.area;
    const separator = document.createElement("span");
    separator.className = "separator";
    separator.textContent = "·";
    const distance = document.createElement("span");
    distance.className = "place-distance";
    distance.textContent = formatDistance(place.distance);
    meta.append(area, separator, distance);
    info.append(title, meta);
    const arrow = document.createElement("span");
    arrow.className = "place-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "›";
    card.append(icon, info, arrow);

    card.addEventListener("click", () => {
      selectCard(place.id);
      map.flyTo(place.position, Math.max(map.getZoom(), 16), { duration: 0.6 });
      marker?.openPopup();
    });
    list.append(card);
  });

  const emptyState = document.getElementById("empty-state");
  emptyState.hidden = filtered.length !== 0;
  if (isSearching) {
    emptyState.querySelector("strong").textContent = "Sedang mencari fasilitas...";
    emptyState.querySelector("p").textContent = "Memeriksa data OpenStreetMap di radius 3 km.";
  } else if (searchError) {
    emptyState.querySelector("strong").textContent = "Pencarian fasilitas gagal";
    emptyState.querySelector("p").textContent = "Lokasi kamu tetap ditampilkan. Coba pencarian lagi.";
  } else if (places.length === 0 && userPosition) {
    emptyState.querySelector("strong").textContent = "Belum ada fasilitas ditemukan";
    emptyState.querySelector("p").textContent = "Hanya lokasi kamu yang ditampilkan. Coba lagi nanti.";
  } else if (places.length > 0) {
    emptyState.querySelector("strong").textContent = "Tidak ada fasilitas yang cocok";
    emptyState.querySelector("p").textContent = "Coba kata kunci atau kategori lain.";
  }

  document.getElementById("map-status-text").textContent = isSearching
    ? "Mencari fasilitas…"
    : userPosition
      ? `${filtered.length} fasilitas ditemukan`
    : "Lokasi belum dipilih";
  document.querySelectorAll("[data-category-count]").forEach((count) => {
    const category = count.dataset.categoryCount;
    const total = category === "all" ? places.length : places.filter((place) => place.category === category).length;
    count.textContent = String(total).padStart(2, "0");
  });
}

function selectCard(id) {
  document.querySelectorAll(".place-card").forEach((card) => {
    card.classList.toggle("selected", card.dataset.placeId === id);
  });
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 3500);
}

function showLocation(position) {
  if (userMarker) map.removeLayer(userMarker);
  userMarker = L.circleMarker(position, {
    radius: 8,
    color: "#fff",
    weight: 3,
    fillColor: "#4b9464",
    fillOpacity: 1
  }).addTo(map).bindPopup("Lokasi kamu");
  userMarker.openPopup();
}

function updateLocation(position) {
  const request = ++searchRequest;
  userPosition = position;
  places = [];
  isSearching = true;
  searchError = false;
  markers.clear();
  markerLayer.clearLayers();
  showLocation(position);
  map.flyTo(position, 14, { duration: 0.8 });
  render();

  findNearbyFacilities(position).then((results) => {
    if (request !== searchRequest) return;
    places = results;
    isSearching = false;
    places.forEach(createFacilityMarker);
    render();
    if (places.length === 0) {
      showToast("Tidak ada fasilitas terdata dalam radius 3 km.");
    } else {
      showToast(`${places.length} fasilitas ditemukan dalam radius 3 km.`);
    }
  }).catch((error) => {
    if (request !== searchRequest) return;
    isSearching = false;
    searchError = true;
    render();
    showToast(`Pencarian fasilitas gagal: ${error.message}`);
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
  document.getElementById("sort-button").setAttribute("aria-label", `Urutkan berdasarkan ${sortAscending ? "jarak terdekat" : "jarak terjauh"}`);
  render();
  showToast(sortAscending ? "Fasilitas terdekat ditampilkan lebih dulu" : "Fasilitas terjauh ditampilkan lebih dulu");
});

document.getElementById("locate-button").addEventListener("click", () => {
  if (!("geolocation" in navigator)) {
    showToast("Browser ini tidak mendukung fitur lokasi.");
    return;
  }
  showToast("Meminta akses lokasi…");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => updateLocation([coords.latitude, coords.longitude]),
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

render();
