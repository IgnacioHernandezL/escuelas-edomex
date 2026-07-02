import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-stats-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './stats-card.component.html',
  styleUrl: './stats-card.component.scss'
})
export class StatsCardComponent {
  @Input({ required: true }) label = '';
  @Input({ required: true }) value = '';
  @Input() tone: 'teal' | 'orange' | 'blue' | 'mint' = 'teal';
}
