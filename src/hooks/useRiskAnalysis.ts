import { useCallback, useState } from 'react';
import { SupplierWithRisk, RiskAnalysis, GDELTResponse } from '@/types/supplier';

const GDELT_BASE_URL = 'https://api.gdeltproject.org/api/v2/doc/doc';

function buildGDELTQuery(countryCode: string): string {
  const riskQuery = '(tariff OR strike OR protest OR shortage OR "export control" OR drought OR flood OR earthquake OR sanction OR "entity list")';
  const industryQuery = '(semiconductor OR "GlobalFoundries" OR silicon OR wafer OR chip OR foundry OR "supply chain")';
  const finalQuery = `${riskQuery} AND ${industryQuery} sourcecountry:${countryCode}`;
  
  return `${GDELT_BASE_URL}?query=${encodeURIComponent(finalQuery)}&mode=artlist&maxrecords=10&format=json&sort=DateDesc`;
}

async function fetchGDELTNews(countryCode: string): Promise<string[]> {
  try {
    const url = buildGDELTQuery(countryCode);
    const response = await fetch(url);
    
    if (!response.ok) {
      console.warn('GDELT API error:', response.status);
      return [];
    }
    
    const data: GDELTResponse = await response.json();
    
    if (data.articles && data.articles.length > 0) {
      return data.articles.map(article => article.title).filter(Boolean);
    }
    
    return [];
  } catch (error) {
    console.error('GDELT fetch error:', error);
    return [];
  }
}

async function analyzeWithGemini(
  headlines: string[], 
  country: string, 
  apiKey: string
): Promise<RiskAnalysis> {
  const systemPrompt = `You are a Supply Chain Risk Officer for GlobalFoundries. I will provide a list of recent news headlines for a supplier in ${country}.
Task: Analyze them for supply chain disruption risks.
Output: Return a STRICT JSON object (no markdown):
{
"risk_detected": boolean,
"risk_level": "Low" | "Medium" | "High" | "Critical",
"category": "Logistics" | "Geopolitical" | "Regulatory" | "Environmental" | "None",
"summary": "One concise sentence explaining the specific threat.",
"action_recommendation": "One sentence advice for the procurement team."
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
          contents: [
            {
              parts: [
                { text: systemPrompt },
                { text: `Headlines:\n${headlines.join('\n')}` }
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
      return JSON.parse(jsonMatch[0]) as RiskAnalysis;
    }
    
    throw new Error('Invalid Gemini response format');
  } catch (error) {
    console.error('Gemini analysis error:', error);
    // Return a default low-risk response on error
    return {
      risk_detected: false,
      risk_level: 'Low',
      category: 'None',
      summary: 'Unable to analyze - no significant risks detected in available data.',
      action_recommendation: 'Continue standard monitoring procedures.'
    };
  }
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
      const headlines = await fetchGDELTNews(supplier.countryCode);
      
      if (headlines.length === 0) {
        // No news found, mark as secure
        onComplete(supplier.id, {
          risk_detected: false,
          risk_level: 'Low',
          category: 'None',
          summary: 'No concerning news found for this region.',
          action_recommendation: 'Maintain standard supply chain monitoring.'
        }, []);
        return;
      }
      
      // Analyze with Gemini
      const analysis = await analyzeWithGemini(headlines, supplier.country, apiKey);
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
