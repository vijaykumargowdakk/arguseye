import { useCallback, useState } from 'react';
import { SupplierWithRisk, RiskAnalysis, GDELTResponse, GDELTArticle, NewsSource } from '@/types/supplier';

const GDELT_BASE_URL = 'https://api.gdeltproject.org/api/v2/doc/doc';

function buildGDELTQuery(countryCode: string, city: string, supplierName: string, countryName: string): string {
  // 1. OPTIMIZED RISK LIST (Top 9 Critical Keywords)
  // Reduced length to prevent "Query too long" API error while keeping major threats.
  const riskKeywords = '(tariff OR strike OR shortage OR flood OR earthquake OR "power outage" OR storm OR disaster OR "port congestion")';
  
  // 2. TARGETS (Specific & Simple)
  // Logic: Is the article about the CITY? OR the SUPPLIER?
  // We removed the generic "semiconductor" check to reduce noise and query length.
  // We use the Supplier Name and City as the primary anchors.
  const safeCity = city.replace(/"/g, ''); // Remove quotes to prevent syntax errors
  const safeSupplier = supplierName.replace(/"/g, '');
  
  const targetKeywords = `("${safeCity}" OR "${safeSupplier}" OR "GlobalFoundries")`;

  // 3. FINAL QUERY
  // Format: (Bad Things) AND (Specific People/Places)
  const finalQuery = `${riskKeywords} AND ${targetKeywords}`;
  
  // Debug log to verify the query structure
  console.log(`🔍 Generated Query for ${city}:`, finalQuery);
  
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
        console.warn(`GDELT API Parse Error for ${city}. Raw response:`, textResponse);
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
  // Limit to top 10 headlines to save tokens and speed up processing
  const slicedArticles = articles.slice(0, 10);
  const headlines = slicedArticles.map((a, i) => `[${i}] Source: ${a.domain} | Title: ${a.title}`).join('\n');
  
  const systemPrompt = `You are a Supply Chain Intelligence Analyst.
I will provide a list of news headlines for ${supplierName} in ${city}, ${country}.

YOUR MANDATE:
1. **Critical Logic:** If a headline mentions a **Natural Disaster** (flood, storm, quake) in **${city}**, you MUST flag it as HIGH RISK, even if the supplier is not named. Infrastructure damage affects everyone.
2. **Logistics:** Look for strikes or port closures in ${country}.
3. **Filtering:** Ignore minor weather reports or unrelated politics.

Output STRICT JSON:
{
  "risk_level": "Low" | "Medium" | "High" | "Critical",
  "summary": "1-sentence explanation of the risk.",
  "action_recommendation": "1-sentence advice.",
  "key_risk_factors": ["Tag1", "Tag2"],
  "relevant_news_indices": [0, 2],
  "scanned_article_count": ${slicedArticles.length},
  "relevant_articles": [
    { "title": "Headline", "reason": "Why relevant" }
  ]
}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

      // Failsafe: Force High Risk if "Flood" or "Disaster" is in the summary
      let riskLevel = parsed.risk_level;
      if (parsed.summary.toLowerCase().includes('flood') || parsed.summary.toLowerCase().includes('disaster')) {
         if (riskLevel === 'Low' || riskLevel === 'Medium') riskLevel = 'High';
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
      summary: 'No active risks detected in analyzed data.',
      action_recommendation: 'Standard monitoring.',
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
      // Small delay to be gentle on APIs
      if (i < suppliers.length - 1) await new Promise(resolve => setTimeout(resolve, 800));
    }
    
    setIsAnalyzing(false);
    setAnalysisProgress(null);
  }, [analyzeSupplier]);

  return { isAnalyzing, analysisProgress, analyzeSupplier, analyzeAllSuppliers };
}
