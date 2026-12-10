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
import * as L from 'leaflet';
import { MoroccanCity } from '../data/morocco-cities';
import { OsmPlace } from '../data/osm-place';
import { PublishedSafetyReport } from '../data/safety-report.service';

@Component({
  selector: 'app-morocco-map',
  template: '<div #mapElement class="map-canvas" role="region" [attr.aria-label]="mapLabel"></div>',
  styles: [
    ':host { display: block; width: 100%; height: 100%; }',
    '.map-canvas { width: 100%; height: 100%; min-height: 260px; background: #e8eee8; }',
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
  private map?: L.Map;
  private cityMarker?: L.CircleMarker;
  private placeMarkers = new Map<string, L.CircleMarker>();
  private reportMarkers: L.CircleMarker[] = [];
  private userMarker?: L.CircleMarker;

  get mapLabel(): string {
    const labels = {
      fr: 'Carte interactive du Maroc. Utilisez Tab puis Entrée sur un repère pour le sélectionner.',
      en: 'Interactive map of Morocco. Use Tab then Enter on a marker to select it.',
      es: 'Mapa interactivo de Marruecos. Usa Tab y luego Intro en un marcador para seleccionarlo.',
      ar: 'خريطة تفاعلية للمغرب. استخدم مفتاح التنقل ثم الإدخال لاختيار علامة.',
    };
    return labels[this.language];
  }

  ngAfterViewInit(): void {
    this.map = L.map(this.mapElement.nativeElement, {
      zoomControl: false,
      scrollWheelZoom: false,
      minZoom: 4,
      maxZoom: 18,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(this.map);

    L.control.zoom({ position: 'topright' }).addTo(this.map);
    L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(this.map);
    if (this.selectedCity) {
      this.focusCity(this.selectedCity, false);
    } else {
      this.showWholeCountry();
    }

    this.showPlaces();
    this.showReports();
    this.showCurrentPosition();
    window.setTimeout(() => this.map?.invalidateSize(), 100);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedCity'] && this.map) {
      if (this.selectedCity) {
        this.focusCity(this.selectedCity, true);
      } else {
        this.showWholeCountry();
      }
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

  private showCurrentPosition(): void {
    this.userMarker?.remove();
    this.userMarker = undefined;
    if (!this.map || !this.currentPosition) return;
    this.userMarker = L.circleMarker(this.currentPosition, {
      radius: 9, color: '#ffffff', weight: 3, fillColor: '#1469a8', fillOpacity: 1,
    }).bindPopup(this.translate('Ta position · visible uniquement sur cet appareil', 'Your location · visible only on this device', 'Tu ubicación · visible solo en este dispositivo', 'موقعك · ظاهر على هذا الجهاز فقط')).addTo(this.map);
    this.map.panTo(this.currentPosition, { animate: true });
  }

  private focusCity(city: MoroccanCity, animate: boolean): void {
    if (!this.map) return;

    if (animate) {
      this.map.flyTo(city.coordinates, 11, { duration: 0.8 });
    } else {
      this.map.setView(city.coordinates, 11);
    }

    this.cityMarker?.remove();
    this.cityMarker = L.circleMarker(city.coordinates, {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#1474a5',
      fillOpacity: 1,
    })
      .bindPopup(`<strong>${city.name}</strong><br>${this.translate('Ville recherchée · pas un avis de sécurité', 'Searched city · not a safety rating', 'Ciudad buscada · no es una evaluación de seguridad', 'مدينة البحث · ليست تقييماً للسلامة')}`)
      .addTo(this.map);
  }

  private showWholeCountry(): void {
    if (!this.map) return;
    this.cityMarker?.remove();
    this.cityMarker = undefined;
    this.removePlaceMarkers();
    this.map.fitBounds(
      [
        [20.3, -17.5],
        [35.9, -1.0],
      ],
      { padding: [12, 12], maxZoom: 5 },
    );
  }

  private showPlaces(): void {
    if (!this.map) return;
    this.removePlaceMarkers();

    for (const place of this.places) {
      const color = this.placeColor(place.kind);
      const marker = L.circleMarker([place.lat, place.lon], {
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      });
      marker.bindPopup(this.createPopup(place));
      marker.on('click', () => this.placeSelected.emit(place.id));
      marker.addTo(this.map);
      const element = marker.getElement() as unknown as HTMLElement | null;
      if (element) {
        element.setAttribute('tabindex', '0');
        element.setAttribute('role', 'button');
        element.setAttribute('aria-label', `${place.name}, ${this.displayCategory(place)}`);
        element.addEventListener('keydown', (event: KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            marker.openPopup();
            this.placeSelected.emit(place.id);
          }
        });
      }
      this.placeMarkers.set(place.id, marker);
    }
    this.focusPlace(this.selectedPlaceId);
  }

  private focusPlace(id: string | null): void {
    for (const [placeId, marker] of this.placeMarkers) {
      marker.setRadius(placeId === id ? 10 : 7);
      marker.setStyle({ weight: placeId === id ? 4 : 2, color: placeId === id ? '#173a35' : '#ffffff' });
    }
    if (!this.map || !id) return;
    const marker = this.placeMarkers.get(id);
    if (!marker) return;
    marker.openPopup();
    this.map.panTo(marker.getLatLng(), { animate: true });
  }

  private showReports(): void {
    if (!this.map) return;
    for (const marker of this.reportMarkers) marker.remove();
    this.reportMarkers = [];
    for (const report of this.reports) {
      const marker = L.circleMarker([report.latitude, report.longitude], {
        radius: 10,
        color: '#ffffff',
        weight: 3,
        fillColor: '#bd3434',
        fillOpacity: 1,
      });
      marker.bindPopup(this.createReportPopup(report));
      marker.addTo(this.map);
      this.reportMarkers.push(marker);
    }
  }

  private createReportPopup(report: PublishedSafetyReport): HTMLElement {
    const popup = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${this.translate('Signalement publié', 'Published report', 'Aviso publicado', 'بلاغ منشور')} - ${this.reportCategoryLabel(report.category)}`;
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
    if (kind === 'green-space') return '#2b8a4b';
    if (kind === 'beach') return '#087f8c';
    return '#5b62bd';
  }

  private createPopup(place: OsmPlace): HTMLElement {
    const popup = document.createElement('div');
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
    return popup;
  }

  private translate(fr: string, en: string, es: string, ar: string): string {
    return ({ fr, en, es, ar })[this.language];
  }

  private displayCategory(place: OsmPlace): string {
    if (place.kind === 'green-space') return this.translate('Parc ou jardin', 'Park or garden', 'Parque o jardín', 'حديقة أو مساحة خضراء');
    if (place.kind === 'beach') return this.translate('Plage', 'Beach', 'Playa', 'شاطئ');
    return this.translate('Culture, hébergements et services', 'Culture, stays and services', 'Cultura, alojamientos y servicios', 'ثقافة وإقامة وخدمات');
  }

  ngOnDestroy(): void {
    this.removePlaceMarkers();
    for (const marker of this.reportMarkers) marker.remove();
    this.map?.remove();
  }
}
