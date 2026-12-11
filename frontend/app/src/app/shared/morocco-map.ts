import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import type { Map as MapLibreMap, Marker as MapLibreMarker } from 'maplibre-gl';
import type { Protocol } from 'pmtiles';
import { MoroccanCity } from '../data/morocco-cities';
import { OsmPlace } from '../data/osm-place';
import { PublishedSafetyReport } from '../data/safety-report.service';

const LOCAL_MAP_URL = '/maps/morocco.pmtiles';
const LOCAL_FONTS_URL = '/map-assets/fonts/{fontstack}/{range}.pbf';
const LOCAL_SPRITE_URL = '/map-assets/sprites/v4/light';

@Component({
  selector: 'app-morocco-map',
  template: `
    <div #mapElement class="map-canvas" role="region" [attr.aria-label]="mapLabel"></div>
    @if (mapUnavailable) {
      <div class="map-package-message" role="status">{{ mapPackageMessage }}</div>
    }
  `,
  styles: [
    ':host { position: relative; display: block; width: 100%; height: 100%; min-height: 260px; }',
    '.map-canvas { width: 100%; height: 100%; min-height: 260px; background: #e8eee8; }',
    '.map-package-message { position: absolute; z-index: 4; inset: auto 16px 16px; max-width: 440px; padding: 11px 14px; border: 1px solid #d7e3d8; border-radius: 12px; background: #fffffff2; color: #355447; box-shadow: 0 5px 18px #173a351c; font: 12px/1.5 sans-serif; }',
  ],
})
export class MoroccoMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() language: 'fr' | 'en' | 'es' | 'ar' = 'fr';
  @Input() selectedCity: MoroccanCity | undefined;
  @Input() places: OsmPlace[] = [];
  @Input() reports: PublishedSafetyReport[] = [];
  @Input() currentPosition: [number, number] | null = null;
  @Input() selectedPlaceId: string | null = null;
  @Output() placeSelected = new EventEmitter<string>();
  @ViewChild('mapElement') private mapElement!: ElementRef<HTMLDivElement>;
  mapUnavailable = false;
  private map?: MapLibreMap;
  private cityMarker?: MapLibreMarker;
  private placeMarkers = new Map<string, MapLibreMarker>();
  private reportMarkers: MapLibreMarker[] = [];
  private userMarker?: MapLibreMarker;
  private mapLibreModule?: typeof import('maplibre-gl');
  private destroyed = false;
  private static pmtilesProtocol?: Protocol;

  get mapLabel(): string {
    const labels = {
      fr: 'Carte vectorielle interactive du Maroc. Utilisez Tab puis Entrée sur un repère pour le sélectionner.',
      en: 'Interactive vector map of Morocco. Use Tab then Enter on a marker to select it.',
      es: 'Mapa vectorial interactivo de Marruecos. Usa Tab y luego Intro en un marcador para seleccionarlo.',
      ar: 'خريطة تفاعلية متجهة للمغرب. استخدم مفتاح التنقل ثم الإدخال لاختيار علامة.',
    };
    return labels[this.language];
  }

  get mapPackageMessage(): string {
    const messages = {
      fr: 'Le fond de carte local n’a pas pu démarrer. Recharge la page ; si le problème persiste, ouvre la console du navigateur.',
      en: 'The local basemap could not start. Reload the page; if the issue persists, check the browser console.',
      es: 'No se pudo iniciar el mapa local. Recarga la página; si el problema continúa, revisa la consola del navegador.',
      ar: 'تعذر تشغيل الخريطة المحلية. أعد تحميل الصفحة، وإذا استمرت المشكلة فتحقق من وحدة تحكم المتصفح.',
    };
    return messages[this.language];
  }

  ngAfterViewInit(): void {
    void this.initializeMap();
  }

  private async initializeMap(): Promise<void> {
    try {
      const archive = await fetch(LOCAL_MAP_URL, {
        headers: { Range: 'bytes=0-16383' },
        signal: AbortSignal.timeout(4_000),
      });
      const archiveAvailable = archive.status === 206
        && !archive.headers.get('content-type')?.includes('text/html');
      await archive.arrayBuffer();
      if (!archiveAvailable) {
        console.error('Local PMTiles archive is unavailable.', {
          url: LOCAL_MAP_URL,
          status: archive.status,
          contentType: archive.headers.get('content-type'),
          contentRange: archive.headers.get('content-range'),
        });
        this.mapUnavailable = true;
        return;
      }

      const [maplibre, pmtiles, basemaps] = await Promise.all([
        import('maplibre-gl'),
        import('pmtiles'),
        import('@protomaps/basemaps'),
      ]);
      if (this.destroyed) return;
      this.mapLibreModule = maplibre;
      maplibre.setWorkerUrl('/assets/maplibre/maplibre-gl-worker.mjs');

      if (!MoroccoMapComponent.pmtilesProtocol) {
        MoroccoMapComponent.pmtilesProtocol = new pmtiles.Protocol();
        maplibre.addProtocol('pmtiles', MoroccoMapComponent.pmtilesProtocol.tile);
      }
      const localArchiveUrl = new URL(LOCAL_MAP_URL, window.location.origin).toString();
      const archiveHandle = new pmtiles.PMTiles(localArchiveUrl);
      MoroccoMapComponent.pmtilesProtocol.add(archiveHandle);

      this.map = new maplibre.Map({
        container: this.mapElement.nativeElement,
        style: {
          version: 8,
          glyphs: LOCAL_FONTS_URL,
          sprite: LOCAL_SPRITE_URL,
          sources: {
            protomaps: {
              type: 'vector',
              url: `pmtiles://${localArchiveUrl}`,
              attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://protomaps.com">Protomaps</a>',
            },
          },
          layers: basemaps.layers('protomaps', basemaps.namedFlavor('light'), { lang: this.styleLanguage() }),
        },
        center: [-6.9, 31.7],
        zoom: 4.5,
        minZoom: 3,
        maxZoom: 18,
        maxBounds: [[-18.5, 19.5], [-0.5, 36.5]],
        renderWorldCopies: false,
        attributionControl: { compact: true },
      });
      this.map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');
      this.map.addControl(new maplibre.ScaleControl({ unit: 'metric' }), 'bottom-left');
      this.map.on('load', () => { this.mapUnavailable = false; });
      this.map.on('error', () => {
        if (!this.map?.loaded()) this.mapUnavailable = true;
      });
      if (this.selectedCity) this.focusCity(this.selectedCity, false);
      else this.showWholeCountry();
      this.showPlaces();
      this.showReports();
      this.showCurrentPosition();
    } catch (error) {
      console.error('Unable to initialize the local Morocco map.', error);
      if (!this.destroyed) this.mapUnavailable = true;
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedCity'] && this.map) {
      if (this.selectedCity) this.focusCity(this.selectedCity, true);
      else this.showWholeCountry();
    }
    if (changes['places'] && this.map) this.showPlaces();
    if (changes['selectedPlaceId'] && this.map) this.focusPlace(this.selectedPlaceId);
    if (changes['language'] && this.map) {
      this.showPlaces();
      this.showReports();
    }
    if (changes['reports'] && this.map) this.showReports();
    if (changes['currentPosition'] && this.map) this.showCurrentPosition();
  }

  private styleLanguage(): 'en' | 'fr' | 'de' | 'es' | 'it' | 'ru' | 'zh' {
    return this.language === 'ar' ? 'fr' : this.language;
  }

  private showCurrentPosition(): void {
    this.userMarker?.remove();
    this.userMarker = undefined;
    if (!this.map || !this.currentPosition) return;
    const pin = this.markerElement('user-map-marker', this.translate('Ta position', 'Your location', 'Tu ubicación', 'موقعك'));
    this.userMarker = new (this.maplibre().Marker)({ element: pin, anchor: 'bottom' })
      .setLngLat(this.toLngLat(this.currentPosition))
      .setPopup(new (this.maplibre().Popup)({ offset: 18 }).setText(this.translate(
        'Ta position · visible uniquement sur cet appareil',
        'Your location · visible only on this device',
        'Tu ubicación · visible solo en este dispositivo',
        'موقعك · ظاهر على هذا الجهاز فقط',
      )))
      .addTo(this.map);
    this.map.panTo(this.toLngLat(this.currentPosition));
  }

  private focusCity(city: MoroccanCity, animate: boolean): void {
    if (!this.map) return;
    const center = this.toLngLat(city.coordinates);
    if (animate) this.map.flyTo({ center, zoom: 12, essential: true });
    else this.map.jumpTo({ center, zoom: 12 });
    this.cityMarker?.remove();
    const pin = this.markerElement('city-map-marker', city.name);
    const popup = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = city.name;
    const note = document.createElement('div');
    note.textContent = this.translate('Ville recherchée · pas un avis de sécurité', 'Searched city · not a safety rating', 'Ciudad buscada · no es una evaluación de seguridad', 'مدينة البحث · ليست تقييماً للسلامة');
    popup.append(title, note);
    this.cityMarker = new (this.maplibre().Marker)({ element: pin, anchor: 'bottom' })
      .setLngLat(center)
      .setPopup(new (this.maplibre().Popup)({ offset: 18 }).setDOMContent(popup))
      .addTo(this.map);
  }

  private showWholeCountry(): void {
    if (!this.map) return;
    this.cityMarker?.remove();
    this.cityMarker = undefined;
    this.removePlaceMarkers();
    this.map.fitBounds([[-17.5, 20.3], [-1.0, 35.9]], {
      padding: 24,
      maxZoom: 5,
      duration: 0,
    });
  }

  private showPlaces(): void {
    if (!this.map) return;
    this.removePlaceMarkers();
    for (const place of this.places) {
      const element = this.markerElement(`place-map-marker ${this.placeColor(place.kind)}`, `${place.name}, ${this.displayCategory(place)}`);
      const marker = new (this.maplibre().Marker)({ element, anchor: 'center' })
        .setLngLat([place.lon, place.lat])
        .setPopup(new (this.maplibre().Popup)({ offset: 18, maxWidth: '300px' }).setDOMContent(this.createPopup(place)))
        .addTo(this.map);
      element.addEventListener('click', () => this.placeSelected.emit(place.id));
      this.placeMarkers.set(place.id, marker);
    }
    this.focusPlace(this.selectedPlaceId);
  }

  private focusPlace(id: string | null): void {
    for (const [placeId, marker] of this.placeMarkers) {
      marker.getElement().classList.toggle('selected', placeId === id);
    }
    if (!this.map || !id) return;
    const marker = this.placeMarkers.get(id);
    if (!marker) return;
    const popup = marker.getPopup();
    if (popup && !popup.isOpen()) popup.addTo(this.map);
    this.map.flyTo({ center: marker.getLngLat(), zoom: Math.max(this.map.getZoom(), 14), essential: true });
  }

  private showReports(): void {
    if (!this.map) return;
    for (const marker of this.reportMarkers) marker.remove();
    this.reportMarkers = [];
    for (const report of this.reports) {
      const element = this.markerElement('report-map-marker', this.translate('Signalement publié', 'Published report', 'Aviso publicado', 'بلاغ منشور'));
      const marker = new (this.maplibre().Marker)({ element, anchor: 'center' })
        .setLngLat([report.longitude, report.latitude])
        .setPopup(new (this.maplibre().Popup)({ offset: 18 }).setDOMContent(this.createReportPopup(report)))
        .addTo(this.map);
      this.reportMarkers.push(marker);
    }
  }

  private createReportPopup(report: PublishedSafetyReport): HTMLElement {
    const popup = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${this.translate('Signalement publié', 'Published report', 'Aviso publicado', 'بلاغ منشور')} · ${this.reportCategoryLabel(report.category)}`;
    const place = document.createElement('div');
    place.textContent = report.placeName;
    const date = document.createElement('div');
    const locale = this.language === 'ar' ? 'ar-MA' : this.language === 'es' ? 'es' : this.language === 'en' ? 'en' : 'fr-FR';
    date.textContent = `${this.translate('Événement signalé le', 'Incident reported on', 'Incidente reportado el', 'تاريخ الواقعة المبلغ عنها')} ${new Date(report.happenedAt).toLocaleDateString(locale)}`;
    const notice = document.createElement('small');
    notice.textContent = this.translate('Témoignage communautaire publié après modération; il ne décrit pas le niveau de risque général de la zone.', 'Community report published after moderation; it does not describe the area’s overall risk level.', 'Testimonio comunitario publicado tras moderación; no describe el nivel de riesgo general de la zona.', 'شهادة مجتمعية نُشرت بعد المراجعة؛ ولا تصف مستوى الخطر العام في المنطقة.');
    popup.append(title, place, date, notice);
    return popup;
  }

  private reportCategoryLabel(category: PublishedSafetyReport['category']): string {
    const labels: Record<PublishedSafetyReport['category'], string> = {
      THEFT: this.translate('vol', 'theft', 'robo', 'سرقة'),
      SCAM: this.translate('arnaque', 'scam', 'estafa', 'احتيال'),
      HARASSMENT: this.translate('harcèlement', 'harassment', 'acoso', 'تحرش'),
      OTHER: this.translate('autre incident', 'other incident', 'otro incidente', 'واقعة أخرى'),
    };
    return labels[category];
  }

  private removePlaceMarkers(): void {
    for (const marker of this.placeMarkers.values()) marker.remove();
    this.placeMarkers.clear();
  }

  private placeColor(kind: OsmPlace['kind']): string {
    if (kind === 'green-space') return 'place-map-marker-green';
    if (kind === 'beach') return 'place-map-marker-beach';
    return 'place-map-marker-visitor';
  }

  private markerElement(className: string, label: string): HTMLButtonElement {
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = `map-marker ${className}`;
    marker.setAttribute('aria-label', label);
    marker.title = label;
    marker.textContent = ' ';
    return marker;
  }

  private createPopup(place: OsmPlace): HTMLElement {
    const popup = document.createElement('div');
    if (place.photo) {
      const photoLink = document.createElement('a');
      photoLink.href = place.photo.sourceUrl;
      photoLink.target = '_blank';
      photoLink.rel = 'noopener noreferrer';
      const image = document.createElement('img');
      image.src = place.photo.thumbnailUrl;
      image.alt = `Photo du lieu ${place.name}`;
      image.loading = 'lazy';
      image.style.cssText = 'display:block;width:220px;max-width:100%;height:130px;object-fit:cover;border-radius:8px;margin-bottom:8px';
      photoLink.append(image);
      popup.append(photoLink);
    }
    const name = document.createElement('strong');
    name.textContent = place.name;
    const category = document.createElement('div');
    category.textContent = `${this.displayCategory(place)} · ${place.sourceLabel}`;
    const note = document.createElement('small');
    note.textContent = this.translate('Catégorie cartographique, pas un avis de sécurité.', 'Map category, not a safety rating.', 'Categoría cartográfica, no es una evaluación de seguridad.', 'فئة على الخريطة وليست تقييماً للسلامة.');
    const link = document.createElement('a');
    link.href = place.sourceUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = this.translate('Voir la fiche OSM', 'View OSM entry', 'Ver ficha OSM', 'عرض سجل OSM');
    popup.append(name, category, note, document.createElement('br'), link);
    if (place.photo) {
      const credit = document.createElement('small');
      credit.textContent = `${place.photo.credit} · ${place.photo.license}`;
      popup.append(document.createElement('br'), credit);
    }
    return popup;
  }

  private displayCategory(place: OsmPlace): string {
    if (place.kind === 'green-space') return this.translate('Parc ou jardin', 'Park or garden', 'Parque o jardín', 'حديقة أو مساحة خضراء');
    if (place.kind === 'beach') return this.translate('Plage', 'Beach', 'Playa', 'شاطئ');
    return this.translate('Culture, hébergements et services', 'Culture, stays and services', 'Cultura, alojamientos y servicios', 'ثقافة وإقامة وخدمات');
  }

  private translate(fr: string, en: string, es: string, ar: string): string {
    return ({ fr, en, es, ar })[this.language];
  }

  private toLngLat([latitude, longitude]: [number, number]): [number, number] {
    return [longitude, latitude];
  }

  private maplibre(): typeof import('maplibre-gl') {
    if (!this.mapLibreModule) throw new Error('MapLibre has not been loaded.');
    return this.mapLibreModule;
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.removePlaceMarkers();
    for (const marker of this.reportMarkers) marker.remove();
    this.cityMarker?.remove();
    this.userMarker?.remove();
    this.map?.remove();
  }
}
