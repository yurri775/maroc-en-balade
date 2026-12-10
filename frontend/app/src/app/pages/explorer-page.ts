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
  selectedCity: MoroccanCity | undefined = findMoroccanCity(this.city);
  message = this.getMessage();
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
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Ma position', text: 'Position partagée à ma demande.', url });
        this.shareMessage.set('Partage terminé.');
      } else {
        await navigator.clipboard.writeText(url);
        this.shareMessage.set('Lien copié. Tu peux le partager toi-même.');
      }
    } catch (error) {
      this.shareMessage.set(error instanceof DOMException && error.name === 'AbortError'
        ? 'Partage annulé.'
        : 'Partage indisponible. Réessaie ou partage le lien manuellement.');
    }
  }

  dismissWalkReport(id: string): void {
    this.dismissedWalkReports.update((dismissed) => new Set([...dismissed, id]));
  }

  reportCategoryLabel(category: ReportCategory): string {
    const labels: Record<ReportCategory, string> = {
      THEFT: 'Vol signalé',
      SCAM: 'Arnaque signalée',
      HARASSMENT: 'Harcèlement signalé',
      OTHER: 'Incident signalé',
    };
    return labels[category];
  }

  reportDateLabel(date: string): string {
    return new Date(date).toLocaleDateString('fr-FR');
  }

  locateMe(): void {
    if (!navigator.geolocation) {
      this.locationMessage.set('La géolocalisation n’est pas disponible dans ce navigateur. Recherche une ville manuellement.');
      return;
    }
    this.locationMessage.set('Demande de position en cours. La coordonnée n’est pas envoyée à notre API.');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.currentPosition.set([coords.latitude, coords.longitude]);
        this.locationMessage.set('Position utilisée dans ce navigateur seulement; le fond cartographique charge les tuiles de la zone affichée.');
      },
      (error) => this.locationMessage.set(error.code === error.PERMISSION_DENIED
        ? 'Accès à la position refusé. Recherche une ville manuellement.'
        : 'Position indisponible. Réessaie ou recherche une ville manuellement.'),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 30_000 },
    );
  }

  toggleWalking(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
      this.walking.set(false);
      this.currentPosition.set(null);
      this.locationMessage.set('Balade arrêtée. Aucune trace n’a été conservée.');
      return;
    }
    if (!navigator.geolocation) {
      this.locationMessage.set('La géolocalisation n’est pas disponible. Recherche une ville manuellement.');
      return;
    }
    this.walking.set(true);
    this.locationMessage.set('Balade active sur cet appareil. Aucun historique n’est conservé; les signalements récents restent des témoignages, pas une garantie de sécurité.');
    this.watchId = navigator.geolocation.watchPosition(
      ({ coords }) => this.currentPosition.set([coords.latitude, coords.longitude]),
      () => {
        if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
        this.watchId = null;
        this.walking.set(false);
        this.currentPosition.set(null);
        this.locationMessage.set('Position perdue ou accès refusé. La balade est arrêtée.');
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
    window.addEventListener('online', this.updateNetworkStatus);
    window.addEventListener('offline', this.updateNetworkStatus);
    void this.loadCommunes();
    if (this.selectedCity) void this.loadPlaces(this.selectedCity);
  }

  setRegion(regionCode: string): void {
    this.selectedRegion.set(this.regions().some((region) => region.code === regionCode) ? regionCode : '');
    this.city = '';
    this.selectedCity = undefined;
    this.places.set([]);
    this.reports.set([]);
    this.message = this.selectedRegion()
      ? 'Région choisie. Sélectionne ensuite une commune dans la recherche.'
      : 'Recherche une ville ou une commune du Maroc.';
  }

  async onSearch(event: Event, city: string): Promise<void> {
    event.preventDefault();
    if (this.loadingPlaces()) {
      this.message = 'La recherche OpenStreetMap est en cours. Attends son résultat avant d’en lancer une autre.';
      return;
    }
    const query = city.trim();
    if (!query) {
      this.city = '';
      this.selectedCity = undefined;
      this.places.set([]);
      this.reports.set([]);
      this.message = 'Entre le nom d’une ville pour la rechercher.';
      return;
    }

    let result = this.selectedRegion() ? undefined : findMoroccanCity(query);
    if (!result) {
      try {
        result = await this.communesService.findPlace(query, this.selectedRegion());
      } catch {
        this.communeDataError.set('La liste des communes est indisponible ; la recherche libre reste active.');
      }
    }
    if (!result) {
      this.loadingPlaces.set(true);
      this.message = 'Recherche de cette localite au Maroc...';
      try {
        const geocodingQuery = query.replace(/\s+—\s+/g, ', ');
        result = await this.geocoder.findPlace(geocodingQuery);
      } catch {
        this.loadingPlaces.set(false);
        this.message = 'Le service de recherche est momentanement indisponible. Reessaie dans un instant.';
        return;
      }
      this.loadingPlaces.set(false);
    }
    if (!result) {
      this.city = query;
      this.selectedCity = undefined;
      this.places.set([]);
      this.reports.set([]);
      this.message = 'Ville non trouvée dans la liste actuelle. Essaie Rabat, Fès, Marrakech ou une autre grande ville.';
      return;
    }

    this.city = result.name;
    this.selectedCity = result;
    this.places.set([]);
    this.reports.set([]);
    this.message = `Carte centrée sur ${result.name}. Les points représentent des catégories OpenStreetMap, pas des avis de sécurité.`;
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
    this.reportMessage.set('');
    this.reportError.set('');
  }

  cancelReport(): void {
    this.reportPlace.set(null);
    this.reportError.set('');
  }

  async submitReport(event: Event, category: string, description: string, happenedAt: string): Promise<void> {
    event.preventDefault();
    const place = this.reportPlace();
    if (!place?.backendPlaceId || this.reportSaving()) return;
    const happenedAtMs = Date.parse(happenedAt);
    if (!Number.isFinite(happenedAtMs) || happenedAtMs > Date.now() || happenedAtMs < Date.now() - 30 * 24 * 60 * 60 * 1_000) {
      this.reportError.set('Choisis une date comprise dans les 30 derniers jours.');
      return;
    }
    if (!description.trim() || description.trim().length > 500) {
      this.reportError.set('La description doit contenir entre 1 et 500 caracteres.');
      return;
    }
    this.reportSaving.set(true);
    this.reportError.set('');
    try {
      const result = await this.safetyReportService.submit(
        place.backendPlaceId, category as ReportCategory, description, happenedAt);
      this.reportPlace.set(null);
      this.reportMessage.set(result.message);
    } catch (error) {
      this.reportError.set(error instanceof Error ? error.message : 'Le signalement n a pas pu etre envoye.');
    } finally {
      this.reportSaving.set(false);
    }
  }

  private async loadPlaces(city: MoroccanCity, radiusMeters = this.radiusKm() * 1_000): Promise<void> {
    this.loadingPlaces.set(true);
    this.placesError.set('');
    const [osmResult, backendResult, reportResult] = await Promise.allSettled([
      this.placeService.findNearbyPlaces(city, radiusMeters),
      this.backendPlaceService.findNearbyPlaces(city, radiusMeters),
      this.safetyReportService.findPublishedNearby(city, Math.min(radiusMeters * 2, 100_000)),
    ]);

    const osmPlaces = osmResult.status === 'fulfilled' ? osmResult.value : [];
    const backendPlaces = backendResult.status === 'fulfilled' ? backendResult.value : [];
    const publishedReports = reportResult.status === 'fulfilled' ? reportResult.value : [];
    this.reports.set(publishedReports);
    this.reportsMayBeCapped.set(publishedReports.length >= 200);
    this.reportsError.set(reportResult.status === 'rejected'
      ? 'Les signalements publies ne sont pas disponibles pour le moment.'
      : '');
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
      this.placesError.set('Les sources de lieux ne répondent pas pour le moment. Réessaie dans un instant.');
    } else if (osmResult.status === 'rejected' || backendResult.status === 'rejected') {
      this.placesError.set('Une source de lieux est indisponible ; les résultats affichés peuvent être incomplets.');
    }
    this.loadingPlaces.set(false);
  }

  private async loadCommunes(): Promise<void> {
    try {
      this.communes.set(await this.communesService.list());
      this.communeDataError.set('');
    } catch {
      this.communeDataError.set('La liste des communes est indisponible ; tu peux toujours rechercher une localité manuellement.');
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
  private getMessage(): string {
    if (this.selectedCity) {
      return `Carte centrée sur ${this.selectedCity.name}. Les points représentent des catégories OpenStreetMap, pas des avis de sécurité.`;
    }
    return this.city
      ? 'Ville non trouvée dans la liste actuelle. Essaie Rabat, Fès, Marrakech ou une autre grande ville.'
      : 'Recherche locale parmi les principales villes marocaines.';
  }
}
