import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AnalyzeRequest {
  headlines: string[];
  city: string;
  country: string;
  supplierName: string;
}

async function callGeminiWithRetry(apiKey: string, systemPrompt: string, userPrompt: string): Promise<Response> {
  const maxRetries = 3;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    if (attempt > 0) {
      const delay = Math.pow(2, attempt) * 1000; // 2s, 4s
      console.log(`⏳ Retry attempt ${attempt + 1} after ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1024 }
        }),
      }
    );

    // If not a rate limit, return immediately
    if (response.status !== 429) {
      return response;
    }

    // On rate limit, log and retry (unless last attempt)
    console.warn(`Rate limited on attempt ${attempt + 1}`);
    if (attempt === maxRetries - 1) {
      return response; // Return the 429 response on final attempt
    }
  }

  throw new Error('Unexpected retry loop exit');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
    if (!GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY is not configured');
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { headlines, city, country }: AnalyzeRequest = await req.json();
    
    console.log(`📊 Analyzing risk for ${city}, ${country} with ${headlines.length} headlines`);

    const systemPrompt = `You are a Supply Chain Risk Analyst. Analyze these news headlines for supply chain risks.`;

    const userPrompt = `Headlines for ${city}, ${country}:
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

    console.log(`🤖 Calling Google Gemini API...`);
    
    const response = await callGeminiWithRetry(GEMINI_API_KEY, systemPrompt, userPrompt);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Gemini API error ${response.status}: ${errorText}`);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          error: 'Rate limit exceeded. Please try again later.',
          success: false,
          analysis: {
            risk_level: 'Low',
            summary: 'Rate limit exceeded. Please try again later.',
            action_recommendation: 'Wait a moment and retry the analysis.',
            key_risk_factors: [],
            relevant_news_indices: []
          }
        }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    console.log(`✅ Got response from Gemini API`);
    
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return new Response(JSON.stringify({ success: true, analysis: parsed }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Failed to parse AI response',
      analysis: {
        risk_level: 'Low',
        summary: 'AI response parsing failed.',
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
    return new Response(JSON.stringify({ 
      error: err.message,
      success: false,
      analysis: {
        risk_level: 'Low',
        summary: 'AI Analysis unavailable. Please try again later.',
        action_recommendation: 'Check backend logs for details.',
        key_risk_factors: [],
        relevant_news_indices: []
      }
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
