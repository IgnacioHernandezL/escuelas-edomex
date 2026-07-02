import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FeatureCollection, Geometry } from 'geojson';
import { BehaviorSubject, Observable, combineLatest, filter, map } from 'rxjs';
import {
  MunicipalityCatalogItem,
  MunicipalityFeatureProperties,
  MunicipalitySummary,
  SchoolPin
} from '../models/map.models';

type MunicipalityGeoJson = FeatureCollection<Geometry, MunicipalityFeatureProperties>;

@Injectable({
  providedIn: 'root'
})
export class MapDataService {
  private readonly storageKey = 'edomex-school-pins-v1';
  private readonly municipalitiesOverrideStorageKey = 'edomex-municipalities-geojson-override-v1';

  private readonly seedSchools: SchoolPin[] = [
    {
      id: 'escuela-neza-1',
      name: 'Primaria Benito Juarez',
      municipalityId: 'nezahualcoyotl',
      municipalityName: 'Nezahualcoyotl',
      lat: 19.4006,
      lng: -99.0148,
      metrics: {
        readers: 278,
        booksRead: 1320,
        monthlyReadingHours: 410
      },
      createdAt: '2026-01-10T00:00:00.000Z'
    },
    {
      id: 'escuela-toluca-1',
      name: 'Secundaria Estado de Mexico',
      municipalityId: 'toluca',
      municipalityName: 'Toluca',
      lat: 19.2879,
      lng: -99.6557,
      metrics: {
        readers: 192,
        booksRead: 886,
        monthlyReadingHours: 268
      },
      createdAt: '2026-02-03T00:00:00.000Z'
    },
    {
      id: 'escuela-ecatepec-1',
      name: 'Bachillerato Valle de Anahuac',
      municipalityId: 'ecatepec-de-morelos',
      municipalityName: 'Ecatepec de Morelos',
      lat: 19.6019,
      lng: -99.0507,
      metrics: {
        readers: 341,
        booksRead: 1654,
        monthlyReadingHours: 512
      },
      createdAt: '2026-01-28T00:00:00.000Z'
    }
  ];

  private readonly schoolsSubject = new BehaviorSubject<SchoolPin[]>(this.loadSchools());
  readonly schools$ = this.schoolsSubject.asObservable();

  private readonly municipalitiesSubject = new BehaviorSubject<MunicipalityGeoJson | null>(null);
  private readonly usingMunicipalityOverrideSubject = new BehaviorSubject<boolean>(false);
  private readonly municipalityLoadFailedSubject = new BehaviorSubject<boolean>(false);

  readonly usingMunicipalityOverride$ = this.usingMunicipalityOverrideSubject.asObservable();
  readonly municipalityLoadFailed$ = this.municipalityLoadFailedSubject.asObservable();

  constructor(private readonly http: HttpClient) {
    this.initializeMunicipalitiesSource();
  }

  getMunicipalitiesGeoJson(): Observable<MunicipalityGeoJson> {
    return this.municipalitiesSubject.asObservable().pipe(
      filter((collection): collection is MunicipalityGeoJson => Boolean(collection))
    );
  }

  setMunicipalitiesGeoJsonOverride(collection: MunicipalityGeoJson): void {
    const normalized = this.normalizeGeoJson(collection);
    localStorage.setItem(this.municipalitiesOverrideStorageKey, JSON.stringify(normalized));
    this.usingMunicipalityOverrideSubject.next(true);
    this.municipalityLoadFailedSubject.next(false);
    this.municipalitiesSubject.next(normalized);
  }

  clearMunicipalitiesGeoJsonOverride(): void {
    localStorage.removeItem(this.municipalitiesOverrideStorageKey);
    this.usingMunicipalityOverrideSubject.next(false);
    this.loadDefaultMunicipalities();
  }

  getMunicipalityCatalog(): Observable<MunicipalityCatalogItem[]> {
    return this.getMunicipalitiesGeoJson().pipe(
      map((collection) =>
        collection.features
          .map((feature) => feature.properties)
          .filter((item): item is MunicipalityFeatureProperties => Boolean(item))
          .map((item) => ({
            municipalityId: item.municipalityId,
            municipalityName: item.municipalityName
          }))
          .sort((a, b) => a.municipalityName.localeCompare(b.municipalityName, 'es'))
      )
    );
  }

  getSchoolById(id: string): SchoolPin | undefined {
    return this.schoolsSubject.value.find((school) => school.id === id);
  }

  addSchool(payload: Omit<SchoolPin, 'id' | 'createdAt'>): SchoolPin {
    const id = this.createSchoolId(payload.name);
    const school: SchoolPin = {
      ...payload,
      id,
      createdAt: new Date().toISOString()
    };

    const updated = [...this.schoolsSubject.value, school];
    this.schoolsSubject.next(updated);
    this.persistSchools(updated);

    return school;
  }

