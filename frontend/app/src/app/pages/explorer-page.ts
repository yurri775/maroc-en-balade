import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BackendPlaceService } from '../data/backend-place.service';
import { MoroccanCity, findMoroccanCity } from '../data/morocco-cities';
import { OpenStreetMapPlaceService } from '../data/openstreetmap-place.service';
import { MoroccoGeocoderService } from '../data/morocco-geocoder.service';
import { MoroccoCommunesService, MoroccanCommune } from '../data/morocco-communes.service';
import { PublishedSafetyReport, ReportCategory, SafetyReportService } from '../data/safety-report.service';
import { OsmPlace } from '../data/osm-place';
import { MoroccoMapComponent } from '../shared/morocco-map';

type PlaceFilter = 'ALL' | 'GREEN' | 'VISITOR' | 'BEACH';
import type { ExplorerLanguage } from './explorer-translations';

const FALLBACK_TEXT: Record<string, string> = {
  eyebrow: 'Carte participative · Maroc', title: 'Explorer les lieux', intro: 'Choisis une région pour filtrer les communes, puis recherche une ville ou commune pour voir les parcs, plages et lieux touristiques répertoriés autour d’elle.',
  region: 'Filtrer par région (facultatif)', allRegions: 'Toutes les régions', city: 'Ville ou commune', loadingCommunes: 'Chargement des communes…', search: 'Rechercher', radius: 'Rayon autour de la localité', locate: '⌖ Où je suis ?', walking: '▶ Je me balade', stopWalking: '■ Arrêter ma balade', help: '! Je suis perdu / mal à l’aise', share: 'Partager ma position', settings: 'Réglages et langue', language: 'Langue de l’interface',
  privacy: 'La position reste sur cet appareil. Le fond cartographique charge les tuiles de la zone affichée.', searchPlace: 'Chercher un lieu ou une catégorie', all: 'Tout', green: 'Espaces verts', visitor: 'Culture, hébergements et services', beach: 'Plages', nearby: 'Lieux à proximité', sourceNote: 'Les catégories décrivent les données cartographiques; elles ne signifient pas qu’un lieu est sûr ou recommandé.', selectMap: 'Afficher sur la carte', osmCard: 'Voir la fiche OSM', noCity: 'Recherche une ville pour afficher les lieux répertoriés autour d’elle.', initialMessage: 'Recherche locale parmi les principales villes marocaines.',
  mapCentered: 'Carte centrée sur {city}. Les lieux sont des catégories OSM, pas des avis de sécurité.', reportsUnavailable: 'Les signalements publiés ne sont pas disponibles.', placesUnavailable: 'Les sources de lieux sont indisponibles. Réessaie bientôt.', placesPartial: 'Une source de lieux est indisponible; les résultats peuvent être incomplets.', communesLoadFailed: 'La liste des communes est indisponible; recherche une localité manuellement.', reportDateInvalid: 'Choisis une date comprise dans les 30 derniers jours.', reportDescriptionInvalid: 'La description doit contenir entre 1 et 500 caractères.', reportSent: 'Signalement envoyé pour vérification.', reportFailed: 'Le signalement n’a pas pu être envoyé.',
};

