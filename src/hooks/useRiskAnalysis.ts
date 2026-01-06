import { useCallback, useState } from 'react';
import { SupplierWithRisk, RiskAnalysis, GDELTResponse, GDELTArticle, NewsSource } from '@/types/supplier';
import { supabase } from '@/integrations/supabase/client';

const GDELT_BASE_URL = 'https://api.gdeltproject.org/api/v2/doc/doc';

// === 1. GDELT LOGIC (SMART LENGTH HANDLING) ===
function buildGDELTQuery(countryCode: string, city: string, supplierName: string, countryName: string): string {
  const riskKeywords = 'tariff OR strike OR shortage OR flood OR earthquake OR outage OR storm OR disaster OR congestion';
  const safeCity = city.replace(/[^a-zA-Z0-9\s]/g, ''); 
  
  let targetPart = `"${safeCity}"`;
  
  if (safeCity.length <= 4) {
    targetPart = `"${safeCity}" "${countryName}"`;
  }

  const finalQuery = `(${riskKeywords}) AND ${targetPart}`;
  
  console.log(`🔍 GDELT Query for ${city}:`, finalQuery);
  
  return `${GDELT_BASE_URL}?query=${encodeURIComponent(finalQuery)}&mode=artlist&maxrecords=30&format=json&sort=DateDesc`;
}

async function fetchGDELTNews(countryCode: string, city: string, supplierName: string, countryName: string): Promise<GDELTArticle[]> {
  try {
    const url = buildGDELTQuery(countryCode, city, supplierName, countryName);
    const response = await fetch(url);
    const textResponse = await response.text();

    try {
      const data: GDELTResponse = JSON.parse(textResponse);
      if (data.articles && data.articles.length > 0) {
        return data.articles;
      }
      return [];
    } catch (e) {
      console.warn(`GDELT Parse Warning for ${city}:`, textResponse);
      return [];
    }
  } catch (error) {
    console.error('GDELT Network Error:', error);
    return [];
  }
}

// === 2. GEMINI LOGIC (NOW USING SECURE EDGE FUNCTION) ===
interface GeminiResponse {
  risk_level: 'Low' | 'Medium' | 'High' | 'Critical';
  summary: string;
  action_recommendation: string;
  key_risk_factors: string[];
  relevant_news_indices: number[];
}

async function analyzeWithGemini(
  articles: GDELTArticle[], 
  country: string,
  city: string,
  supplierName: string
): Promise<RiskAnalysis> {
  const slicedArticles = articles.slice(0, 15);
  const headlines = slicedArticles.map(a => a.title);
  
  try {
    console.log(`🤖 Calling secure backend function for ${city}...`);
    
    const { data, error } = await supabase.functions.invoke('analyze-risk', {
      body: { headlines, city, country, supplierName }
    });

    if (error) {
      console.error('Edge function error:', error);
      throw new Error(error.message);
    }

    if (data?.success && data?.analysis) {
      const parsed: GeminiResponse = data.analysis;
      
      const sources: NewsSource[] = (parsed.relevant_news_indices || [])
        .filter(i => i >= 0 && i < slicedArticles.length)
        .map(i => ({
          title: slicedArticles[i].title,
          url: slicedArticles[i].url,
          source_name: slicedArticles[i].domain,
          published_at: slicedArticles[i].seendate
        }));

      return {
        risk_detected: parsed.risk_level !== 'Low',
        risk_level: parsed.risk_level,
        category: determineCategory(parsed.key_risk_factors || []),
        summary: parsed.summary,
        action_recommendation: parsed.action_recommendation,
        key_risk_factors: parsed.key_risk_factors || [],
        sources,
        scanned_article_count: slicedArticles.length,
        relevant_articles: []
      };
    }

    // Handle fallback from edge function
    if (data?.analysis) {
      return {
        risk_detected: false,
        risk_level: data.analysis.risk_level || 'Low',
        category: 'None',
        summary: data.analysis.summary || 'Analysis unavailable.',
        action_recommendation: data.analysis.action_recommendation || 'Try again later.',
        key_risk_factors: [],
        sources: [],
        scanned_article_count: slicedArticles.length,
        relevant_articles: []
      };
    }

    throw new Error('Invalid response from backend');
  } catch (error) {
    console.error('Analysis error:', error);
    return {
      risk_detected: false,
      risk_level: 'Low',
      category: 'None',
      summary: 'AI Analysis Failed. Please try again later.',
      action_recommendation: 'Check backend logs for details.',
      sources: [],
      scanned_article_count: 0,
      relevant_articles: []
    };
  }
}

function determineCategory(factors: string[]): RiskAnalysis['category'] {
  const factorsLower = factors.map(f => f.toLowerCase()).join(' ');
  if (/tariff|sanction|ban/.test(factorsLower)) return 'Regulatory';
  if (/war|political/.test(factorsLower)) return 'Geopolitical';
  if (/flood|storm|quake|disaster/.test(factorsLower)) return 'Environmental';
  if (/port|strike|logistics/.test(factorsLower)) return 'Logistics';
  return 'None';
}

export function useRiskAnalysis() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<{ current: number; total: number } | null>(null);
  const [currentlyAnalyzingId, setCurrentlyAnalyzingId] = useState<number | null>(null);

  const analyzeSupplier = useCallback(async (
    supplier: SupplierWithRisk,
    _apiKey: string, // No longer needed - key is secure on backend
    onAnalyzing: (id: number) => void,
    onComplete: (id: number, analysis: RiskAnalysis, headlines?: string[]) => void,
    onError: (id: number) => void
  ) => {
    setCurrentlyAnalyzingId(supplier.id);
    onAnalyzing(supplier.id);
    try {
      const articles = await fetchGDELTNews(
        supplier.countryCode, 
        supplier.city, 
        supplier.supplierName, 
        supplier.country
      );
      
      if (articles.length === 0) {
        onComplete(supplier.id, {
          risk_detected: false,
          risk_level: 'Low',
          category: 'None',
          summary: `No critical news found for ${supplier.city}.`,
          action_recommendation: 'Monitor local channels.',
          sources: [],
          scanned_article_count: 0,
          relevant_articles: []
        }, []);
        return;
      }
      
      const analysis = await analyzeWithGemini(articles, supplier.country, supplier.city, supplier.supplierName);
      onComplete(supplier.id, analysis, articles.map(a => a.title));
    } catch (error) {
      console.error('Analysis error:', error);
      onError(supplier.id);
    }
  }, []);

  const analyzeAllSuppliers = useCallback(async (
    suppliers: SupplierWithRisk[],
    apiKey: string,
    onAnalyzing: (id: number) => void,
    onComplete: (id: number, analysis: RiskAnalysis, headlines?: string[]) => void,
    onError: (id: number) => void
  ) => {
    setIsAnalyzing(true);
    setAnalysisProgress({ current: 0, total: suppliers.length });
    
    for (let i = 0; i < suppliers.length; i++) {
      setAnalysisProgress({ current: i + 1, total: suppliers.length });
      await analyzeSupplier(suppliers[i], apiKey, onAnalyzing, onComplete, onError);
      if (i < suppliers.length - 1) await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    setIsAnalyzing(false);
    setAnalysisProgress(null);
    setCurrentlyAnalyzingId(null);
  }, [analyzeSupplier]);

  return { isAnalyzing, analysisProgress, currentlyAnalyzingId, analyzeSupplier, analyzeAllSuppliers };
}
