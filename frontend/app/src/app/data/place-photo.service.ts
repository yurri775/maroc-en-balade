import { Injectable } from '@angular/core';
import { OsmPlace, PlacePhoto } from './osm-place';

interface WikidataClaimsResponse {
  entities?: Record<string, {
    claims?: Record<string, Array<{ mainsnak?: { datavalue?: { value?: unknown } } }>>;
    sitelinks?: Record<string, { title?: string }>;
  }>;
}

interface CommonsMetadataValue { value?: string; }
interface CommonsImageInfo {
  thumburl?: string;
  url?: string;
  descriptionurl?: string;
  mime?: string;
  extmetadata?: Record<string, CommonsMetadataValue>;
}
interface CommonsResponse {
  query?: { pages?: Record<string, { title?: string; imageinfo?: CommonsImageInfo[] }> };
}

interface WikidataPlaceImages {
  image?: string;
  category?: string;
}

const REQUEST_TIMEOUT_MS = 12_000;
const MAX_BATCH_SIZE = 50;

@Injectable({ providedIn: 'root' })
export class PlacePhotoService {
  private readonly wikidataImages = new Map<string, WikidataPlaceImages>();
  private readonly photos = new Map<string, PlacePhoto | null>();
  private readonly categoryPhotos = new Map<string, PlacePhoto | null>();