@Component({
  selector: 'app-explorer-page',
  imports: [MoroccoMapComponent],
  templateUrl: './explorer-page.html',
  styleUrl: './explorer-page.css',
})
export class ExplorerPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly placeService = inject(OpenStreetMapPlaceService);
  private readonly backendPlaceService = inject(BackendPlaceService);
  private readonly geocoder = inject(MoroccoGeocoderService);
  private readonly communesService = inject(MoroccoCommunesService);
  private readonly safetyReportService = inject(SafetyReportService);
  city = this.route.snapshot.queryParamMap.get('ville') ?? '';
  readonly language = signal<ExplorerLanguage>(this.readLanguage());
  readonly translations = signal<Record<string, string>>(FALLBACK_TEXT);
  selectedCity: MoroccanCity | undefined = findMoroccanCity(this.city);
  message = '';
  readonly places = signal<OsmPlace[]>([]);
  readonly communes = signal<MoroccanCommune[]>([]);
  readonly selectedRegion = signal('');
  readonly regions = computed(() => {
    const unique = new Map(this.communes().map((commune) => [commune.regionCode, commune.regionName]));
    return [...unique.entries()]
      .map(([code, name]) => ({ code, name }))
      .sort((left, right) => left.name.localeCompare(right.name, 'fr'));
  });
  readonly availableCommunes = computed(() => {
    const region = this.selectedRegion();
    return this.communes()
      .filter((commune) => !region || commune.regionCode === region)
      .sort((left, right) => left.name.localeCompare(right.name, 'fr'));
  });
  readonly selectedFilter = signal<PlaceFilter>('ALL');
  readonly placeQuery = signal('');
  readonly selectedPlaceId = signal<string | null>(null);
  readonly radiusKm = signal(8);
  readonly filteredPlaces = computed(() => {
    const filter = this.selectedFilter();
    const query = this.normalizeName(this.placeQuery());
    return this.places().filter((place) => {
      const matchesKind = filter === 'ALL'
        || (filter === 'GREEN' && place.kind === 'green-space')
        || (filter === 'BEACH' && place.kind === 'beach')
        || (filter === 'VISITOR' && place.kind === 'visitor-place');
      const matchesQuery = !query
        || this.normalizeName(place.name).includes(query)
        || this.normalizeName(place.category).includes(query);
      return matchesKind && matchesQuery;
    });
  });
  readonly helpPositionCovered = computed(() => {
    const position = this.currentPosition();
    if (!position) return true;
    const city = this.selectedCity;
    return Boolean(city && this.coordinateDistanceMeters(position, city.coordinates) <= this.radiusKm() * 1_000);
  });
  readonly helpPlaces = computed(() => {
    const position = this.currentPosition();
    return this.places()
      .filter((place) => /héberg|heberg|hôtel|hotel|café|cafe|pharmacie|police|gare|station/i.test(place.category))
      .filter(() => this.helpPositionCovered())
      .sort((left, right) => position
        ? this.coordinateDistanceMeters(position, [left.lat, left.lon]) - this.coordinateDistanceMeters(position, [right.lat, right.lon])
        : 0)
      .slice(0, 5);
  });
  readonly placeCounts = computed(() => {
    const places = this.places();
    return {
      ALL: places.length,
      GREEN: places.filter((place) => place.kind === 'green-space').length,
      VISITOR: places.filter((place) => place.kind === 'visitor-place').length,
      BEACH: places.filter((place) => place.kind === 'beach').length,
    };
  });
  readonly reports = signal<PublishedSafetyReport[]>([]);
  readonly reportPlace = signal<OsmPlace | null>(null);
  readonly reportSaving = signal(false);
  readonly reportMessage = signal('');
  readonly reportError = signal('');
  readonly reportsError = signal('');
  readonly loadingPlaces = signal(false);
  readonly placesError = signal('');
  readonly communeDataError = signal('');
  readonly communesLoading = signal(true);
  readonly currentPosition = signal<[number, number] | null>(null);
  readonly locationMessage = signal('');
  readonly walking = signal(false);
  readonly showHelpPlaces = signal(false);
  readonly dismissedWalkReports = signal<Set<string>>(new Set());
  readonly reportsMayBeCapped = signal(false);
  readonly offline = signal(!navigator.onLine);
  readonly shareMessage = signal('');
  private watchId: number | null = null;
  private searchGeneration = 0;
  private placesGeneration = 0;
  private messageKey = '';
  private messageValue = '';
  private locationMessageKey = '';
  private shareMessageKey = '';
  private reportsErrorKey = '';
  private placesErrorKey = '';
  private communeErrorKey = '';
  private reportErrorKey = '';
  private reportMessageKey = '';
  private readonly updateNetworkStatus = () => this.offline.set(!navigator.onLine);
  readonly currentWalkReport = computed(() => {
    const position = this.currentPosition();
    const city = this.selectedCity;
    if (!this.walking() || !position || !city || !this.helpPositionCovered()) return null;
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1_000;
    const report = this.reports()
      .filter((item) => Date.parse(item.happenedAt) >= cutoff)
      .filter((item) => !this.dismissedWalkReports().has(item.id))
      .map((item) => ({
        report: item,
        distanceMeters: this.coordinateDistanceMeters(position, [item.latitude, item.longitude]),
      }))
      .filter((item) => item.distanceMeters <= this.radiusKm() * 1_000)
      .sort((left, right) => left.distanceMeters - right.distanceMeters);
    return report[0] ?? null;
  });

  async sharePosition(): Promise<void> {
    const position = this.currentPosition();
    if (!position) return;
    const [latitude, longitude] = position;
    const url = `https://www.openstreetmap.org/?mlat=${latitude.toFixed(5)}&mlon=${longitude.toFixed(5)}#map=16/${latitude.toFixed(5)}/${longitude.toFixed(5)}`;
    this.shareMessage.set('');
    this.shareMessageKey = '';
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Ma position', text: 'Position partagée à ma demande.', url });
        this.setShareStatus('shareDone');
      } else {
        await navigator.clipboard.writeText(url);
        this.setShareStatus('shareCopied');
      }
    } catch (error) {
      this.setShareStatus(error instanceof DOMException && error.name === 'AbortError' ? 'shareCancelled' : 'shareUnavailable');
    }
  }

  dismissWalkReport(id: string): void {
    this.dismissedWalkReports.update((dismissed) => new Set([...dismissed, id]));
  }

  reportCategoryLabel(category: ReportCategory): string {
    const labels: Record<ReportCategory, string> = {
      THEFT: this.t('theft'),
      SCAM: this.t('scam'),
      HARASSMENT: this.t('harassment'),
      OTHER: this.t('otherIncident'),
    };
    return labels[category];
  }

  reportDateLabel(date: string): string {
    const locale = this.language() === 'ar' ? 'ar-MA' : this.language() === 'es' ? 'es' : this.language() === 'en' ? 'en' : 'fr-FR';
    return new Date(date).toLocaleDateString(locale);
  }

  locateMe(): void {
    if (!navigator.geolocation) {
      this.setLocationStatus('geoUnavailable');
      return;
    }
    this.setLocationStatus('geoRequest');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.currentPosition.set([coords.latitude, coords.longitude]);
        this.setLocationStatus('geoPosition');
      },
      (error) => this.setLocationStatus(error.code === error.PERMISSION_DENIED ? 'geoDenied' : 'geoError'),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 30_000 },
    );
  }

  toggleWalking(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
      this.walking.set(false);
      this.currentPosition.set(null);
      this.setLocationStatus('walkStopped');
      return;
    }
    if (!navigator.geolocation) {
      this.setLocationStatus('geoUnavailable');
      return;
    }
    this.walking.set(true);
    this.setLocationStatus('walkActive');
    this.watchId = navigator.geolocation.watchPosition(
      ({ coords }) => this.currentPosition.set([coords.latitude, coords.longitude]),
      () => {
        if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
        this.watchId = null;
        this.walking.set(false);
        this.currentPosition.set(null);
        this.setLocationStatus('walkLost');
      },
      { enableHighAccuracy: false, maximumAge: 10_000, timeout: 15_000 },
    );
  }

  ngOnDestroy(): void {
    if (this.watchId !== null) navigator.geolocation?.clearWatch(this.watchId);
    window.removeEventListener('online', this.updateNetworkStatus);
    window.removeEventListener('offline', this.updateNetworkStatus);
  }

  helpPlaceDistance(place: OsmPlace): string {
    const position = this.currentPosition();
    if (!position) return '';
    return this.formatDistance(this.coordinateDistanceMeters(position, [place.lat, place.lon]));
  }

  displayCategory(place: OsmPlace): string {
    if (place.kind === 'green-space') return this.t('park');
    if (place.kind === 'beach') return this.t('beach');
    return this.t('visitor');
  }

  resultsCountLabel(): string {
    return this.t('resultCount').replace('{count}', String(this.filteredPlaces().length));
  }

  selectPlace(id: string): void {
    this.selectedPlaceId.set(id);
  }

  t(key: string): string {
    return this.translations()[key] ?? FALLBACK_TEXT[key] ?? key;
  }

  tWith(key: string, value: string): string {
    return this.t(key).replace('{place}', value).replace('{city}', value);
  }

  setLanguage(value: string): void {
    if (!['fr', 'en', 'es', 'ar'].includes(value)) return;
    const language = value as ExplorerLanguage;
    this.language.set(language);
    try { localStorage.setItem('maroc-en-balade:language', value); } catch { /* preference is optional */ }
    void this.loadTranslations(language);
  }

  private async loadTranslations(language: ExplorerLanguage): Promise<void> {
    const module = await import('./explorer-translations');
    if (language !== this.language()) return;
    this.translations.set(module.EXPLORER_TEXT[language]);
    if (this.messageKey) this.message = this.messageValue ? this.tWith(this.messageKey, this.messageValue) : this.t(this.messageKey);
    if (this.locationMessageKey) this.locationMessage.set(this.t(this.locationMessageKey));
    if (this.shareMessageKey) this.shareMessage.set(this.t(this.shareMessageKey));
    if (this.reportsErrorKey) this.reportsError.set(this.t(this.reportsErrorKey));
    if (this.placesErrorKey) this.placesError.set(this.t(this.placesErrorKey));
    if (this.communeErrorKey) this.communeDataError.set(this.t(this.communeErrorKey));
    if (this.reportErrorKey) this.reportError.set(this.t(this.reportErrorKey));
    if (this.reportMessageKey) this.reportMessage.set(this.t(this.reportMessageKey));
  }

  private setTranslatedMessage(key: string, value = ''): void {
    this.messageKey = key;
    this.messageValue = value;
    this.message = value ? this.tWith(key, value) : this.t(key);
  }

  private setLocationStatus(key: string): void {
    this.locationMessageKey = key;
    this.locationMessage.set(this.t(key));
  }

  private setShareStatus(key: string): void {
    this.shareMessageKey = key;
    this.shareMessage.set(this.t(key));
  }

  private setReportsError(key = ''): void { this.reportsErrorKey = key; this.reportsError.set(key ? this.t(key) : ''); }
  private setPlacesError(key = ''): void { this.placesErrorKey = key; this.placesError.set(key ? this.t(key) : ''); }
  private setCommuneError(key = ''): void { this.communeErrorKey = key; this.communeDataError.set(key ? this.t(key) : ''); }
  private setReportError(key = ''): void { this.reportErrorKey = key; this.reportError.set(key ? this.t(key) : ''); }
  private setReportMessage(key = ''): void { this.reportMessageKey = key; this.reportMessage.set(key ? this.t(key) : ''); }

  private readLanguage(): ExplorerLanguage {
    try {
      const saved = localStorage.getItem('maroc-en-balade:language');
      return saved && ['fr', 'en', 'es', 'ar'].includes(saved) ? saved as ExplorerLanguage : 'fr';
    } catch { return 'fr'; }
  }

  formatDistance(meters: number): string {
    return meters < 1_000 ? `À ${Math.round(meters)} m` : `À ${(meters / 1_000).toFixed(1)} km`;
  }

  private coordinateDistanceMeters(from: [number, number], to: [number, number]): number {
    const radians = Math.PI / 180;
    const latitudeDelta = (to[0] - from[0]) * radians;
    const longitudeDelta = (to[1] - from[1]) * radians;
    const fromLatitude = from[0] * radians;
    const toLatitude = to[0] * radians;
    const value = Math.sin(latitudeDelta / 2) ** 2
      + Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(longitudeDelta / 2) ** 2;
    return 2 * 6_371_000 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
  }

  ngOnInit(): void {
    this.setTranslatedMessage(this.selectedCity ? 'mapCentered' : this.city ? 'cityNotFound' : 'initialMessage', this.selectedCity?.name ?? '');
    void this.loadTranslations(this.language());
    window.addEventListener('online', this.updateNetworkStatus);
    window.addEventListener('offline', this.updateNetworkStatus);
    void this.loadCommunes();
    if (this.selectedCity) void this.loadPlaces(this.selectedCity);
  }

  setRegion(regionCode: string): void {
    this.searchGeneration++;
    this.placesGeneration++;
    this.loadingPlaces.set(false);
    this.selectedRegion.set(this.regions().some((region) => region.code === regionCode) ? regionCode : '');
    this.city = '';
    this.selectedCity = undefined;
    this.places.set([]);
    this.reports.set([]);
    this.setTranslatedMessage(this.selectedRegion() ? 'regionPicked' : 'searchMorocco');
  }

  async onSearch(event: Event, city: string): Promise<void> {
    event.preventDefault();
    if (this.loadingPlaces()) {
      this.setTranslatedMessage('searchBusy');
      return;
    }
    const generation = ++this.searchGeneration;
    const query = city.trim();
    if (!query) {
      this.city = '';
      this.selectedCity = undefined;
      this.places.set([]);
      this.reports.set([]);
      this.setTranslatedMessage('enterCity');
      return;
    }

    let result = this.selectedRegion() ? undefined : findMoroccanCity(query);
    if (!result) {
      try {
        result = await this.communesService.findPlace(query, this.selectedRegion());
      } catch {
        if (generation !== this.searchGeneration) return;
        this.setCommuneError('communeUnavailable');
      }
      if (generation !== this.searchGeneration) return;
    }
    if (!result) {
      this.loadingPlaces.set(true);
      this.setTranslatedMessage('lookupLocality');
      try {
        const geocodingQuery = query.replace(/\s+—\s+/g, ', ');
        result = await this.geocoder.findPlace(geocodingQuery);
      } catch {
        if (generation === this.searchGeneration) {
          this.loadingPlaces.set(false);
          this.setTranslatedMessage('searchUnavailable');
        }
        return;
      }
      if (generation !== this.searchGeneration) return;
      this.loadingPlaces.set(false);
    }
    if (!result) {
      this.city = query;
      this.selectedCity = undefined;
      this.places.set([]);
      this.reports.set([]);
      this.setTranslatedMessage('cityNotFound');
      return;
    }

    this.city = result.name;
    this.selectedCity = result;
    this.places.set([]);
    this.reports.set([]);
    this.setTranslatedMessage('mapCentered', result.name);
    void this.loadPlaces(result);
  }

  retryPlaces(): void {
    if (this.selectedCity) void this.loadPlaces(this.selectedCity);
  }

  setRadius(value: string): void {
    const radiusKm = Number(value);
    if (![3, 5, 8, 15, 25].includes(radiusKm) || radiusKm === this.radiusKm()) return;
    this.radiusKm.set(radiusKm);
    if (this.selectedCity) void this.loadPlaces(this.selectedCity, radiusKm * 1_000);
  }

  setFilter(filter: PlaceFilter): void {
    this.selectedFilter.set(filter);
  }

  startReport(place: OsmPlace): void {
    if (!place.backendPlaceId) return;
    this.reportPlace.set(place);
    this.setReportMessage();
    this.setReportError();
  }

  cancelReport(): void {
    this.reportPlace.set(null);
    this.setReportError();
  }

  async submitReport(event: Event, category: string, description: string, happenedAt: string): Promise<void> {
    event.preventDefault();
    const place = this.reportPlace();
    if (!place?.backendPlaceId || this.reportSaving()) return;
    const happenedAtMs = Date.parse(happenedAt);
    if (!Number.isFinite(happenedAtMs) || happenedAtMs > Date.now() || happenedAtMs < Date.now() - 30 * 24 * 60 * 60 * 1_000) {
      this.setReportError('reportDateInvalid');
      return;
    }
    if (!description.trim() || description.trim().length > 500) {
      this.setReportError('reportDescriptionInvalid');
      return;
    }
    this.reportSaving.set(true);
    this.setReportError();
    try {
      const result = await this.safetyReportService.submit(
        place.backendPlaceId, category as ReportCategory, description, happenedAt);
      this.reportPlace.set(null);
      this.setReportMessage('reportSent');
    } catch (error) {
      this.setReportError('reportFailed');
    } finally {
      this.reportSaving.set(false);
    }
  }

  private async loadPlaces(city: MoroccanCity, radiusMeters = this.radiusKm() * 1_000): Promise<void> {
    const generation = ++this.placesGeneration;
    this.loadingPlaces.set(true);
    this.setPlacesError();
    const [osmResult, backendResult, reportResult] = await Promise.allSettled([
      this.placeService.findNearbyPlaces(city, radiusMeters),
      this.backendPlaceService.findNearbyPlaces(city, radiusMeters),
      this.safetyReportService.findPublishedNearby(city, Math.min(radiusMeters * 2, 100_000)),
    ]);

    if (generation !== this.placesGeneration) return;

    const osmPlaces = osmResult.status === 'fulfilled' ? osmResult.value : [];
    const backendPlaces = backendResult.status === 'fulfilled' ? backendResult.value : [];
    const publishedReports = reportResult.status === 'fulfilled' ? reportResult.value : [];
    this.reports.set(publishedReports);
    this.reportsMayBeCapped.set(publishedReports.length >= 200);
    this.setReportsError(reportResult.status === 'rejected' ? 'reportsUnavailable' : '');
    const backendOsmIds = new Set(
      backendPlaces
        .filter((place) => place.osmType && place.osmId !== undefined)
        .map((place) => `${place.osmType}/${place.osmId}`),
    );
    const backendWikidataIds = new Set(
      backendPlaces.map((place) => place.wikidataId).filter((value): value is string => Boolean(value)),
    );
    this.places.set([
      ...backendPlaces,
      ...osmPlaces.filter((place) =>
        !this.hasBackendMatch(place, backendOsmIds, backendWikidataIds, backendPlaces)),
    ]);

    if (osmResult.status === 'rejected' && backendResult.status === 'rejected') {
      this.setPlacesError('placesUnavailable');
    } else if (osmResult.status === 'rejected' || backendResult.status === 'rejected') {
      this.setPlacesError('placesPartial');
    }
    this.loadingPlaces.set(false);
  }

  private async loadCommunes(): Promise<void> {
    try {
      this.communes.set(await this.communesService.list());
      this.setCommuneError();
    } catch {
      this.setCommuneError('communesLoadFailed');
    } finally {
      this.communesLoading.set(false);
    }
  }

  private hasBackendMatch(
    place: OsmPlace,
    backendOsmIds: Set<string>,
    backendWikidataIds: Set<string>,
    backendPlaces: OsmPlace[],
  ): boolean {
    if (place.osmType && place.osmId !== undefined && backendOsmIds.has(`${place.osmType}/${place.osmId}`)) {
      return true;
    }
    if (place.wikidataId && backendWikidataIds.has(place.wikidataId)) return true;

    const normalizedName = this.normalizeName(place.name);
    if (!normalizedName) return false;
    return backendPlaces.some((backendPlace) =>
      this.normalizeName(backendPlace.name) === normalizedName
      && this.distanceMeters(place, backendPlace) <= 100,
    );
  }

  private normalizeName(name: string): string {
    return name.normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLocaleLowerCase('fr')
      .replace(/[\p{P}\p{S}\s]+/gu, ' ')
      .trim();
  }

  private distanceMeters(left: OsmPlace, right: OsmPlace): number {
    const radians = Math.PI / 180;
    const latitudeDelta = (right.lat - left.lat) * radians;
    const longitudeDelta = (right.lon - left.lon) * radians;
    const leftLatitude = left.lat * radians;
    const rightLatitude = right.lat * radians;
    const value = Math.sin(latitudeDelta / 2) ** 2
      + Math.cos(leftLatitude) * Math.cos(rightLatitude) * Math.sin(longitudeDelta / 2) ** 2;
    return 2 * 6_371_000 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
  }
}
