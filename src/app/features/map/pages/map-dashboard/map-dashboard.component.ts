import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import * as L from 'leaflet';
import 'leaflet.markercluster';
import { Feature, FeatureCollection, Geometry } from 'geojson';
import { Subscription } from 'rxjs';
import { MunicipalityCatalogItem, MunicipalityFeatureProperties, SchoolPin } from '../../../../core/models/map.models';
import { MapDataService } from '../../../../core/services/map-data.service';
import { StatsCardComponent } from '../../../../shared/components/stats-card/stats-card.component';

type MunicipalityGeoJson = FeatureCollection<Geometry, MunicipalityFeatureProperties>;

@Component({
  selector: 'app-map-dashboard',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StatsCardComponent],
  templateUrl: './map-dashboard.component.html',
  styleUrl: './map-dashboard.component.scss'
})
export class MapDashboardComponent implements AfterViewInit, OnDestroy {
  @ViewChild('mapContainer', { static: true })
  private readonly mapContainer!: ElementRef<HTMLDivElement>;

  private readonly subscription = new Subscription();
  private map?: L.Map;
  private municipalityLayer?: L.GeoJSON;
  private markerLayer?: L.MarkerClusterGroup;
  private municipalityGeoJson?: MunicipalityGeoJson;
  private viewReady = false;

  municipalities: MunicipalityCatalogItem[] = [];
  schools: SchoolPin[] = [];
  selectedSchoolId: string | null = null;
  geoJsonLoadFailed = false;
  usingMunicipalityOverride = false;

