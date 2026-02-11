const categoryGrid = document.getElementById('category-grid');
const resultsEl = document.getElementById('results');
const statusEl = document.getElementById('status');
const resultCountEl = document.getElementById('result-count');
const findMeButton = document.getElementById('find-me');
const manualSearch = document.getElementById('manual-search');
const cityInput = document.getElementById('city-input');

const popup = document.getElementById('floating-popup');
const popupTitle = document.getElementById('popup-title');
const popupType = document.getElementById('popup-type');
const popupAddress = document.getElementById('popup-address');
const popupLink = document.getElementById('popup-link');
const popupClose = document.getElementById('close-popup');

let selectedType = 'hospital';
let currentMarkers = [];

const map = L.map('map', {
  zoomControl: false,
}).setView([39.8283, -98.5795], 4);

L.control.zoom({ position: 'bottomright' }).addTo(map);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors',
}).addTo(map);

function setStatus(message) {
  statusEl.textContent = message;
}

function clearMarkers() {
  currentMarkers.forEach((marker) => map.removeLayer(marker));
  currentMarkers = [];
}

function asReadableType(type) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

function showPopup(place) {
  popup.classList.remove('hidden');
  popupTitle.textContent = place.name || 'Unnamed location';
  popupType.textContent = asReadableType(selectedType);
  popupAddress.textContent = place.address || 'Address unavailable';
  popupLink.href = `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=18/${place.lat}/${place.lon}`;
}

popupClose.addEventListener('click', () => popup.classList.add('hidden'));

function placeToAddress(tags = {}) {
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
    tags['addr:state'],
  ].filter(Boolean);
  return parts.join(' ');
}

function renderResults(places) {
  resultsEl.innerHTML = '';
  resultCountEl.textContent = `${places.length} result${places.length === 1 ? '' : 's'}`;

  if (places.length === 0) {
    resultsEl.innerHTML = '<p class="place-meta">No nearby places found for this category. Try another one.</p>';
    return;
  }

  places.forEach((place) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'place-card';

    const title = document.createElement('h3');
    title.textContent = place.name || 'Unnamed location';

    const type = document.createElement('p');
    type.className = 'place-meta';
    type.textContent = asReadableType(selectedType);

    const address = document.createElement('p');
    address.className = 'place-meta';
    address.textContent = place.address || 'Address unavailable';

    card.append(title, type, address);

    card.addEventListener('click', () => {
      map.flyTo([place.lat, place.lon], 16, { duration: 0.8 });
      showPopup(place);
    });

    resultsEl.appendChild(card);
  });
}

async function fetchNearbyPlaces(lat, lon) {
  setStatus(`Searching for nearby ${selectedType}s...`);
  clearMarkers();
  popup.classList.add('hidden');

  const query = `
    [out:json][timeout:25];
    (
      node["amenity"="${selectedType}"](around:5000,${lat},${lon});
      way["amenity"="${selectedType}"](around:5000,${lat},${lon});
      relation["amenity"="${selectedType}"](around:5000,${lat},${lon});
    );
    out center tags 20;
  `;

  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: query,
    });

    if (!response.ok) {
      throw new Error('Unable to reach places service.');
    }

    const data = await response.json();
    const places = (data.elements || []).map((element) => ({
      lat: element.lat ?? element.center?.lat,
      lon: element.lon ?? element.center?.lon,
      name: element.tags?.name,
      address: placeToAddress(element.tags),
    }))
      .filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lon))
      .slice(0, 20);

    renderResults(places);

    places.forEach((place) => {
      const marker = L.marker([place.lat, place.lon]).addTo(map);
      marker.bindPopup(`<strong>${place.name || 'Unnamed location'}</strong><br/>${place.address || ''}`);
      marker.on('click', () => showPopup(place));
      currentMarkers.push(marker);
    });

    setStatus(`Showing ${places.length} nearby ${selectedType} locations.`);
  } catch (error) {
    setStatus(error.message || 'Something went wrong while fetching places.');
  }
}

async function geocodeLocation(query) {
  const endpoint = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const response = await fetch(endpoint, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('Could not search that location right now.');
  }

  const data = await response.json();
  if (!data.length) {
    throw new Error('No matching city or state found.');
  }

  return {
    lat: Number.parseFloat(data[0].lat),
    lon: Number.parseFloat(data[0].lon),
    label: data[0].display_name,
  };
}

async function findByCoordinates(lat, lon, label = 'your current area') {
  map.setView([lat, lon], 13);
  await fetchNearbyPlaces(lat, lon);
  setStatus(`Ready. Showing ${selectedType} services near ${label}.`);
}

findMeButton.addEventListener('click', () => {
  if (!navigator.geolocation) {
    setStatus('Geolocation is not supported by your browser. Use city search instead.');
    return;
  }

  setStatus('Getting your location...');

  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      findByCoordinates(coords.latitude, coords.longitude);
    },
    () => {
      setStatus('Location access denied. Please search by city/state.');
    },
    {
      enableHighAccuracy: true,
      timeout: 12000,
    },
  );
});

manualSearch.addEventListener('submit', async (event) => {
  event.preventDefault();
  const query = cityInput.value.trim();
  if (!query) return;

  try {
    setStatus('Searching for area...');
    const location = await geocodeLocation(query);
    await findByCoordinates(location.lat, location.lon, location.label);
  } catch (error) {
    setStatus(error.message || 'Unable to search this location.');
  }
});

categoryGrid.addEventListener('click', (event) => {
  const button = event.target.closest('.category');
  if (!button) return;

  selectedType = button.dataset.type;
  document.querySelectorAll('.category').forEach((node) => node.classList.remove('active'));
  button.classList.add('active');

  const center = map.getCenter();
  fetchNearbyPlaces(center.lat, center.lng);
});
