export interface SchoolMetrics {
  readers: number;
  booksRead: number;
  monthlyReadingHours: number;
}

export interface SchoolPin {
  id: string;
  name: string;
  municipalityId: string;
  municipalityName: string;
  lat: number;
  lng: number;
  metrics: SchoolMetrics;
  createdAt: string;
}

export interface MunicipalityFeatureProperties {
  municipalityId: string;
  municipalityName: string;
  state: string;
}

export interface MunicipalityCatalogItem {
  municipalityId: string;
  municipalityName: string;
}

export interface MunicipalitySummary {
  municipalityId: string;
  municipalityName: string;
  schoolsCount: number;
  totalReaders: number;
  totalBooksRead: number;
  totalReadingHours: number;
}
