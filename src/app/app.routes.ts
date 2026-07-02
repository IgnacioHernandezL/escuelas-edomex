import { Routes } from '@angular/router';
import { MapDashboardComponent } from './features/map/pages/map-dashboard/map-dashboard.component';
import { MunicipalityDetailComponent } from './features/municipality/pages/municipality-detail/municipality-detail.component';
import { SchoolDetailComponent } from './features/school/pages/school-detail/school-detail.component';

export const routes: Routes = [
	{
		path: '',
		component: MapDashboardComponent,
		title: 'Mapa escolar EdoMex'
	},
	{
		path: 'municipios/:municipalityId',
		component: MunicipalityDetailComponent,
		title: 'Detalle municipal'
	},
	{
		path: 'escuelas/:schoolId',
		component: SchoolDetailComponent,
		title: 'Ficha de escuela'
	},
	{
		path: '**',
		redirectTo: ''
	}
];
