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

serve(async (req) => {
  // Handle CORS preflight requests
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

    const { headlines, city, country, supplierName }: AnalyzeRequest = await req.json();
    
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

    console.log(`🤖 Calling Google Gemini API directly...`);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: `${systemPrompt}\n\n${userPrompt}` }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024,
          }
        }),
      }
    );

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
    
    // Remove Markdown formatting if present
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return new Response(JSON.stringify({ success: true, analysis: parsed }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fallback if parsing fails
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
