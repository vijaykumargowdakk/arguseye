import { useState, useCallback } from 'react';
import { SupplierWithRisk, CSVRow, RiskAnalysis } from '@/types/supplier';
import { dummySuppliers } from '@/data/dummySuppliers';
import Papa from 'papaparse';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function geocodeLocation(city: string, country: string): Promise<{ lat: number; lon: number } | null> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)},${encodeURIComponent(country)}&format=json&limit=1`,
      {
        headers: {
          'User-Agent': 'GlobalFoundries_Risk_Dashboard_v1'
        }
      }
    );
    const data = await response.json();
    if (data && data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lon: parseFloat(data[0].lon)
      };
    }
    return null;
  } catch (error) {
    console.error('Geocoding error:', error);
    return null;
  }
}

export function useSuppliers() {
  const [suppliers, setSuppliers] = useState<SupplierWithRisk[]>(dummySuppliers);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);

  const parseCSV = useCallback(async (file: File) => {
    setIsLoading(true);
    setUploadProgress({ current: 0, total: 0 });

    return new Promise<void>((resolve, reject) => {
      Papa.parse<CSVRow>(file, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          const parsedSuppliers: SupplierWithRisk[] = [];
          const rows = results.data;
          setUploadProgress({ current: 0, total: rows.length });

          for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            setUploadProgress({ current: i + 1, total: rows.length });

            let lat = row.lat ? parseFloat(row.lat) : undefined;
            let lon = row.lon ? parseFloat(row.lon) : undefined;

            // If no coordinates, geocode them
            if (!lat || !lon || isNaN(lat) || isNaN(lon)) {
              const coords = await geocodeLocation(row.City, row.Country);
              if (coords) {
                lat = coords.lat;
                lon = coords.lon;
              }
              // Rate limiting - wait 1 second between requests
              if (i < rows.length - 1) {
                await delay(1000);
              }
            }

            parsedSuppliers.push({
              id: i + 1,
              supplierName: row['Supplier Name'] || '',
              city: row.City || '',
              country: row.Country || '',
              countryCode: row['Country Code'] || '',
              category: row.Category || '',
              criticality: (row.Criticality as 'Low' | 'Medium' | 'High' | 'Critical') || 'Medium',
              lat,
              lon,
              analysisStatus: 'pending'
            });
          }

          setSuppliers(parsedSuppliers);
          setUploadProgress(null);
          setIsLoading(false);
          resolve();
        },
        error: (error) => {
          console.error('CSV parsing error:', error);
          setIsLoading(false);
          setUploadProgress(null);
          reject(error);
        }
      });
    });
  }, []);

  const updateSupplierRisk = useCallback((supplierId: number, riskAnalysis: RiskAnalysis, headlines?: string[]) => {
    setSuppliers(prev => prev.map(supplier => 
      supplier.id === supplierId 
        ? { 
            ...supplier, 
            analysisStatus: 'complete' as const, 
            riskAnalysis,
            newsHeadlines: headlines 
          }
        : supplier
    ));
  }, []);

  const setSupplierAnalyzing = useCallback((supplierId: number) => {
    setSuppliers(prev => prev.map(supplier => 
      supplier.id === supplierId 
        ? { ...supplier, analysisStatus: 'analyzing' as const }
        : supplier
    ));
  }, []);

  const setSupplierError = useCallback((supplierId: number) => {
    setSuppliers(prev => prev.map(supplier => 
      supplier.id === supplierId 
        ? { ...supplier, analysisStatus: 'error' as const }
        : supplier
    ));
  }, []);

  const resetSuppliers = useCallback(() => {
    setSuppliers(dummySuppliers);
  }, []);

  return {
    suppliers,
    isLoading,
    uploadProgress,
    parseCSV,
    updateSupplierRisk,
    setSupplierAnalyzing,
    setSupplierError,
    resetSuppliers
  };
}
