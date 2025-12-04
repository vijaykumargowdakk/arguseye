import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface GeminiRequest {
  headlines: string[];
  city: string;
  country: string;
  supplierName: string;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
    if (!GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY is not configured');
      return new Response(JSON.stringify({ error: 'API key not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { headlines, city, country, supplierName }: GeminiRequest = await req.json();
    
    console.log(`📊 Analyzing risk for ${city}, ${country} with ${headlines.length} headlines`);

    const systemPrompt = `You are a Supply Chain Risk Analyst.
Headlines for ${city}, ${country}:
${headlines.map((h, i) => `[${i}] ${h}`).join('\n')}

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

    const models = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-flash-latest'];
    
    for (const model of models) {
      try {
        console.log(`🤖 Trying Gemini Model: ${model}...`);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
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

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`API Error ${response.status}: ${errorText}`);
          continue;
        }

        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        
        console.log(`✅ Got response from ${model}`);
        
        // Remove Markdown formatting if present
        const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
        
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return new Response(JSON.stringify({ success: true, analysis: parsed }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      } catch (error) {
        const err = error as Error;
        if (err.name === 'AbortError') {
          console.warn(`Model ${model} timed out. Moving to next...`);
        } else {
          console.error(`Error with ${model}:`, err.message);
        }
      }
    }

    // Fallback if all models fail
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'All AI models failed',
      analysis: {
        risk_level: 'Low',
        summary: 'AI Analysis unavailable. Please try again later.',
        action_recommendation: 'Check backend logs for details.',
        key_risk_factors: [],
        relevant_news_indices: []
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    const err = error as Error;
    console.error('Edge function error:', err.message);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
