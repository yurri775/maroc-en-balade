export interface MoroccanCity {
  name: string;
  aliases: string[];
  coordinates: [number, number];
}

// Coordonnées de recentrage approximatives pour le prototype, jamais des points de sécurité.
export const MOROCCAN_CITIES: MoroccanCity[] = [
  { name: 'Agadir', aliases: [], coordinates: [30.4278, -9.5981] },
  { name: 'Casablanca', aliases: ['Casa'], coordinates: [33.5731, -7.5898] },
  { name: 'Chefchaouen', aliases: ['Chaouen'], coordinates: [35.1688, -5.2636] },
  { name: 'Essaouira', aliases: ['Mogador'], coordinates: [31.5085, -9.7595] },
  { name: 'Fès', aliases: ['Fez', 'Fes'], coordinates: [34.0181, -5.0078] },
  { name: 'Marrakech', aliases: ['Marrakesh'], coordinates: [31.6295, -7.9811] },
  { name: 'Meknès', aliases: ['Meknes'], coordinates: [33.8935, -5.5473] },
  { name: 'Oujda', aliases: [], coordinates: [34.6814, -1.9086] },
  { name: 'Rabat', aliases: [], coordinates: [34.0209, -6.8416] },
  { name: 'Tanger', aliases: ['Tangier'], coordinates: [35.7595, -5.834] },
  { name: 'Tétouan', aliases: ['Tetouan'], coordinates: [35.5889, -5.3626] },
];

function normalizeCityName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase('fr');
}

export function findMoroccanCity(query: string): MoroccanCity | undefined {
  const search = normalizeCityName(query);
  if (!search) return undefined;

  return MOROCCAN_CITIES.find((city) =>
    [city.name, ...city.aliases].some((name) => {
      const normalizedName = normalizeCityName(name);
      return normalizedName === search || normalizedName.startsWith(search);
    }),
  );
}
