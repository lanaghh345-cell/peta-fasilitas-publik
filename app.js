const SEARCH_RADIUS_METERS = 3000;
const EXPANDED_SEARCH_RADII_METERS = [25000, 50000, 100000, 200000, 400000, 800000];
const categoryNames = {
  park: "Taman & ruang terbuka",
  toilet: "Toilet umum",
  water: "Air minum",
  health: "Kesehatan",
  bike: "Parkir sepeda",
  transport: "Transportasi umum",
  education: "Pendidikan",
  civic: "Layanan publik",
  worship: "Tempat ibadah"
};
const categoryIcons = {
  park: "🌳",
  toilet: "🚻",
  water: "💧",
  health: "✚",
  bike: "🚲",
  transport: "🚌",
  education: "🏫",
  civic: "🏛️",
  worship: "🛐"
};
const facilitySelectors = [
  '["leisure"~"^(park|playground|garden)$"]',
  '["amenity"~"^(toilets|drinking_water|bicycle_parking)$"]',
  '["amenity"~"^(hospital|clinic|doctors|pharmacy)$"]',
  '["highway"="bus_stop"]',
  '["public_transport"~"^(platform|station|stop_position)$"]',
  '["amenity"~"^(bus_station|ferry_terminal|taxi)$"]',
  '["railway"~"^(station|halt)$"]',
  '["amenity"~"^(school|college|university|kindergarten|library|community_centre|post_office|police|fire_station|townhall|social_facility|marketplace|parking|public_bath)$"]',
  '["amenity"="place_of_worship"]',
  '["building"~"^(mosque|church|temple|synagogue)$"]'
];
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
let userCity = "";
let isCityFallback = false;
let isCityBoundarySearch = false;
let currentSearchRadius = SEARCH_RADIUS_METERS;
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
  if (["school", "college", "university", "kindergarten"].includes(tags.amenity)) return "education";
  if (tags.highway === "bus_stop"
    || ["platform", "station", "stop_position"].includes(tags.public_transport)
    || ["bus_station", "ferry_terminal", "taxi"].includes(tags.amenity)
    || ["station", "halt"].includes(tags.railway)) return "transport";
  if (tags.amenity === "place_of_worship"
    || ["mosque", "church", "temple", "synagogue"].includes(tags.building)) return "worship";
  if (["library", "community_centre", "post_office", "police", "fire_station", "townhall", "social_facility", "marketplace", "parking", "public_bath"].includes(tags.amenity)) return "civic";
  return null;
}

function getFacilityType(tags, category) {
  if (category !== "worship") return categoryNames[category];
  const religion = (tags.religion || "").toLocaleLowerCase("id");
  if (religion === "muslim") return "Masjid / musala";
  if (religion === "christian") return "Gereja";
  if (religion === "hindu") return "Pura";
  if (religion === "buddhist") return "Vihara";
  if (religion === "jewish") return "Sinagoge";
  if (religion === "bahai") return "Rumah ibadah Baháʼí";
  return categoryNames[category];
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

function makeOverpassQuery(latitude, longitude, radius) {
  const search = facilitySelectors
    .map((selector) => `node(around:${radius},${latitude},${longitude})${selector};way(around:${radius},${latitude},${longitude})${selector};relation(around:${radius},${latitude},${longitude})${selector};`)
    .join("");
  return `[out:json][timeout:25];(${search});out center tags;`;
}

function makeOverpassAreaQuery(areaId) {
  const search = facilitySelectors.map((selector) => `nwr(area.searchArea)${selector};`).join("");
  return `[out:json][timeout:25];area(${areaId})->.searchArea;(${search});out center tags;`;
}

async function findFacilities(query, origin) {
  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: `data=${encodeURIComponent(query)}`,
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
        type: getFacilityType(element.tags || {}, category),
        area: element.tags?.["addr:suburb"] || element.tags?.["addr:city"] || element.tags?.["addr:municipality"] || element.tags?.["addr:district"] || "Sekitar lokasi",
        city: element.tags?.["addr:city"] || element.tags?.["addr:town"] || element.tags?.["addr:municipality"] || element.tags?.["addr:county"] || element.tags?.["is_in:city"] || "",
        position: coordinates,
        distance: distanceInMeters(origin, coordinates)
      });
    }
  });
  return [...unique.values()].sort((first, second) => first.distance - second.distance);
}

async function findNearbyFacilities(position, radius) {
  return findFacilities(makeOverpassQuery(position[0], position[1], radius), position);
}

async function findCityFacilities(areaId, position) {
  const results = await findFacilities(makeOverpassAreaQuery(areaId), position);
  return results.map((place) => ({
    ...place,
    city: userCity || place.city,
    distance: distanceInMeters(position, place.position)
  })).sort((first, second) => first.distance - second.distance);
}

