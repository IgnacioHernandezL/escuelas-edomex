import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, combineLatest } from 'rxjs';
import { MunicipalityCatalogItem, MunicipalitySummary, SchoolPin } from '../../../../core/models/map.models';
import { MapDataService } from '../../../../core/services/map-data.service';
import { StatsCardComponent } from '../../../../shared/components/stats-card/stats-card.component';

@Component({
  selector: 'app-municipality-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, StatsCardComponent],
  templateUrl: './municipality-detail.component.html',
  styleUrl: './municipality-detail.component.scss'
})
export class MunicipalityDetailComponent implements OnInit, OnDestroy {
  private readonly subscription = new Subscription();

  municipality?: MunicipalityCatalogItem;
  schools: SchoolPin[] = [];
  summary: MunicipalitySummary = {
    municipalityId: '',
    municipalityName: '',
    schoolsCount: 0,
    totalReaders: 0,
    totalBooksRead: 0,
    totalReadingHours: 0
  };

  constructor(
    private readonly route: ActivatedRoute,
    private readonly dataService: MapDataService
  ) {}

  ngOnInit(): void {
    this.subscription.add(
      combineLatest([
        this.route.paramMap,
        this.dataService.getMunicipalityCatalog(),
        this.dataService.schools$
      ]).subscribe(([params, municipalities, schools]) => {
        const municipalityId = params.get('municipalityId') ?? '';
        this.municipality = municipalities.find((item) => item.municipalityId === municipalityId);

        const municipalityName = this.municipality?.municipalityName ?? 'Municipio';
        this.schools = schools.filter((school) => school.municipalityId === municipalityId);

        this.summary = this.schools.reduce<MunicipalitySummary>(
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
      })
    );
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
