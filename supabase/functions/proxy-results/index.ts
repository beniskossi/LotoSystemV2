// Proxy function to fetch lottery results from external API
// Bypasses CORS restrictions for client-side requests
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const DRAW_SCHEDULE: Record<string, Record<string, string>> = {
  Lundi: { '10:00': 'Reveil', '13:00': 'Etoile', '16:00': 'Akwaba', '18:15': 'Monday Special' },
  Mardi: { '10:00': 'La Matinale', '13:00': 'Emergence', '16:00': 'Sika', '18:15': 'Lucky Tuesday' },
  Mercredi: { '10:00': 'Premiere Heure', '13:00': 'Fortune', '16:00': 'Baraka', '18:15': 'Midweek' },
  Jeudi: { '10:00': 'Kado', '13:00': 'Privilege', '16:00': 'Monni', '18:15': 'Fortune Thursday' },
  Vendredi: { '10:00': 'Cash', '13:00': 'Solution', '16:00': 'Wari', '18:15': 'Friday Bonanza' },
  Samedi: { '10:00': 'Soutra', '13:00': 'Diamant', '16:00': 'Moaye', '18:15': 'National' },
  Dimanche: { '10:00': 'Benediction', '13:00': 'Prestige', '16:00': 'Awale', '18:15': 'Espoir' },
};

interface DrawResult {
  draw_name: string;
  date: string;
  gagnants: number[];
  machine?: number[];
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { month } = await req.json().catch(() => ({}));
    const baseUrl = 'https://lotobonheur.ci/api/results';
    
    console.log(`[Proxy] Fetching results for month: ${month || 'current'}`);

    const response = await fetch(baseUrl + (month ? `?month=${encodeURIComponent(month)}` : ''), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
        'Referer': 'https://lotobonheur.ci/resultats',
      },
    });

    if (!response.ok) {
      throw new Error(`External API returned ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.success) {
      throw new Error('External API returned unsuccessful response');
    }

    // Parse and validate results
    const validDrawNames = new Set<string>();
    Object.values(DRAW_SCHEDULE).forEach((day) => {
      Object.values(day).forEach((drawName) => validDrawNames.add(drawName));
    });

    const results: DrawResult[] = [];

    for (const week of data.drawsResultsWeekly || []) {
      const year = week.startDate?.split('/')[2] || new Date().getFullYear().toString();
      
      for (const dailyResult of week.drawResultsDaily || []) {
        const dateStr = dailyResult.date;
        let drawDate: string;
        
        try {
          const match = dateStr.match(/(\d{1,2})\/(\d{1,2})/);
          if (!match) continue;
          const [, day, monthNum] = match;
          drawDate = `${year}-${monthNum.padStart(2, '0')}-${day.padStart(2, '0')}`;
        } catch {
          continue;
        }

        for (const draw of dailyResult.drawResults?.standardDraws || []) {
          const drawName = draw.drawName;
          if (!validDrawNames.has(drawName) || draw.winningNumbers?.startsWith('.')) {
            continue;
          }

          const winningNumbers = (draw.winningNumbers?.match(/\d+/g) || []).map(Number).slice(0, 5);
          const machineNumbers = (draw.machineNumbers?.match(/\d+/g) || []).map(Number).slice(0, 5);

          if (winningNumbers.length === 5) {
            results.push({
              draw_name: drawName,
              date: drawDate,
              gagnants: winningNumbers,
              machine: machineNumbers.length === 5 ? machineNumbers : undefined,
            });
          }
        }
      }
    }

    console.log(`[Proxy] Parsed ${results.length} valid results`);

    return new Response(JSON.stringify({ 
      success: true, 
      results,
      count: results.length,
      month: month || 'current'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('[Proxy] Error:', error.message);
    
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message,
      results: []
    }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
});
