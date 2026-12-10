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
type ExplorerLanguage = 'fr' | 'en' | 'es' | 'ar';

const EXPLORER_TEXT: Record<ExplorerLanguage, Record<string, string>> = {
  fr: {
    eyebrow: 'Carte participative · Maroc', title: 'Explorer les lieux', intro: 'Choisis une région ou recherche une ville ou commune pour voir les parcs, plages et lieux touristiques répertoriés autour d’elle.',
    region: 'Filtrer par région (facultatif)', allRegions: 'Toutes les régions', city: 'Ville ou commune', loadingCommunes: 'Chargement des 1 503 communes du Maroc…', search: 'Rechercher',
    radius: 'Rayon autour de la localité', locate: '⌖ Où je suis ?', walking: '▶ Je me balade', stopWalking: '■ Arrêter ma balade', help: '! Je suis perdu / mal à l’aise', share: 'Partager ma position', settings: 'Réglages et langue', language: 'Langue de l’interface',
    privacy: 'La position reste sur cet appareil. Le fond cartographique charge les tuiles de la zone affichée.', searchPlace: 'Chercher un lieu ou une catégorie', all: 'Tout', green: 'Espaces verts', visitor: 'Culture, hébergements et services', beach: 'Plages', nearby: 'Lieux à proximité',
    sourceNote: 'Les catégories décrivent les données cartographiques; elles ne signifient pas qu’un lieu est sûr ou recommandé.', selectMap: 'Afficher sur la carte', osmCard: 'Voir la fiche OSM', noCity: 'Recherche une ville pour afficher les lieux répertoriés autour d’elle.',
  },
  en: {
    eyebrow: 'Community map · Morocco', title: 'Explore places', intro: 'Choose a region or search for a city or commune to see nearby parks, beaches and visitor attractions.',
    region: 'Filter by region (optional)', allRegions: 'All regions', city: 'City or commune', loadingCommunes: 'Loading Morocco’s 1,503 communes…', search: 'Search',
    radius: 'Search radius', locate: '⌖ My location', walking: '▶ Start walking', stopWalking: '■ Stop walking', help: '! I need help', share: 'Share my location', settings: 'Settings and language', language: 'Interface language',
    privacy: 'Your location stays on this device. The map provider receives tile requests for the displayed area.', searchPlace: 'Search places or categories', all: 'All', green: 'Parks and gardens', visitor: 'Culture, stays and services', beach: 'Beaches', nearby: 'Nearby places',
    sourceNote: 'Categories describe map data; they do not mean a place is safe or recommended.', selectMap: 'Show on map', osmCard: 'View OSM details', noCity: 'Search for a city to see places listed nearby.',
  },
  es: {
    eyebrow: 'Mapa comunitario · Marruecos', title: 'Explorar lugares', intro: 'Elige una región o busca una ciudad o comuna para ver parques, playas y lugares turísticos cercanos.',
    region: 'Filtrar por región (opcional)', allRegions: 'Todas las regiones', city: 'Ciudad o comuna', loadingCommunes: 'Cargando las 1.503 comunas de Marruecos…', search: 'Buscar',
    radius: 'Radio de búsqueda', locate: '⌖ Mi ubicación', walking: '▶ Empezar paseo', stopWalking: '■ Terminar paseo', help: '! Necesito ayuda', share: 'Compartir ubicación', settings: 'Ajustes e idioma', language: 'Idioma de la interfaz',
    privacy: 'Tu ubicación permanece en este dispositivo. El mapa recibe solicitudes de mosaicos de la zona mostrada.', searchPlace: 'Buscar lugar o categoría', all: 'Todo', green: 'Parques y jardines', visitor: 'Cultura, alojamientos y servicios', beach: 'Playas', nearby: 'Lugares cercanos',
    sourceNote: 'Las categorías describen datos cartográficos; no indican que un lugar sea seguro o recomendado.', selectMap: 'Mostrar en el mapa', osmCard: 'Ver ficha OSM', noCity: 'Busca una ciudad para ver los lugares cercanos.',
  },
  ar: {
    eyebrow: 'خريطة مجتمعية · المغرب', title: 'استكشف الأماكن', intro: 'اختر جهة أو ابحث عن مدينة أو جماعة لرؤية الحدائق والشواطئ والأماكن السياحية القريبة.',
    region: 'تصفية حسب الجهة (اختياري)', allRegions: 'كل الجهات', city: 'المدينة أو الجماعة', loadingCommunes: 'جارٍ تحميل 1503 جماعة في المغرب…', search: 'بحث',
    radius: 'نطاق البحث', locate: '⌖ موقعي', walking: '▶ ابدأ التجول', stopWalking: '■ أوقف التجول', help: '! أحتاج إلى مساعدة', share: 'شارك موقعي', settings: 'الإعدادات واللغة', language: 'لغة الواجهة',
    privacy: 'يبقى موقعك على هذا الجهاز. يتلقى مزود الخريطة طلبات للمربعات المعروضة.', searchPlace: 'ابحث عن مكان أو فئة', all: 'الكل', green: 'حدائق ومساحات خضراء', visitor: 'ثقافة وإقامة وخدمات', beach: 'شواطئ', nearby: 'أماكن قريبة',
    sourceNote: 'تصف الفئات بيانات الخريطة ولا تعني أن المكان آمن أو موصى به.', selectMap: 'اعرض على الخريطة', osmCard: 'عرض تفاصيل OSM', noCity: 'ابحث عن مدينة لعرض الأماكن القريبة.',
  },
};

