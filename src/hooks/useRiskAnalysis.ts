import { useCallback, useState } from 'react';
import { SupplierWithRisk, RiskAnalysis, GDELTResponse, GDELTArticle, NewsSource } from '@/types/supplier';

const GDELT_BASE_URL = 'https://api.gdeltproject.org/api/v2/doc/doc';

function buildGDELTQuery(countryCode: string, city: string, supplierName: string, countryName: string): string {
  // 1. Core Risk Keywords (Broad & robust)
  const riskKeywords = '(tariff OR strike OR protest OR shortage OR drought OR flood OR earthquake OR landslide OR "power outage" OR storm OR typhoon OR evacuation OR "force majeure" OR disaster OR cyclone OR hurricane OR "supply disruption" OR "port congestion")';
  
  // 2. Location & Target (The "Who & Where")
  // Logic: (Risk happened) AND (It involved the City OR The Supplier OR The specific Industry in that Country)
  const targetKeywords = `("${city}" OR "${supplierName}" OR "GlobalFoundries" OR (semiconductor AND "${countryName}"))`;

  // 3. Construct Query
  // REMOVED "sourcecountry" filter to fix the logic error.
  const finalQuery = `${riskKeywords} AND ${targetKeywords}`;
  
  return `${GDELT_BASE_URL}?query=${encodeURIComponent(finalQuery)}&mode=artlist&maxrecords=40&format=json&sort=DateDesc`;
}

async function fetchGDELTNews(countryCode: string, city: string, supplierName: string, countryName: string): Promise<GDELTArticle[]> {
  try {
    const url = buildGDELTQuery(countryCode, city, supplierName, countryName);
    console.log(`🔍 Fetching GDELT for ${city}:`, url);

    const response = await fetch(url);
    
    // SAFETY CHECK: Read response as text first to handle "Your query..." errors
    const textResponse = await response.text();

    try {
        const data: GDELTResponse = JSON.parse(textResponse);
        if (data.articles && data.articles.length > 0) {
            return data.articles;
        }
        return [];
    } catch (e) {
        // If JSON parse fails, it means GDELT sent an error message
        console.warn(`GDELT API Raw Error for ${city}:`, textResponse);
        return [];
    }

  } catch (error) {
    console.error('GDELT fetch error:', error);
    return [];
  }
}

interface RelevantArticle {
  title: string;
  reason: string;
}

interface GeminiResponse {
  risk_level: 'Low' | 'Medium' | 'High' | 'Critical';
  summary: string;
  action_recommendation: string;
  key_risk_factors: string[];
  relevant_news_indices: number[];
  scanned_article_count: number;
  relevant_articles: RelevantArticle[];
}

async function analyzeWithGemini(
  articles: GDELTArticle[], 
  country: string,
  city: string,
  supplierName: string,
  apiKey: string
): Promise<RiskAnalysis> {
  // Limit to top 15 headlines
  const slicedArticles = articles.slice(0, 15);
  const headlines = slicedArticles.map((a, i) => `[${i}] Source: ${a.domain} | Title: ${a.title}`).join('\n');
  
  const systemPrompt = `You are a Supply Chain Intelligence Analyst.
I will provide a list of news headlines for ${supplierName} in ${city}, ${country}.

YOUR MANDATE:
1. **Focus on Location:** If a headline mentions a natural disaster (flood, storm, landslide) in **${city}** or the surrounding region, you MUST flag it as HIGH or CRITICAL risk.
2. **Scan for Logistics:** Look for port strikes, power outages, or road closures in ${country}.
3. **Ignore Noise:** Ignore celebrity news or unrelated politics.

Output STRICT JSON:
{
  "risk_level": "Low" | "Medium" | "High" | "Critical",
  "summary": "Detailed explanation of the risk.",
  "action_recommendation": "Specific advice.",
  "key_risk_factors": ["Tag1", "Tag2"],
  "relevant_news_indices": [index numbers of articles used],
  "scanned_article_count": ${slicedArticles.length},
  "relevant_articles": [
    { "title": "Exact Headline", "reason": "Why this is a risk" }
  ]
}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: systemPrompt }, { text: `Headlines:\n${headlines}` }] }],
          generationConfig: { temperature: 0.1 }
        })
      }
    );

    if (!response.ok) throw new Error(`Gemini API error: ${response.status}`);

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    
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

      // Failsafe: Force High Risk if "Flood" is in the summary
      let riskLevel = parsed.risk_level;
      if (parsed.summary.toLowerCase().includes('flood') || parsed.summary.toLowerCase().includes('disaster')) {
         if (riskLevel === 'Low') riskLevel = 'High';
      }

      return {
        risk_detected: riskLevel !== 'Low',
        risk_level: riskLevel,
        category: determineCategory(parsed.key_risk_factors || []),
        summary: parsed.summary,
        action_recommendation: parsed.action_recommendation,
        key_risk_factors: parsed.key_risk_factors || [],
        sources,
        scanned_article_count: parsed.scanned_article_count || slicedArticles.length,
        relevant_articles: parsed.relevant_articles || []
      };
    }
    throw new Error('Invalid Gemini response');
  } catch (error) {
    console.error('Gemini analysis error:', error);
    return {
      risk_detected: false,
      risk_level: 'Low',
      category: 'None',
      summary: 'Analysis failed or no clear risks identified in data.',
      action_recommendation: 'Check manual sources.',
      key_risk_factors: [],
      sources: [],
      scanned_article_count: 0,
      relevant_articles: []
    };
  }
}

function determineCategory(factors: string[]): RiskAnalysis['category'] {
  const factorsLower = factors.map(f => f.toLowerCase()).join(' ');
  if (/tariff|sanction|export|ban/.test(factorsLower)) return 'Regulatory';
  if (/war|conflict|political/.test(factorsLower)) return 'Geopolitical';
  if (/flood|storm|quake|landslide|disaster/.test(factorsLower)) return 'Environmental';
  if (/port|shipping|logistics/.test(factorsLower)) return 'Logistics';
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
      
      const headlines = articles.map(a => a.title);
      
      if (articles.length === 0) {
        onComplete(supplier.id, {
          risk_detected: false,
          risk_level: 'Low',
          category: 'None',
          summary: `No relevant news found for ${supplier.city}.`,
          action_recommendation: 'Monitor local channels.',
          key_risk_factors: [],
          sources: [],
          scanned_article_count: 0,
          relevant_articles: []
        }, []);
        return;
      }
      
      const analysis = await analyzeWithGemini(articles, supplier.country, supplier.city, supplier.supplierName, apiKey);
      onComplete(supplier.id, analysis, headlines);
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
