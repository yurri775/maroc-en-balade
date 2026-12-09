import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-place-detail-page',
  imports: [RouterLink],
  templateUrl: './place-detail-page.html',
  styleUrl: './place-detail-page.css',
})
export class PlaceDetailPage {
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? 'inconnu';
}