async function findFacilitiesUntilFound(position, onRadius, isCurrent) {
  for (const radius of EXPANDED_SEARCH_RADII_METERS) {
    if (!isCurrent()) return null;
    onRadius(radius);
    const results = await findNearbyFacilities(position, radius);
    if (results.length > 0) return { radius, results };
  }
  return { radius: EXPANDED_SEARCH_RADII_METERS.at(-1), results: [] };
}

async function findUserCity(position) {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.search = new URLSearchParams({
    format: "jsonv2",
    lat: String(position[0]),
    lon: String(position[1]),
    zoom: "10",
    addressdetails: "1"
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    throw new Error(`Layanan pencari kota merespons ${response.status}.`);
  }
  const result = await response.json();
  const address = result.address || {};
  const city = address.city || address.town || address.municipality || address.village || address.county || "";
  const isAdministrativeBoundary = result.category === "boundary" && result.type === "administrative";
  const areaId = isAdministrativeBoundary && result.osm_type === "relation" && Number.isSafeInteger(result.osm_id)
    ? 3600000000 + result.osm_id
    : isAdministrativeBoundary && result.osm_type === "way" && Number.isSafeInteger(result.osm_id)
      ? 2400000000 + result.osm_id
      : null;
  return { city, areaId };
}

function isInUserCity(place) {
  if (!userCity || !place.city) return false;
  return place.city.toLocaleLowerCase("id") === userCity.toLocaleLowerCase("id");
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
  detail.textContent = `${place.type} · ${formatDistance(place.distance)}`;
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
    if (isCityFallback && isInUserCity(first) !== isInUserCity(second)) {
      return isInUserCity(first) ? -1 : 1;
    }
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
    area.textContent = place.type;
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
    emptyState.querySelector("p").textContent = isCityBoundarySearch
      ? `Memeriksa seluruh wilayah ${userCity || "kota pengguna"} di OpenStreetMap.`
      : isCityFallback
      ? `Mencari dari ${userCity || "kotamu"} lalu memperluas area hingga ${formatDistance(currentSearchRadius)}...`
      : "Memeriksa fasilitas terdekat di OpenStreetMap.";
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
    ? isCityBoundarySearch
      ? `Mencari di ${userCity || "wilayah kota"}…`
      : isCityFallback ? `Memperluas pencarian · ${formatDistance(currentSearchRadius)}` : "Mencari fasilitas…"
    : userPosition
      ? isCityFallback ? `${filtered.length} fasilitas di area kota` : `${filtered.length} fasilitas ditemukan`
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
  userCity = "";
  isCityFallback = false;
  isCityBoundarySearch = false;
  currentSearchRadius = SEARCH_RADIUS_METERS;
  places = [];
  isSearching = true;
  searchError = false;
  markers.clear();
  markerLayer.clearLayers();
  showLocation(position);
  map.flyTo(position, 14, { duration: 0.8 });
  render();

  findNearbyFacilities(position, SEARCH_RADIUS_METERS).then(async (results) => {
    if (request !== searchRequest) return;
    if (results.length > 0) {
      places = results;
      isSearching = false;
      places.forEach(createFacilityMarker);
      render();
      showToast(`${places.length} fasilitas ditemukan di sekitar lokasimu.`);
      return;
    }

    isCityFallback = true;
    currentSearchRadius = EXPANDED_SEARCH_RADII_METERS[0];
    render();
    try {
      const location = await findUserCity(position);
      userCity = location.city;
      if (location.areaId) {
        isCityBoundarySearch = true;
        render();
        places = await findCityFacilities(location.areaId, position);
        if (request !== searchRequest) return;
        isCityBoundarySearch = false;
        if (places.length > 0) {
          isSearching = false;
          places.forEach(createFacilityMarker);
          render();
          showToast(`${places.length} fasilitas ditemukan di wilayah ${userCity || "kota ini"}.`);
          return;
        }
      }
    } catch (error) {
      isCityBoundarySearch = false;
      console.warn("Nama kota tidak dapat ditentukan; tetap mencari di area yang lebih luas.", error);
    }
    if (request !== searchRequest) return;
    render();

    const expandedSearch = await findFacilitiesUntilFound(position, (radius) => {
      currentSearchRadius = radius;
      render();
    }, () => request === searchRequest);
    if (!expandedSearch || request !== searchRequest) return;
    currentSearchRadius = expandedSearch.radius;
    places = expandedSearch.results;
    isSearching = false;
    places.forEach(createFacilityMarker);
    render();
    if (places.length === 0) {
      showToast(`Fasilitas tidak ditemukan hingga radius ${formatDistance(currentSearchRadius)}. Hanya lokasimu yang ditampilkan.`);
    } else {
      showToast(`${places.length} fasilitas ditemukan dalam radius ${formatDistance(currentSearchRadius)}${userCity ? ` dari ${userCity}` : ""}.`);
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
