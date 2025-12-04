import { useCallback, useState } from 'react';
import { SupplierWithRisk, RiskAnalysis, GDELTResponse, GDELTArticle, NewsSource } from '@/types/supplier';

const GDELT_BASE_URL = 'https://api.gdeltproject.org/api/v2/doc/doc';

function buildGDELTQuery(countryCode: string): string {
  const riskQuery = '(tariff OR strike OR protest OR shortage OR "export control" OR drought OR flood OR earthquake OR sanction OR "entity list")';
  const industryQuery = '(semiconductor OR "GlobalFoundries" OR silicon OR wafer OR chip OR foundry OR "supply chain")';
  const finalQuery = `${riskQuery} AND ${industryQuery} sourcecountry:${countryCode}`;
  
  return `${GDELT_BASE_URL}?query=${encodeURIComponent(finalQuery)}&mode=artlist&maxrecords=10&format=json&sort=DateDesc`;
}

async function fetchGDELTNews(countryCode: string): Promise<GDELTArticle[]> {
  try {
    const url = buildGDELTQuery(countryCode);
    const response = await fetch(url);
    
    if (!response.ok) {
      console.warn('GDELT API error:', response.status);
      return [];
    }
    
    const data: GDELTResponse = await response.json();
    
    if (data.articles && data.articles.length > 0) {
      return data.articles;
    }
    
    return [];
  } catch (error) {
    console.error('GDELT fetch error:', error);
    return [];
  }
}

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
  apiKey: string
): Promise<RiskAnalysis> {
  const headlines = articles.map((a, i) => `[${i}] ${a.title}`).join('\n');
  
  const systemPrompt = `You are a Supply Chain Risk Officer for GlobalFoundries. I will provide a list of news headlines for a supplier in ${country}.
Task: Analyze them for risks to GlobalFoundries' supply chain.
Output: Return a STRICT JSON object with this schema (no markdown, no code blocks):
{
  "risk_level": "Low" | "Medium" | "High" | "Critical",
  "summary": "1 concise sentence explaining the threat.",
  "action_recommendation": "1 sentence advice for procurement.",
  "key_risk_factors": ["list", "of", "keywords"],
  "relevant_news_indices": [0, 2]
}
Critical: If the risk is LOW, return an empty list for relevant_news_indices. If HIGH or CRITICAL, you MUST identify which article indices justify that rating.`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: systemPrompt },
                { text: `Headlines:\n${headlines}` }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 500
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    // Extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed: GeminiResponse = JSON.parse(jsonMatch[0]);
      
      // Map relevant articles to sources
      const sources: NewsSource[] = (parsed.relevant_news_indices || [])
        .filter(i => i >= 0 && i < articles.length)
        .map(i => ({
          title: articles[i].title,
          url: articles[i].url,
          source_name: articles[i].domain,
          published_at: articles[i].seendate
        }));

      const riskDetected = parsed.risk_level !== 'Low';
      
      return {
        risk_detected: riskDetected,
        risk_level: parsed.risk_level,
        category: determineCategory(parsed.key_risk_factors || []),
        summary: parsed.summary,
        action_recommendation: parsed.action_recommendation,
        key_risk_factors: parsed.key_risk_factors || [],
        sources
      };
    }
    
    throw new Error('Invalid Gemini response format');
  } catch (error) {
    console.error('Gemini analysis error:', error);
    return {
      risk_detected: false,
      risk_level: 'Low',
      category: 'None',
      summary: 'Unable to analyze - no significant risks detected in available data.',
      action_recommendation: 'Continue standard monitoring procedures.',
      key_risk_factors: [],
      sources: []
    };
  }
}

function determineCategory(factors: string[]): RiskAnalysis['category'] {
  const factorsLower = factors.map(f => f.toLowerCase()).join(' ');
  
  if (/tariff|sanction|export|entity list|ban|restriction/.test(factorsLower)) return 'Regulatory';
  if (/strike|protest|war|conflict|political|government/.test(factorsLower)) return 'Geopolitical';
  if (/flood|drought|earthquake|storm|typhoon|disaster|climate/.test(factorsLower)) return 'Environmental';
  if (/shortage|delay|port|shipping|logistics|transport/.test(factorsLower)) return 'Logistics';
  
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
      // Fetch GDELT news
      const articles = await fetchGDELTNews(supplier.countryCode);
      const headlines = articles.map(a => a.title);
      
      if (articles.length === 0) {
        // No news found, mark as secure
        onComplete(supplier.id, {
          risk_detected: false,
          risk_level: 'Low',
          category: 'None',
          summary: 'No concerning news found for this region.',
          action_recommendation: 'Maintain standard supply chain monitoring.',
          key_risk_factors: [],
          sources: []
        }, []);
        return;
      }
      
      // Analyze with Gemini
      const analysis = await analyzeWithGemini(articles, supplier.country, apiKey);
      onComplete(supplier.id, analysis, headlines);
    } catch (error) {
      console.error('Analysis error for supplier:', supplier.supplierName, error);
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
      
      // Small delay between requests to avoid rate limiting
      if (i < suppliers.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    
    setIsAnalyzing(false);
    setAnalysisProgress(null);
  }, [analyzeSupplier]);

  return {
    isAnalyzing,
    analysisProgress,
    analyzeSupplier,
    analyzeAllSuppliers
  };
}
