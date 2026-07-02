import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, combineLatest } from 'rxjs';
import { SchoolPin } from '../../../../core/models/map.models';
import { MapDataService } from '../../../../core/services/map-data.service';
import { StatsCardComponent } from '../../../../shared/components/stats-card/stats-card.component';

@Component({
  selector: 'app-school-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, StatsCardComponent],
  templateUrl: './school-detail.component.html',
  styleUrl: './school-detail.component.scss'
})
export class SchoolDetailComponent implements OnInit, OnDestroy {
  private readonly subscription = new Subscription();

  school?: SchoolPin;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly dataService: MapDataService
  ) {}

  ngOnInit(): void {
    this.subscription.add(
      combineLatest([this.route.paramMap, this.dataService.schools$]).subscribe(([params, schools]) => {
        const schoolId = params.get('schoolId') ?? '';
        this.school = schools.find((school) => school.id === schoolId);
      })
    );
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
