import { Routes } from '@angular/router';
import { ExplorerPage } from './pages/explorer-page';
import { HomePage } from './pages/home-page';
import { PlaceDetailPage } from './pages/place-detail-page';
import { ModerationPage } from './pages/moderation-page';

export const routes: Routes = [
  { path: '', component: HomePage, title: 'Accueil — Maroc en balade' },
  { path: 'explorer', component: ExplorerPage, title: 'Explorer — Maroc en balade' },
  { path: 'lieu/:id', component: PlaceDetailPage, title: 'Lieu — Maroc en balade' },
  { path: 'moderation', component: ModerationPage, title: 'Moderation - Maroc en balade' },
  { path: '**', redirectTo: '' },
];
