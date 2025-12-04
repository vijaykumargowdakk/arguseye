import { SupplierWithRisk } from '@/types/supplier';

export const dummySuppliers: SupplierWithRisk[] = [
  {
    id: 1,
    supplierName: "Siltronic AG",
    city: "Freiberg",
    country: "Germany",
    countryCode: "GM",
    category: "Raw Wafers",
    criticality: "High",
    lat: 50.916,
    lon: 13.333,
    analysisStatus: 'pending'
  },
  {
    id: 2,
    supplierName: "TSMC",
    city: "Hsinchu",
    country: "Taiwan",
    countryCode: "TW",
    category: "Foundry",
    criticality: "Critical",
    lat: 24.813,
    lon: 120.967,
    analysisStatus: 'pending'
  },
  {
    id: 3,
    supplierName: "Samsung Electronics",
    city: "Xi'an",
    country: "China",
    countryCode: "CH",
    category: "Memory",
    criticality: "High",
    lat: 34.341,
    lon: 108.939,
    analysisStatus: 'pending'
  },
  {
    id: 4,
    supplierName: "GlobalFoundries Malta",
    city: "Malta",
    country: "United States",
    countryCode: "US",
    category: "Fab",
    criticality: "Low",
    lat: 42.968,
    lon: -73.795,
    analysisStatus: 'pending'
  },
  {
    id: 5,
    supplierName: "Infineon Technologies",
    city: "Dresden",
    country: "Germany",
    countryCode: "GM",
    category: "Power Semiconductors",
    criticality: "High",
    lat: 51.05,
    lon: 13.737,
    analysisStatus: 'pending'
  },
  {
    id: 6,
    supplierName: "SK Hynix",
    city: "Icheon",
    country: "South Korea",
    countryCode: "KS",
    category: "Memory",
    criticality: "High",
    lat: 37.279,
    lon: 127.443,
    analysisStatus: 'pending'
  }
];
