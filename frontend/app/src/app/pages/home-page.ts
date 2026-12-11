import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MoroccoMapComponent } from '../shared/morocco-map';

@Component({
  selector: 'app-home-page',
  imports: [MoroccoMapComponent],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
})
export class HomePage {
  private readonly router = inject(Router);
  searchMessage = 'La recherche sera connectée à la carte dans un prochain sprint.';

  onSearch(event: Event, city: string): void {
    event.preventDefault();
    const searchedCity = city.trim();

    if (searchedCity.length === 0) {
      this.searchMessage = 'Entre une ville pour préparer ta recherche.';
      return;
    }

    this.router.navigate(['/explorer'], { queryParams: { ville: searchedCity } });
  }

  explore(city: string): void {
    this.router.navigate(['/explorer'], { queryParams: { ville: city } });
  }
}
