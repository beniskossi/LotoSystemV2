// Cron job function to automatically sync lottery results
// Schedule: Every hour at minute 30 (after each draw)
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { Deno } from "https://deno.land/std@0.168.0/io/mod.ts"; // Declaring Deno variable

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

async function fetchLotteryResults(month?: string): Promise<DrawResult[]> {
  const baseUrl = 'https://lotobonheur.ci/api/results';
  
  const response = await fetch(baseUrl + (month ? `?month=${encodeURIComponent(month)}` : ''), {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json',
      'Referer': 'https://lotobonheur.ci/resultats',
    },
  });

  if (!response.ok) {
    throw new Error(`API returned ${response.status}`);
  }

  const data = await response.json();
  if (!data.success) {
    throw new Error('API returned unsuccessful response');
  }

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
        const [, day, month] = match;
        drawDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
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

  return results;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('[Sync] Starting automatic lottery results sync...');

    // Fetch current month's results
    const now = new Date();
    const monthStr = now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    
    const results = await fetchLotteryResults(monthStr);
    console.log(`[Sync] Fetched ${results.length} results from API`);

    if (results.length === 0) {
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'No new results found',
        synced: 0 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Upsert results to database
    const { data, error } = await supabase
      .from('draw_results')
      .upsert(results, { 
        onConflict: 'draw_name,date',
        ignoreDuplicates: false 
      })
      .select();

    if (error) {
      console.error('[Sync] Database error:', error);
      throw error;
    }

    // Log sync activity
    await supabase.from('sync_logs').insert({
      action: 'CRON_SYNC',
      status: 'success',
      details: { synced_count: results.length, month: monthStr }
    });

    console.log(`[Sync] Successfully synced ${results.length} results`);

    return new Response(JSON.stringify({ 
      success: true, 
      synced: results.length,
      month: monthStr,
      timestamp: now.toISOString()
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('[Sync] Error:', error.message);
    
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message 
    }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
});
