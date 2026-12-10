import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { MoroccanCity } from '../data/morocco-cities';
import { OsmPlace } from '../data/osm-place';
import { PublishedSafetyReport } from '../data/safety-report.service';

@Component({
  selector: 'app-morocco-map',
  template: '<div #mapElement class="map-canvas" role="application" aria-label="Carte interactive du Maroc"></div>',
  styles: [
    ':host { display: block; width: 100%; height: 100%; }',
    '.map-canvas { width: 100%; height: 100%; min-height: 260px; background: #e8eee8; }',
  ],
})
export class MoroccoMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() selectedCity: MoroccanCity | undefined;
  @Input() places: OsmPlace[] = [];
  @Input() reports: PublishedSafetyReport[] = [];
  @Input() currentPosition: [number, number] | null = null;
  @ViewChild('mapElement') private mapElement!: ElementRef<HTMLDivElement>;
  private map?: L.Map;
  private cityMarker?: L.CircleMarker;
  private placeMarkers: L.CircleMarker[] = [];
  private reportMarkers: L.CircleMarker[] = [];
  private userMarker?: L.CircleMarker;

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
    if (changes['reports'] && this.map) this.showReports();
    if (changes['currentPosition'] && this.map) this.showCurrentPosition();
  }

  private showCurrentPosition(): void {
    this.userMarker?.remove();
    this.userMarker = undefined;
    if (!this.map || !this.currentPosition) return;
    this.userMarker = L.circleMarker(this.currentPosition, {
      radius: 9, color: '#ffffff', weight: 3, fillColor: '#1469a8', fillOpacity: 1,
    }).bindPopup('Ta position · visible uniquement sur cet appareil').addTo(this.map);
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
      .bindPopup(`<strong>${city.name}</strong><br>Ville recherchée · pas un avis de sécurité`)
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
      marker.addTo(this.map);
      this.placeMarkers.push(marker);
    }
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
    title.textContent = `Signalement publie - ${this.reportCategoryLabel(report.category)}`;
    const place = document.createElement('div');
    place.textContent = report.placeName;
    const date = document.createElement('div');
    date.textContent = `Evenement signale le ${new Date(report.happenedAt).toLocaleDateString('fr-FR')}`;
    const notice = document.createElement('small');
    notice.textContent = 'Temoignage communautaire publie apres moderation; il ne decrit pas le niveau de risque general de la zone.';
    popup.append(title, place, date, notice);
    return popup;
  }

  private reportCategoryLabel(category: PublishedSafetyReport['category']): string {
    const labels: Record<PublishedSafetyReport['category'], string> = {
      THEFT: 'vol',
      SCAM: 'arnaque',
      HARASSMENT: 'harcelement',
      OTHER: 'autre incident',
    };
    return labels[category];
  }

  private removePlaceMarkers(): void {
    for (const marker of this.placeMarkers) marker.remove();
    this.placeMarkers = [];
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
    category.textContent = `${place.category} · ${place.sourceLabel}`;
    const note = document.createElement('small');
    note.textContent = 'Catégorie cartographique, pas un avis de sécurité.';
    const link = document.createElement('a');
    link.href = place.sourceUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Voir la fiche OSM';
    popup.append(name, category, note, document.createElement('br'), link);
    return popup;
  }

  ngOnDestroy(): void {
    this.removePlaceMarkers();
    for (const marker of this.reportMarkers) marker.remove();
    this.map?.remove();
  }
}
