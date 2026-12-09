import { Component, inject, signal } from '@angular/core';
import { PendingSafetyReport, SafetyReportService } from '../data/safety-report.service';

@Component({
  selector: 'app-moderation-page',
  templateUrl: './moderation-page.html',
  styleUrl: './moderation-page.css',
})
export class ModerationPage {
  private readonly reportService = inject(SafetyReportService);
  readonly moderationKey = signal('');
  readonly authorized = signal(false);
  readonly pendingReports = signal<PendingSafetyReport[]>([]);
  readonly loading = signal(false);
  readonly savingReportId = signal('');
  readonly error = signal('');
  readonly message = signal('');

  async signIn(event: Event, key: string): Promise<void> {
    event.preventDefault();
    if (!key.trim() || this.loading()) return;
    this.moderationKey.set(key.trim());
    this.loading.set(true);
    this.error.set('');
    this.message.set('');
    try {
      this.pendingReports.set(await this.reportService.findPending(this.moderationKey()));
      this.authorized.set(true);
    } catch (error) {
      this.authorized.set(false);
      this.error.set(error instanceof Error ? error.message : 'Accès refusé.');
    } finally {
      this.loading.set(false);
    }
  }

  async refreshPending(): Promise<void> {
    if (!this.authorized() || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      this.pendingReports.set(await this.reportService.findPending(this.moderationKey()));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'La file n a pas pu etre actualisee.');
    } finally {
      this.loading.set(false);
    }
  }

  async decide(report: PendingSafetyReport, status: 'PUBLISHED' | 'REJECTED'): Promise<void> {
    if (this.savingReportId()) return;
    this.savingReportId.set(report.id);
    this.error.set('');
    this.message.set('');
    try {
      await this.reportService.moderate(report.id, this.moderationKey(), status);
      this.pendingReports.update((reports) => reports.filter((item) => item.id !== report.id));
      this.message.set(status === 'PUBLISHED'
        ? 'Signalement publié. Il apparaîtra sur la carte tant qu il reste récent.'
        : 'Signalement refuse et retire de la file de moderation.');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'La decision n a pas pu etre enregistree.');
    } finally {
      this.savingReportId.set('');
    }
  }

  signOut(): void {
    this.moderationKey.set('');
    this.authorized.set(false);
    this.pendingReports.set([]);
    this.error.set('');
    this.message.set('');
  }

  formatDate(value: string): string {
    return new Date(value).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
  }

  mapUrl(report: PendingSafetyReport): string {
    return `https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}#map=17/${report.latitude}/${report.longitude}`;
  }
}
