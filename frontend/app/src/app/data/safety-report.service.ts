import { Injectable } from '@angular/core';
import { MoroccanCity } from './morocco-cities';

export type ReportCategory = 'THEFT' | 'SCAM' | 'HARASSMENT' | 'OTHER';

export interface PublishedSafetyReport {
  id: string;
  placeId: string;
  placeName: string;
  category: ReportCategory;
  happenedAt: string;
  latitude: number;
  longitude: number;
}

export interface PendingSafetyReport {
  id: string;
  placeId: string;
  placeName: string;
  category: ReportCategory;
  description: string;
  happenedAt: string;
  submittedAt: string;
  latitude: number;
  longitude: number;
}

interface SubmitReportResponse {
  id: string;
  status: 'PENDING_REVIEW';
  message: string;
}

const API_URL = 'http://localhost:8080/api/reports';
const NEARBY_TIMEOUT_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class SafetyReportService {
  async findPending(moderationKey: string): Promise<PendingSafetyReport[]> {
    const response = await fetch('http://localhost:8080/api/admin/reports', {
      headers: { 'X-Moderation-Key': moderationKey },
    });
    if (!response.ok) throw new Error(await this.errorMessage(response));
    return (await response.json()) as PendingSafetyReport[];
  }

  async moderate(id: string, moderationKey: string, status: 'PUBLISHED' | 'REJECTED'): Promise<void> {
    const params = new URLSearchParams({ status });
    const response = await fetch(`http://localhost:8080/api/admin/reports/${encodeURIComponent(id)}?${params}`, {
      method: 'PATCH',
      headers: { 'X-Moderation-Key': moderationKey },
    });
    if (!response.ok) throw new Error(await this.errorMessage(response));
  }

  async findPublishedNearby(city: MoroccanCity, radiusMeters: number): Promise<PublishedSafetyReport[]> {
    const [lat, lon] = city.coordinates;
    const params = new URLSearchParams({ lat: String(lat), lon: String(lon), radius: String(radiusMeters) });
    const response = await fetch(`${API_URL}?${params}`, {
      signal: AbortSignal.timeout(NEARBY_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`L'API a repondu avec le code ${response.status}.`);
    return (await response.json()) as PublishedSafetyReport[];
  }

  async submit(placeId: string, category: ReportCategory, description: string, happenedAt: string): Promise<SubmitReportResponse> {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ placeId, category, description, happenedAt: new Date(happenedAt).toISOString() }),
    });
    if (!response.ok) {
      throw new Error(await this.errorMessage(response));
    }
    return (await response.json()) as SubmitReportResponse;
  }

  private async errorMessage(response: Response): Promise<string> {
    const error = (await response.json().catch(() => ({}))) as { error?: string; detail?: string; message?: string };
    return error.error ?? error.detail ?? error.message ?? `L'API a repondu avec le code ${response.status}.`;
  }
}
