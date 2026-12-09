const searchForm = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-search");
const searchMessage = document.querySelector("#search-message");
const mapFrame = document.querySelector(".osm-map");

const cities = [
  { name: "Agadir", aliases: [], lat: 30.4278, lon: -9.5981 },
  { name: "Casablanca", aliases: ["Casa"], lat: 33.5731, lon: -7.5898 },
  { name: "Chefchaouen", aliases: ["Chaouen"], lat: 35.1688, lon: -5.2636 },
  { name: "Essaouira", aliases: ["Mogador"], lat: 31.5085, lon: -9.7595 },
  { name: "Fès", aliases: ["Fes", "Fez"], lat: 34.0181, lon: -5.0078 },
  { name: "Marrakech", aliases: ["Marrakesh"], lat: 31.6295, lon: -7.9811 },
  { name: "Meknès", aliases: ["Meknes"], lat: 33.8935, lon: -5.5473 },
  { name: "Oujda", aliases: [], lat: 34.6814, lon: -1.9086 },
  { name: "Rabat", aliases: [], lat: 34.0209, lon: -6.8416 },
  { name: "Tanger", aliases: ["Tangier"], lat: 35.7595, lon: -5.834 },
  { name: "Tétouan", aliases: ["Tetouan"], lat: 35.5889, lon: -5.3626 },
];

function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("fr");
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = cityInput.value.trim();

  if (!query) {
    searchMessage.textContent = "Entre une ville pour préparer ta recherche.";
    cityInput.focus();
    return;
  }

  const city = cities.find((item) =>
    [item.name, ...item.aliases].some((name) => normalize(name).startsWith(normalize(query))),
  );

  if (!city) {
    searchMessage.textContent = "Ville non trouvée. Essaie Rabat, Fès, Marrakech ou une autre grande ville.";
    return;
  }

  const bbox = [city.lon - 0.18, city.lat - 0.12, city.lon + 0.18, city.lat + 0.12]
    .map((coordinate) => coordinate.toFixed(5))
    .join(",");
  const params = new URLSearchParams({
    bbox,
    layer: "mapnik",
    marker: `${city.lat},${city.lon}`,
  });

  mapFrame.src = `https://www.openstreetmap.org/export/embed.html?${params}`;
  searchMessage.textContent = `Carte centrée sur ${city.name}. Le marqueur indique la ville, pas un avis de sécurité.`;
  mapFrame.scrollIntoView({ behavior: "smooth", block: "center" });
});
