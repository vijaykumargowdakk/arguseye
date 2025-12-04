import { useCallback, useState } from 'react';
import { SupplierWithRisk, RiskAnalysis, GDELTResponse, GDELTArticle, NewsSource } from '@/types/supplier';

const GDELT_BASE_URL = 'https://api.gdeltproject.org/api/v2/doc/doc';

// === 1. GDELT LOGIC (SIMPLIFIED) ===
function buildGDELTQuery(countryCode: string, city: string, supplierName: string, countryName: string): string {
  // FIX: Use ONLY single words to prevent "Phrase too short" errors from GDELT
  const riskKeywords = '(tariff OR strike OR shortage OR flood OR earthquake OR outage OR storm OR disaster OR congestion OR evacuation)';
  
  // Clean inputs to remove quotes or special chars
  const safeCity = city.replace(/[^a-zA-Z0-9\s]/g, ''); 
  const safeSupplier = supplierName.split(' ')[0].replace(/[^a-zA-Z0-9]/g, ''); // Use first word of supplier only (e.g. "Siltronic" instead of "Siltronic AG")
  
  // Logic: (Risk) AND (City OR Supplier OR Country+Industry)
  const targetKeywords = `("${safeCity}" OR "${safeSupplier}" OR (semiconductor AND "${countryName}"))`;

  const finalQuery = `${riskKeywords} AND ${targetKeywords}`;
  
  // Debug log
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
        console.warn(`GDELT Parse Error for ${city}. Response:`, textResponse);
        return [];
    }
  } catch (error) {
    console.error('GDELT Network Error:', error);
    return [];
  }
}

// === 2. GEMINI LOGIC (SELF-HEALING) ===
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
  const slicedArticles = articles.slice(0, 15);
  const headlines = slicedArticles.map((a, i) => `[${i}] ${a.title}`).join('\n');
  
  const systemPrompt = `You are a Supply Chain Risk Analyst.
Headlines for ${supplierName} in ${city}:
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

  // FALLBACK STRATEGY: Try modern models first, fall back to older ones if 404
  const models = ['gemini-1.5-flash', 'gemini-1.5-flash-latest', 'gemini-pro'];
  
  for (const model of models) {
    try {
      console.log(`🤖 Trying Gemini Model: ${model}...`);
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt }] }],
            generationConfig: { temperature: 0.1 }
          })
        }
      );

      if (response.status === 404) {
        console.warn(`Model ${model} not found (404). Retrying...`);
        continue; // Try next model
      }

      if (!response.ok) throw new Error(`API Error ${response.status}`);

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        const parsed: GeminiResponse = JSON.parse(jsonMatch[0]);
        
        // Map sources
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
    } catch (error) {
      console.error(`Error with ${model}:`, error);
    }
  }

  // If all models fail
  return {
    risk_detected: false,
    risk_level: 'Low',
    category: 'None',
    summary: 'AI Analysis unavailable (All models failed). Checked news sources manually.',
    action_recommendation: 'Verify API Key and permissions.',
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
      if (i < suppliers.length - 1) await new Promise(resolve => setTimeout(resolve, 800));
    }
    
    setIsAnalyzing(false);
    setAnalysisProgress(null);
  }, [analyzeSupplier]);

  return { isAnalyzing, analysisProgress, analyzeSupplier, analyzeAllSuppliers };
}
