import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    // Fix: Access environment variables via process.env to avoid 'Cannot find name Deno' error in environments without Deno types
    const supabase = createClient(
      process.env.SUPABASE_URL ?? '',
      process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
    );

    const { predictionId, rating, drawName, actualHits } = await req.json();

    // 1. Enregistrement du feedback structuré
    await supabase.from('prediction_feedback').upsert({
      prediction_id: predictionId,
      rating,
      draw_name: drawName,
      actual_hits: actualHits,
      created_at: new Date().toISOString()
    });

    // 2. Ajustement RLHF (Reinforcement Learning from Human Feedback)
    if (rating === 'Incohérente' || rating === 'Visionnaire') {
      const { data: weightsData } = await supabase
        .from('algo_weights')
        .select('weights')
        .eq('draw_name', drawName)
        .single();

      if (weightsData) {
        const weights = { ...weightsData.weights };
        const learningRate = 0.03;

        if (rating === 'Incohérente') {
          // On réduit l'influence des poids dominants si le verdict est mauvais
          Object.keys(weights).forEach(k => {
            if (weights[k] > 0.15) weights[k] -= learningRate;
            else weights[k] += learningRate / 2;
          });
        } else {
          // On renforce les patterns actuels si le verdict est visionnaire
          Object.keys(weights).forEach(k => {
            if (weights[k] > 0.15) weights[k] += learningRate;
          });
        }

        // Normalisation
        const total = Object.values(weights).reduce((a: any, b: any) => a + b, 0) as number;
        Object.keys(weights).forEach(k => weights[k] = Number((weights[k] / total).toFixed(4)));

        await supabase
          .from('algo_weights')
          .update({ weights: weights, updated_at: new Date().toISOString() })
          .eq('draw_name', drawName);
      }
    }

    return new Response(JSON.stringify({ success: true, message: "Signal RLHF intégré" }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }
});
