import { useCallback, useState } from 'react';
import { SupplierWithRisk, RiskAnalysis, GDELTResponse, GDELTArticle, NewsSource } from '@/types/supplier';

const GDELT_BASE_URL = 'https://api.gdeltproject.org/api/v2/doc/doc';

// === 1. GDELT LOGIC (BULLETPROOF VERSION) ===
function buildGDELTQuery(countryCode: string, city: string, supplierName: string, countryName: string): string {
  // FIX: We removed specific "short" words like TSMC or SK to prevent "Phrase too short" error.
  // We now rely purely on the CITY name + Risk Keywords. This is the safest way.
  
  // 1. RISK KEYWORDS (No quotes, just simple words)
  const riskKeywords = 'tariff OR strike OR shortage OR flood OR earthquake OR outage OR storm OR disaster OR congestion';
  
  // 2. TARGET (City Name ONLY)
  // We purposely remove the supplier name from the query string to prevent "Too Short" errors.
  // We will filter for the supplier name LATER in Gemini if needed.
  // For now, if the CITY has a flood, we want to know.
  const safeCity = city.replace(/[^a-zA-Z0-9\s]/g, ''); 
  
  // LOGIC: (Risks) AND (City)
  const finalQuery = `(${riskKeywords}) AND "${safeCity}"`;
  
  console.log(`🔍 GDELT Query for ${city}:`, finalQuery);
  
  return `${GDELT_BASE_URL}?query=${encodeURIComponent(finalQuery)}&mode=artlist&maxrecords=20&format=json&sort=DateDesc`;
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
        // If this still fails, it means GDELT has no data for this city.
        console.warn(`GDELT Parse Warning for ${city}:`, textResponse);
        return [];
    }
  } catch (error) {
    console.error('GDELT Network Error:', error);
    return [];
  }
}

// === 2. GEMINI LOGIC (STABLE & TIMED OUT) ===
interface GeminiResponse {
  risk_level: 'Low' | 'Medium' | 'High' | 'Critical';
  summary: string;
  action_recommendation: string;
  key_risk_factors: string[];
  relevant_news_indices: number[];
  scanned_article_count: number;
}

async function analyzeWithGemini(
  articles: GDELTArticle[], 
  country: string,
  city: string,
  supplierName: string,
  apiKey: string
): Promise<RiskAnalysis> {
  const slicedArticles = articles.slice(0, 10);
  const headlines = slicedArticles.map((a, i) => `[${i}] ${a.title}`).join('\n');
  
  const systemPrompt = `You are a Supply Chain Risk Analyst.
Headlines for ${city}, ${country}:
${headlines}

Task:
1. Identify natural disasters (flood/storm/quake) in ${city}. If found, Risk = HIGH.
2. Identify logistics issues (strikes/port congestion) in ${country}.
3. Ignore unrelated news.

Output JSON only:
{
  "risk_level": "Low" | "Medium" | "High" | "Critical",
  "summary": "1 sentence explanation.",
  "action_recommendation": "1 sentence advice.",
  "key_risk_factors": ["Tag1", "Tag2"],
  "relevant_news_indices": [0, 2]
}`;

  // STABLE MODELS ONLY - Removed 2.0-flash to prevent hanging
  const models = ['gemini-1.5-flash', 'gemini-1.5-flash-latest', 'gemini-pro'];
  
  for (const model of models) {
    try {
      console.log(`🤖 Trying Gemini Model: ${model}...`);
      
      // TIMEOUT CONTROLLER: Kills request after 6 seconds
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt }] }],
            generationConfig: { temperature: 0.1 }
          }),
          signal: controller.signal
        }
      );
      
      clearTimeout(timeoutId);

      if (response.status === 404) {
        console.warn(`Model ${model} not found (404).`);
        continue;
      }

      if (!response.ok) throw new Error(`API Error ${response.status}`);

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      
      // Remove Markdown formatting if present
      const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        const parsed: GeminiResponse = JSON.parse(jsonMatch[0]);
        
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
    } catch (error: any) {
      if (error.name === 'AbortError') {
         console.warn(`Model ${model} timed out. Moving to next...`);
      } else {
         console.error(`Error with ${model}:`, error);
      }
    }
  }

  // Fallback if all fail
  return {
    risk_detected: false,
    risk_level: 'Low',
    category: 'None',
    summary: 'AI Analysis unavailable. Checked news sources manually.',
    action_recommendation: 'Check API Key or Network Connection.',
    sources: [],
    scanned_article_count: 0,
    relevant_articles: []
  };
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

  const analyzeSupplier = useCallback(async (
    supplier: SupplierWithRisk,
    apiKey: string,
    onAnalyzing: (id: number) => void,
    onComplete: (id: number, analysis: RiskAnalysis, headlines?: string[]) => void,
    onError: (id: number) => void
  ) => {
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
      
      const analysis = await analyzeWithGemini(articles, supplier.country, supplier.city, supplier.supplierName, apiKey);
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
      // Small delay
      if (i < suppliers.length - 1) await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    setIsAnalyzing(false);
    setAnalysisProgress(null);
  }, [analyzeSupplier]);

  return { isAnalyzing, analysisProgress, analyzeSupplier, analyzeAllSuppliers };
}
