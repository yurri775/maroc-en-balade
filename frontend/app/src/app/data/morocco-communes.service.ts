import { Injectable } from '@angular/core';
import { MoroccanCity } from './morocco-cities';

export interface MoroccanCommune {
  code: string;
  name: string;
  nameArabic: string;
  type: 'urban' | 'rural';
  regionCode: string;
  regionName: string;
  latitude: number | null;
  longitude: number | null;
}

interface CommuneDataset {
  communes: MoroccanCommune[];
}

const REQUEST_TIMEOUT_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class MoroccoCommunesService {
  private dataset?: Promise<MoroccanCommune[]>;

  async list(): Promise<MoroccanCommune[]> {
    if (!this.dataset) {
      this.dataset = this.load().catch((error: unknown) => {
        this.dataset = undefined;
        throw error;
      });
    }
    return this.dataset;
  }

  async findPlace(query: string, regionCode = ''): Promise<MoroccanCity | undefined> {
    const search = normalize(query);
    if (!search) return undefined;
    const communes = await this.list();
    const matches = communes.filter((item) => !regionCode || item.regionCode === regionCode);
    const commune = matches.find((item) =>
      normalize(item.name) === search
      || normalize(`${item.name} — ${item.regionName}`) === search
      || normalize(item.nameArabic) === search,
    );
    if (!commune || commune.latitude === null || commune.longitude === null) return undefined;
    return {
      name: commune.name,
      aliases: [],
      coordinates: [commune.latitude, commune.longitude],
    };
  }

  private async load(): Promise<MoroccanCommune[]> {
    const response = await fetch('/data/morocco-communes.json', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Le fichier des communes a répondu avec le code ${response.status}.`);
    const dataset = (await response.json()) as CommuneDataset;
    if (!Array.isArray(dataset.communes) || dataset.communes.length !== 1_503) {
      throw new Error('Le fichier des communes ne contient pas les 1 503 communes attendues.');
    }
    return dataset.communes;
  }
}

function normalize(value: string): string {
  return value.normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('fr')
    .replace(/[\p{P}\p{S}\s]+/gu, ' ')
    .trim();
}