Object.assign(EXPLORER_TEXT.fr, {
  helpTitle: 'Hébergements et services cartographiés', helpCaveat: 'OpenStreetMap peut être incomplet. Les horaires, l’ouverture, l’accessibilité et la présence actuelle ne sont pas vérifiés. Les distances sont calculées dans ton navigateur.', helpSearchCity: 'Recherche une ville pour charger les hébergements et services de cette zone.', helpOutside: 'Les lieux chargés sont autour de {city} et ne couvrent pas ta position. Recherche une ville correspondant à ta zone.', helpNone: 'Aucun hébergement ou service nommé dans les données chargées. Essaie une autre ville ou consulte les services locaux.', helpWarning: 'Ces repères ne garantissent pas un refuge. Une alerte peut montrer un signalement récemment publié dans le rayon choisi; son absence ne signifie pas qu’aucun incident ne s’est produit.', emergency: 'Urgence immédiate au Maroc', police: 'Police 19', civilProtection: 'Protection civile 15', officialSources: 'Sources officielles vérifiées le 10/12/2026 :', healthMinistry: 'Ministère de la Santé', civilProtectionAgency: 'Direction Générale de la Protection Civile', reportNear: 'À signaler près de {place}', reportTitle: 'Partager un incident récent', reportPrivacy: 'Ton signalement restera privé jusqu’à sa vérification. N’inclus aucune information personnelle.', category: 'Catégorie', theft: 'Vol', scam: 'Arnaque', harassment: 'Harcèlement', otherIncident: 'Autre incident', incidentDate: 'Date de l’incident', description: 'Description factuelle (500 caractères maximum)', cancel: 'Annuler', mapCaption: 'Fond OpenStreetMap · lieux issus des données OSM', legend: 'Légende des catégories de lieux', park: 'Parc ou jardin', attraction: 'Lieu touristique ou culturel', cityPoint: 'Ville recherchée', recentReport: 'Signalement récent publié', mapPlaces: 'Carte et lieux OpenStreetMap',
});
Object.assign(EXPLORER_TEXT.en, {
  helpTitle: 'Mapped stays and services', helpCaveat: 'OpenStreetMap may be incomplete. Opening hours, accessibility and current availability are not verified. Distances are calculated in your browser.', helpSearchCity: 'Search for a city to load stays and services in that area.', helpOutside: 'Loaded places are around {city} and do not cover your location. Search for a nearby city.', helpNone: 'No named stay or service is available in the loaded data. Try another city or contact local services.', helpWarning: 'These map references do not guarantee shelter. An alert may show a recently published report within your selected radius; no alert does not mean no incident occurred.', emergency: 'Emergency in Morocco', police: 'Police 19', civilProtection: 'Civil Protection 15', officialSources: 'Official sources verified on 10/12/2026:', healthMinistry: 'Ministry of Health', civilProtectionAgency: 'Civil Protection Directorate', reportNear: 'Report near {place}', reportTitle: 'Share a recent incident', reportPrivacy: 'Your report stays private until reviewed. Do not include personal information.', category: 'Category', theft: 'Theft', scam: 'Scam', harassment: 'Harassment', otherIncident: 'Other incident', incidentDate: 'Incident date', description: 'Factual description (500 characters maximum)', cancel: 'Cancel', mapCaption: 'OpenStreetMap · places from OSM data', legend: 'Place category legend', park: 'Park or garden', attraction: 'Visitor or cultural place', cityPoint: 'Searched city', recentReport: 'Recent published report', mapPlaces: 'OpenStreetMap and places',
});
Object.assign(EXPLORER_TEXT.es, {
  helpTitle: 'Alojamientos y servicios en el mapa', helpCaveat: 'OpenStreetMap puede estar incompleto. No se verifican horarios, accesibilidad ni disponibilidad actual. Las distancias se calculan en tu navegador.', helpSearchCity: 'Busca una ciudad para cargar alojamientos y servicios de esa zona.', helpOutside: 'Los lugares cargados están cerca de {city} y no cubren tu ubicación.', helpNone: 'No hay alojamientos o servicios con nombre en los datos cargados. Prueba otra ciudad o consulta los servicios locales.', helpWarning: 'Estos puntos no garantizan refugio. Una alerta puede mostrar un aviso reciente dentro del radio elegido; su ausencia no significa que no haya ocurrido un incidente.', emergency: 'Emergencia en Marruecos', police: 'Policía 19', civilProtection: 'Protección Civil 15', officialSources: 'Fuentes oficiales verificadas el 10/12/2026:', healthMinistry: 'Ministerio de Salud', civilProtectionAgency: 'Dirección General de Protección Civil', reportNear: 'Avisar cerca de {place}', reportTitle: 'Compartir un incidente reciente', reportPrivacy: 'Tu aviso será privado hasta su revisión. No incluyas datos personales.', category: 'Categoría', theft: 'Robo', scam: 'Estafa', harassment: 'Acoso', otherIncident: 'Otro incidente', incidentDate: 'Fecha del incidente', description: 'Descripción objetiva (máximo 500 caracteres)', cancel: 'Cancelar', mapCaption: 'OpenStreetMap · lugares de datos OSM', legend: 'Leyenda de categorías', park: 'Parque o jardín', attraction: 'Lugar turístico o cultural', cityPoint: 'Ciudad buscada', recentReport: 'Aviso reciente publicado', mapPlaces: 'Mapa y lugares OpenStreetMap',
});
Object.assign(EXPLORER_TEXT.ar, {
  helpTitle: 'أماكن الإقامة والخدمات على الخريطة', helpCaveat: 'قد تكون بيانات OpenStreetMap غير مكتملة. لم يتم التحقق من ساعات العمل أو سهولة الوصول أو التوفر الحالي. تُحسب المسافات في متصفحك.', helpSearchCity: 'ابحث عن مدينة لتحميل أماكن الإقامة والخدمات في المنطقة.', helpOutside: 'الأماكن المحملة حول {city} ولا تشمل موقعك. ابحث عن مدينة قريبة منك.', helpNone: 'لا تتوفر أماكن إقامة أو خدمات مسماة في البيانات المحملة. جرّب مدينة أخرى أو تواصل مع الخدمات المحلية.', helpWarning: 'هذه نقاط على الخريطة ولا تضمن ملاذاً. قد يظهر بلاغ منشور حديثاً ضمن نطاق البحث؛ وعدم ظهور تنبيه لا يعني عدم وقوع حادث.', emergency: 'حالة طارئة في المغرب', police: 'الشرطة 19', civilProtection: 'الوقاية المدنية 15', officialSources: 'مصادر رسمية تم التحقق منها في 10/12/2026:', healthMinistry: 'وزارة الصحة', civilProtectionAgency: 'المديرية العامة للوقاية المدنية', reportNear: 'الإبلاغ قرب {place}', reportTitle: 'شارك واقعة حديثة', reportPrivacy: 'سيبقى البلاغ خاصاً حتى مراجعته. لا تذكر أي معلومات شخصية.', category: 'الفئة', theft: 'سرقة', scam: 'احتيال', harassment: 'تحرش', otherIncident: 'واقعة أخرى', incidentDate: 'تاريخ الواقعة', description: 'وصف واقعي (500 حرف كحد أقصى)', cancel: 'إلغاء', mapCaption: 'OpenStreetMap · أماكن من بيانات OSM', legend: 'مفتاح فئات الأماكن', park: 'حديقة أو متنزه', attraction: 'مكان سياحي أو ثقافي', cityPoint: 'المدينة المحددة', recentReport: 'بلاغ حديث منشور', mapPlaces: 'الخريطة والأماكن على OpenStreetMap',
});
Object.assign(EXPLORER_TEXT.fr, { reportsUnavailable: 'Les signalements publiés ne sont pas disponibles. Aucune alerte n’est affichée.', alertDisclaimer: 'Ces informations reposent sur des témoignages subjectifs et ne constituent pas une garantie de sécurité. Ce signalement individuel a été publié après modération; il ne décrit pas le niveau de risque général du quartier.', reportCap: 'La source peut limiter les résultats à 200 signalements.', urgentNow: 'Urgence immédiate :' });
Object.assign(EXPLORER_TEXT.en, { reportsUnavailable: 'Published reports are unavailable. No alert is shown.', alertDisclaimer: 'This information is based on subjective accounts and is not a safety guarantee. This individual report was moderated; it does not describe the area’s overall risk level.', reportCap: 'The source may limit results to 200 reports.', urgentNow: 'Emergency:' });
Object.assign(EXPLORER_TEXT.es, { reportsUnavailable: 'Los avisos publicados no están disponibles. No se muestra ninguna alerta.', alertDisclaimer: 'Esta información se basa en testimonios subjetivos y no garantiza la seguridad. Este aviso individual fue moderado; no describe el nivel de riesgo general de la zona.', reportCap: 'La fuente puede limitar los resultados a 200 avisos.', urgentNow: 'Emergencia:' });
Object.assign(EXPLORER_TEXT.ar, { reportsUnavailable: 'البلاغات المنشورة غير متاحة. لا يظهر أي تنبيه.', alertDisclaimer: 'تستند هذه المعلومات إلى شهادات شخصية ولا تضمن السلامة. تمت مراجعة هذا البلاغ الفردي؛ ولا يصف مستوى الخطر العام في المنطقة.', reportCap: 'قد يحد المصدر النتائج إلى 200 بلاغ.', urgentNow: 'حالة طارئة:' });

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

  selectPlace(id: string): void {
    this.selectedPlaceId.set(id);
  }

  t(key: string): string {
    return EXPLORER_TEXT[this.language()][key] ?? EXPLORER_TEXT.fr[key] ?? key;
  }

  tWith(key: string, value: string): string {
    return this.t(key).replace('{place}', value).replace('{city}', value);
  }

  setLanguage(value: string): void {
    if (!['fr', 'en', 'es', 'ar'].includes(value)) return;
    this.language.set(value as ExplorerLanguage);
    try { localStorage.setItem('maroc-en-balade:language', value); } catch { /* preference is optional */ }
  }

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
