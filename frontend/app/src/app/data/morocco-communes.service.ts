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

interface CommuneTrieNode {
  children: Map<string, CommuneTrieNode>;
  communes: MoroccanCommune[];
}

interface CommuneSearchIndex {
  root: CommuneTrieNode;
  exact: Map<string, MoroccanCommune[]>;
}

const REQUEST_TIMEOUT_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class MoroccoCommunesService {
  private dataset?: Promise<MoroccanCommune[]>;
  private searchIndex?: Promise<CommuneSearchIndex>;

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
    const index = await this.getSearchIndex();
    const commune = (index.exact.get(search) ?? []).find((item) => !regionCode || item.regionCode === regionCode);
    if (!commune || commune.latitude === null || commune.longitude === null) return undefined;
    return {
      name: commune.name,
      aliases: [],
      coordinates: [commune.latitude, commune.longitude],
    };
  }

  async suggest(query: string, regionCode = '', limit = 8): Promise<MoroccanCommune[]> {
    const prefix = normalize(query);
    if (prefix.length < 2 || !Number.isInteger(limit) || limit < 1) return [];
    let node = (await this.getSearchIndex()).root;
    for (const character of prefix) {
      const child = node.children.get(character);
      if (!child) return [];
      node = child;
    }

    const suggestions: MoroccanCommune[] = [];
    const seen = new Set<string>();
    const visit = (current: CommuneTrieNode): void => {
      for (const commune of current.communes) {
        if (suggestions.length >= limit) return;
        if ((regionCode && commune.regionCode !== regionCode) || seen.has(commune.code)) continue;
        seen.add(commune.code);
        suggestions.push(commune);
      }
      for (const child of current.children.values()) {
        if (suggestions.length >= limit) return;
        visit(child);
      }
    };
    visit(node);
    return suggestions;
  }

  private async getSearchIndex(): Promise<CommuneSearchIndex> {
    if (!this.searchIndex) {
      this.searchIndex = this.list().then((communes) => {
        const root: CommuneTrieNode = { children: new Map(), communes: [] };
        const exact = new Map<string, MoroccanCommune[]>();
        for (const commune of communes) {
          const names = [commune.name, commune.nameArabic, `${commune.name} — ${commune.regionName}`];
          for (const name of names) {
            const normalizedName = normalize(name);
            if (!normalizedName) continue;
            const matches = exact.get(normalizedName) ?? [];
            if (!matches.some((match) => match.code === commune.code)) matches.push(commune);
            exact.set(normalizedName, matches);

            let node = root;
            for (const character of normalizedName) {
              let child = node.children.get(character);
              if (!child) {
                child = { children: new Map(), communes: [] };
                node.children.set(character, child);
              }
              node = child;
              node.communes.push(commune);
            }
          }
        }
        return { root, exact };
      }).catch((error: unknown) => {
        this.searchIndex = undefined;
        throw error;
      });
    }
    return this.searchIndex;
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