  async attachPhotos(places: OsmPlace[]): Promise<OsmPlace[]> {
    const wikidataIds = [...new Set(places
      .filter((place) => place.wikidataId)
      .map((place) => place.wikidataId!))]
      .filter((id) => !this.wikidataImages.has(id));

    for (const batch of this.batches(wikidataIds)) {
      try {
        const params = new URLSearchParams({
          action: 'wbgetentities', ids: batch.join('|'), props: 'claims|sitelinks', format: 'json', origin: '*',
        });
        const response = await fetch(`https://www.wikidata.org/w/api.php?${params}`, {
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!response.ok) continue;
        const payload = await response.json() as WikidataClaimsResponse;
        for (const id of batch) {
          const entity = payload.entities?.[id];
          const image = this.firstStringClaim(entity?.claims?.['P18']);
          const category = this.firstStringClaim(entity?.claims?.['P373'])
            ?? entity?.sitelinks?.['commonswiki']?.title?.replace(/^Category:/i, '');
          this.wikidataImages.set(id, {
            image: image ? this.normalizeFilename(image) : undefined,
            category: category ? this.normalizeCategory(category) : undefined,
          });
        }
      } catch {
        // A missing remote photo never prevents the place itself from appearing.
      }
    }

    const filesByPlace = new Map<string, string>();
    const categoriesByPlace = new Map<string, string>();
    for (const place of places) {
      const filename = this.normalizeFilename(place.wikimediaCommons ?? '')
        || (place.wikidataId ? this.wikidataImages.get(place.wikidataId)?.image ?? '' : '');
      if (filename) filesByPlace.set(place.id, filename);
      const category = this.normalizeCategory(place.wikimediaCommonsCategory ?? '')
        || (place.wikidataId ? this.wikidataImages.get(place.wikidataId)?.category : undefined);
      if (category) categoriesByPlace.set(place.id, category);
    }

    const uncachedFiles = [...new Set(filesByPlace.values())].filter((file) => !this.photos.has(this.fileKey(file)));
    for (const batch of this.batches(uncachedFiles)) {
      try {
        const params = new URLSearchParams({
          action: 'query', prop: 'imageinfo', iiprop: 'url|mime|extmetadata',
          iiurlwidth: '640', iiextmetadatafilter: 'Artist|Credit|LicenseShortName',
          titles: batch.map((file) => `File:${file}`).join('|'), format: 'json', origin: '*',
        });
        const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!response.ok) continue;
        const payload = await response.json() as CommonsResponse;
        const returned = Object.values(payload.query?.pages ?? {});
        const byFilename = new Map(returned.flatMap((page) => {
          const info = page.imageinfo?.[0];
          if (!page.title || !info || !this.isPhotographicFile(page.title, info.mime)) return [];
          const photo = this.toPhoto(info);
          return photo ? [[this.fileKey(page.title.replace(/^File:/i, '')), photo] as const] : [];
        }));
        for (const file of batch) this.photos.set(this.fileKey(file), byFilename.get(this.fileKey(file)) ?? null);
      } catch {
        // Keep the text listing usable if Commons is unavailable.
      }
    }

    const categoriesNeeded = [...categoriesByPlace.entries()]
      .filter(([placeId]) => {
        const filename = filesByPlace.get(placeId);
        return !filename || !this.photos.get(this.fileKey(filename));
      })
      .map(([, category]) => category);
    const uncachedCategories = [...new Set(categoriesNeeded)]
      .filter((category) => !this.categoryPhotos.has(this.categoryKey(category)));
    for (const batch of this.batches(uncachedCategories, 4)) {
      await Promise.all(batch.map(async (category) => {
        try {
          const params = new URLSearchParams({
            action: 'query', generator: 'categorymembers', gcmtitle: `Category:${category}`,
            gcmtype: 'file', gcmlimit: '30', prop: 'imageinfo', iiprop: 'url|mime|extmetadata',
            iiurlwidth: '640', iiextmetadatafilter: 'Artist|Credit|LicenseShortName',
            format: 'json', origin: '*',
          });
          const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          });
          if (!response.ok) return;
          const payload = await response.json() as CommonsResponse;
          const photo = Object.values(payload.query?.pages ?? {})
            .flatMap((page) => (page.imageinfo ?? [])
              .filter((info) => page.title && this.isPhotographicFile(page.title, info.mime)))
            .map((info) => this.toPhoto(info))
            .find((candidate): candidate is PlacePhoto => candidate !== undefined);
          this.categoryPhotos.set(this.categoryKey(category), photo ?? null);
        } catch {
          // A category with no usable exact-place image leaves the card photo-free.
        }
      }));
    }

    return places.map((place) => {
      const filename = filesByPlace.get(place.id);
      const category = categoriesByPlace.get(place.id);
      const photo = (filename ? this.photos.get(this.fileKey(filename)) : undefined)
        ?? (category ? this.categoryPhotos.get(this.categoryKey(category)) : undefined)
        ?? undefined;
      return photo ? { ...place, photo } : place;
    });
  }

  private firstStringClaim(statements: Array<{ mainsnak?: { datavalue?: { value?: unknown } } }> | undefined): string | undefined {
    return statements
      ?.map((statement) => statement.mainsnak?.datavalue?.value)
      .find((value): value is string => typeof value === 'string' && value.trim().length > 0);
  }

  private toPhoto(info: CommonsImageInfo): PlacePhoto | undefined {
    const thumbnailUrl = this.safeUrl(info.thumburl ?? info.url, 'upload.wikimedia.org');
    const sourceUrl = this.safeUrl(info.descriptionurl, 'commons.wikimedia.org');
    if (!thumbnailUrl || !sourceUrl) return undefined;
    const metadata = info.extmetadata ?? {};
    const creditHtml = metadata['Credit']?.value ?? metadata['Artist']?.value ?? '';
    const credit = this.plainText(creditHtml) || 'Wikimedia Commons';
    const license = this.plainText(metadata['LicenseShortName']?.value ?? '') || 'Voir la licence';
    return { thumbnailUrl, sourceUrl, credit, license };
  }

  private isPhotographicFile(title: string, mime: string | undefined): boolean {
    const supportedPhoto = !mime || /^image\/(?:jpeg|png|webp)$/i.test(mime);
    const nonPhotoTitle = /\b(?:map|locator|logo|flag|diagram|plan|coat of arms|seal)\b/i.test(title);
    return supportedPhoto && !nonPhotoTitle;
  }

  private safeUrl(value: string | undefined, hostname: string): string | undefined {
    if (!value) return undefined;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === hostname ? url.toString() : undefined;
    } catch { return undefined; }
  }

  private plainText(html: string): string {
    return new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? '';
  }

  private normalizeFilename(value: string): string {
    return value.replace(/^(?:File|Image):/i, '').replace(/_/g, ' ').trim();
  }

  private normalizeCategory(value: string): string {
    return value.replace(/^Category:/i, '').replace(/_/g, ' ').trim();
  }

  private categoryKey(value: string): string {
    return this.normalizeCategory(value).toLocaleLowerCase('en');
  }

  private fileKey(filename: string): string {
    return this.normalizeFilename(filename).toLocaleLowerCase('en');
  }

  private batches<T>(items: T[], maxSize = MAX_BATCH_SIZE): T[][] {
    const result: T[][] = [];
    for (let index = 0; index < items.length; index += maxSize) {
      result.push(items.slice(index, index + maxSize));
    }
    return result;
  }
}