  readonly addSchoolForm: FormGroup;

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly dataService: MapDataService,
    private readonly router: Router
  ) {
    this.addSchoolForm = this.formBuilder.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      municipalityId: ['', Validators.required],
      readers: [60, [Validators.required, Validators.min(0)]],
      booksRead: [120, [Validators.required, Validators.min(0)]],
      monthlyReadingHours: [40, [Validators.required, Validators.min(0)]],
      googleMapsInput: [''],
      lat: [19.4326, [Validators.required, Validators.min(-90), Validators.max(90)]],
      lng: [-99.1332, [Validators.required, Validators.min(-180), Validators.max(180)]]
    });
  }

  ngOnInit(): void {
    this.subscription.add(
      this.dataService.getMunicipalitiesGeoJson().subscribe({
        next: (geoJson) => {
          this.geoJsonLoadFailed = false;
          this.municipalityGeoJson = geoJson;
          this.municipalities = geoJson.features
            .map((feature) => feature.properties)
            .filter((item): item is MunicipalityFeatureProperties => Boolean(item))
            .map((item) => ({
              municipalityId: item.municipalityId,
              municipalityName: item.municipalityName
            }))
            .sort((a, b) => a.municipalityName.localeCompare(b.municipalityName, 'es'));

          if (!this.addSchoolForm.value.municipalityId && this.municipalities.length > 0) {
            this.addSchoolForm.patchValue({ municipalityId: this.municipalities[0].municipalityId });
          }

          if (this.map) {
            this.renderMunicipalityLayer();
            this.renderSchoolMarkers();
          } else {
            this.tryInitMap();
          }
        },
        error: () => {
          this.geoJsonLoadFailed = true;
        }
      })
    );

    this.subscription.add(
      this.dataService.usingMunicipalityOverride$.subscribe((usingOverride) => {
        this.usingMunicipalityOverride = usingOverride;
      })
    );

    this.subscription.add(
      this.dataService.municipalityLoadFailed$.subscribe((failed) => {
        this.geoJsonLoadFailed = failed;
      })
    );

    this.subscription.add(
      this.dataService.schools$.subscribe((schools) => {
        this.schools = schools;
        this.renderSchoolMarkers();
      })
    );
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.configureLeafletMarkerAssets();
    this.tryInitMap();
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
    this.map?.remove();
  }

  goToMunicipality(municipalityId: string): void {
    this.router.navigate(['/municipios', municipalityId]);
  }

  focusMunicipality(municipalityId: string): void {
    if (!this.municipalityLayer || !this.map) {
      return;
    }

    this.municipalityLayer.eachLayer((layer) => {
      const candidate = layer as L.Path & { feature?: Feature<Geometry, MunicipalityFeatureProperties> };
      const featureId = candidate.feature?.properties?.municipalityId;
      if (featureId !== municipalityId) {
        return;
      }

      const bounds = (candidate as unknown as L.Polygon).getBounds();
      this.map?.fitBounds(bounds, { padding: [20, 20] });
    });
  }

  parseCoordinatesFromGoogleInput(): void {
    const source = this.addSchoolForm.value.googleMapsInput?.trim() ?? '';
    if (!source) {
      return;
    }

    const parsed = this.extractLatLng(source);
    if (!parsed) {
      return;
    }

    this.addSchoolForm.patchValue({ lat: parsed.lat, lng: parsed.lng });
    this.map?.setView([parsed.lat, parsed.lng], 13);
  }

  addSchoolPin(): void {
    this.parseCoordinatesFromGoogleInput();

    if (this.addSchoolForm.invalid) {
      this.addSchoolForm.markAllAsTouched();
      return;
    }

    const selectedMunicipality = this.municipalities.find(
      (municipality) => municipality.municipalityId === this.addSchoolForm.value.municipalityId
    );

    if (!selectedMunicipality) {
      return;
    }

    const payload = {
      name: this.addSchoolForm.value.name ?? '',
      municipalityId: selectedMunicipality.municipalityId,
      municipalityName: selectedMunicipality.municipalityName,
      lat: this.addSchoolForm.value.lat ?? 0,
      lng: this.addSchoolForm.value.lng ?? 0,
      metrics: {
        readers: this.addSchoolForm.value.readers ?? 0,
        booksRead: this.addSchoolForm.value.booksRead ?? 0,
        monthlyReadingHours: this.addSchoolForm.value.monthlyReadingHours ?? 0
      }
    };

    const saved = this.selectedSchoolId
      ? this.dataService.updateSchool(this.selectedSchoolId, payload)
      : this.dataService.addSchool(payload);

    if (!saved) {
      return;
    }

    this.resetFormToDefaults();

    this.map?.setView([saved.lat, saved.lng], 13);
  }

  startEditSchool(school: SchoolPin): void {
    this.selectedSchoolId = school.id;
    this.addSchoolForm.patchValue({
      name: school.name,
      municipalityId: school.municipalityId,
      readers: school.metrics.readers,
      booksRead: school.metrics.booksRead,
      monthlyReadingHours: school.metrics.monthlyReadingHours,
      lat: school.lat,
      lng: school.lng,
      googleMapsInput: `${school.lat},${school.lng}`
    });
    this.map?.setView([school.lat, school.lng], 13);
  }

  cancelEditSchool(): void {
    this.resetFormToDefaults();
  }

  deleteSchoolPin(id: string): void {
    this.dataService.deleteSchool(id);

    if (this.selectedSchoolId === id) {
      this.resetFormToDefaults();
    }
  }

  restoreDemoData(): void {
    this.dataService.restoreDemoData();
    this.resetFormToDefaults();
  }

  onMunicipalityGeoJsonSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as MunicipalityGeoJson;
        this.dataService.setMunicipalitiesGeoJsonOverride(parsed);
      } catch {
        this.geoJsonLoadFailed = true;
      } finally {
        input.value = '';
      }
    };

    reader.readAsText(file);
  }

  clearMunicipalityGeoJsonOverride(): void {
    this.dataService.clearMunicipalitiesGeoJsonOverride();
  }

  private tryInitMap(): void {
    if (!this.viewReady || !this.municipalityGeoJson || this.map) {
      return;
    }

    this.map = L.map(this.mapContainer.nativeElement, {
      zoomControl: true,
      minZoom: 7,
      maxZoom: 18
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.map);

    this.renderMunicipalityLayer();

    this.map.on('click', (event: L.LeafletMouseEvent) => {
      this.addSchoolForm.patchValue({
        lat: Number(event.latlng.lat.toFixed(6)),
        lng: Number(event.latlng.lng.toFixed(6))
      });
    });

    this.renderSchoolMarkers();
  }

  private renderMunicipalityLayer(): void {
    if (!this.map || !this.municipalityGeoJson) {
      return;
    }

    this.municipalityLayer?.remove();
    this.municipalityLayer = L.geoJSON(this.municipalityGeoJson, {
      style: (feature) => this.getMunicipalityStyle(feature?.properties?.municipalityId ?? ''),
      onEachFeature: (feature, layer) => {
        const municipalityId = feature.properties?.municipalityId ?? '';
        const municipalityName = feature.properties?.municipalityName ?? 'Municipio';

        layer.on('mouseover', () => {
          (layer as L.Path).setStyle({ weight: 2.2, fillOpacity: 0.72 });
        });

        layer.on('mouseout', () => {
          (layer as L.Path).setStyle({ weight: 1.2, fillOpacity: 0.55 });
        });

        layer.on('click', () => {
          this.router.navigate(['/municipios', municipalityId]);
        });

        layer.bindTooltip(municipalityName, {
          sticky: true,
          direction: 'center',
          className: 'municipality-tooltip'
        });
      }
    }).addTo(this.map);

    this.map.fitBounds(this.municipalityLayer.getBounds(), { padding: [20, 20] });
  }

  private resetFormToDefaults(): void {
    this.selectedSchoolId = null;
    this.addSchoolForm.patchValue({
      name: '',
      municipalityId: this.municipalities[0]?.municipalityId ?? '',
      readers: 60,
      booksRead: 120,
      monthlyReadingHours: 40,
      googleMapsInput: '',
      lat: 19.4326,
      lng: -99.1332
    });
  }

  private renderSchoolMarkers(): void {
    if (!this.map) {
      return;
    }

    this.markerLayer?.remove();
    this.markerLayer = L.markerClusterGroup({
      maxClusterRadius: 42,
      showCoverageOnHover: false
    });

    for (const school of this.schools) {
      const marker = L.marker([school.lat, school.lng]);
      marker.bindPopup(`<strong>${school.name}</strong><br/>${school.municipalityName}`);
      marker.on('click', () => {
        this.router.navigate(['/escuelas', school.id]);
      });
      this.markerLayer.addLayer(marker);
    }

    this.markerLayer.addTo(this.map);
  }

  private getMunicipalityStyle(municipalityId: string): L.PathOptions {
    const palette = ['#9fd6c8', '#b7d9f6', '#f7d8a6', '#f6c9c7', '#d7c6f7', '#ccead6', '#fcd8b8'];
    const hash = municipalityId.split('').reduce((acc, current) => acc + current.charCodeAt(0), 0);

    return {
      color: '#5f7a77',
      weight: 1.2,
      fillColor: palette[hash % palette.length],
      fillOpacity: 0.55
    };
  }

  private configureLeafletMarkerAssets(): void {
    const iconDefault = L.icon({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41]
    });

    L.Marker.prototype.options.icon = iconDefault;
  }

  private extractLatLng(rawInput: string): { lat: number; lng: number } | null {
    const normalized = rawInput.trim();

    const matchFromAt = normalized.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (matchFromAt) {
      return {
        lat: Number(matchFromAt[1]),
        lng: Number(matchFromAt[2])
      };
    }

    const matchFrom3d4d = normalized.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (matchFrom3d4d) {
      return {
        lat: Number(matchFrom3d4d[1]),
        lng: Number(matchFrom3d4d[2])
      };
    }

    const pair = normalized.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    if (pair) {
      return {
        lat: Number(pair[1]),
        lng: Number(pair[2])
      };
    }

    return null;
  }
}
