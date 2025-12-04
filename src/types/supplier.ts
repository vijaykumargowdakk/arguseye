export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type RiskCategory = 'Logistics' | 'Geopolitical' | 'Regulatory' | 'Environmental' | 'None';
export type Criticality = 'Low' | 'Medium' | 'High' | 'Critical';
export type AnalysisStatus = 'pending' | 'analyzing' | 'complete' | 'error';

export interface NewsSource {
  title: string;
  url: string;
  source_name: string;
  published_at: string;
}

export interface Supplier {
  id: number;
  supplierName: string;
  city: string;
  country: string;
  countryCode: string;
  category: string;
  criticality: Criticality;
  lat?: number;
  lon?: number;
}

export interface RelevantArticle {
  title: string;
  reason: string;
}

export interface RiskAnalysis {
  risk_detected: boolean;
  risk_level: RiskLevel;
  category: RiskCategory;
  summary: string;
  action_recommendation: string;
  key_risk_factors?: string[];
  sources?: NewsSource[];
  scanned_article_count?: number;
  relevant_articles?: RelevantArticle[];
}

export interface SupplierWithRisk extends Supplier {
  analysisStatus: AnalysisStatus;
  riskAnalysis?: RiskAnalysis;
  newsHeadlines?: string[];
}

export interface GDELTArticle {
  url: string;
  title: string;
  seendate: string;
  domain: string;
  language: string;
  sourcecountry: string;
}

export interface GDELTResponse {
  articles?: GDELTArticle[];
}

export interface CSVRow {
  'Supplier Name': string;
  City: string;
  Country: string;
  'Country Code': string;
  Category: string;
  Criticality: string;
  lat?: string;
  lon?: string;
}