  updateSchool(id: string, payload: Omit<SchoolPin, 'id' | 'createdAt'>): SchoolPin | null {
    const current = this.schoolsSubject.value;
    const index = current.findIndex((school) => school.id === id);

    if (index === -1) {
      return null;
    }

    const updatedSchool: SchoolPin = {
      ...current[index],
      ...payload,
      id,
      createdAt: current[index].createdAt
    };

    const next = [...current];
    next[index] = updatedSchool;
    this.schoolsSubject.next(next);
    this.persistSchools(next);

    return updatedSchool;
  }

  deleteSchool(id: string): void {
    const next = this.schoolsSubject.value.filter((school) => school.id !== id);
    this.schoolsSubject.next(next);
    this.persistSchools(next);
  }

  restoreDemoData(): void {
    const demo = this.seedSchools.map((school) => ({ ...school }));
    this.schoolsSubject.next(demo);
    this.persistSchools(demo);
  }

  getMunicipalitySummary$(municipalityId: string, municipalityName: string): Observable<MunicipalitySummary> {
    return combineLatest([this.schools$]).pipe(
      map(([schools]) => this.buildMunicipalitySummary(municipalityId, municipalityName, schools))
    );
  }

  getSchoolsForMunicipality(municipalityId: string): SchoolPin[] {
    return this.schoolsSubject.value.filter((school) => school.municipalityId === municipalityId);
  }

  private normalizeGeoJson(collection: MunicipalityGeoJson): MunicipalityGeoJson {
    return {
      ...collection,
      features: collection.features.map((feature, index) => {
        const properties = feature.properties ?? {
          municipalityId: `municipio-${index + 1}`,
          municipalityName: `Municipio ${index + 1}`,
          state: 'Estado de Mexico'
        };

        return {
          ...feature,
          properties: {
            municipalityId: properties.municipalityId,
            municipalityName: properties.municipalityName,
            state: properties.state ?? 'Estado de Mexico'
          }
        };
      })
    };
  }

  private initializeMunicipalitiesSource(): void {
    const override = this.loadMunicipalitiesOverride();

    if (override) {
      this.usingMunicipalityOverrideSubject.next(true);
      this.municipalityLoadFailedSubject.next(false);
      this.municipalitiesSubject.next(this.normalizeGeoJson(override));
      return;
    }

    this.loadDefaultMunicipalities();
  }

  private loadDefaultMunicipalities(): void {
    this.http.get<MunicipalityGeoJson>('assets/data/edomex-municipios.geojson').subscribe({
      next: (collection) => {
        this.municipalityLoadFailedSubject.next(false);
        this.municipalitiesSubject.next(this.normalizeGeoJson(collection));
      },
      error: () => {
        this.municipalityLoadFailedSubject.next(true);
      }
    });
  }

  private loadMunicipalitiesOverride(): MunicipalityGeoJson | null {
    const raw = localStorage.getItem(this.municipalitiesOverrideStorageKey);
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as MunicipalityGeoJson;
    } catch {
      localStorage.removeItem(this.municipalitiesOverrideStorageKey);
      return null;
    }
  }

  private loadSchools(): SchoolPin[] {
    const raw = localStorage.getItem(this.storageKey);

    if (!raw) {
      this.persistSchools(this.seedSchools);
      return this.seedSchools;
    }

    try {
      const parsed = JSON.parse(raw) as SchoolPin[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        this.persistSchools(this.seedSchools);
        return this.seedSchools;
      }

      return parsed;
    } catch {
      this.persistSchools(this.seedSchools);
      return this.seedSchools;
    }
  }

  private persistSchools(schools: SchoolPin[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(schools));
  }

  private createSchoolId(name: string): string {
    const slug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    return `${slug || 'escuela'}-${Date.now().toString(36)}`;
  }

  private buildMunicipalitySummary(
    municipalityId: string,
    municipalityName: string,
    schools: SchoolPin[]
  ): MunicipalitySummary {
    const scopedSchools = schools.filter((school) => school.municipalityId === municipalityId);

    return scopedSchools.reduce<MunicipalitySummary>(
      (acc, school) => {
        acc.schoolsCount += 1;
        acc.totalReaders += school.metrics.readers;
        acc.totalBooksRead += school.metrics.booksRead;
        acc.totalReadingHours += school.metrics.monthlyReadingHours;
        return acc;
      },
      {
        municipalityId,
        municipalityName,
        schoolsCount: 0,
        totalReaders: 0,
        totalBooksRead: 0,
        totalReadingHours: 0
      }
    );
  }
}
