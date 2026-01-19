// Post-prediction analysis function
// Evaluates prediction accuracy after draw results are available
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { Deno } from "https://deno.land/std@0.168.0/runtime.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface Prediction {
  id: string;
  draw_name: string;
  target_date: string;
  predicted_numbers: number[];
  algo_weights: Record<string, number>;
  confidence: number;
}

interface DrawResult {
  draw_name: string;
  date: string;
  gagnants: number[];
}

function calculateAccuracy(predicted: number[], actual: number[]): {
  exactMatches: number;
  proximityScore: number;
  overallScore: number;
} {
  const exactMatches = predicted.filter(n => actual.includes(n)).length;
  
  // Proximity score: +0.5 for numbers within 1 of actual
  let proximityScore = 0;
  predicted.forEach(p => {
    actual.forEach(a => {
      if (Math.abs(p - a) === 1) proximityScore += 0.5;
    });
  });

  // Overall score: exact matches * 20 + proximity * 5
  const overallScore = (exactMatches * 20) + (proximityScore * 5);

  return { exactMatches, proximityScore, overallScore };
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { predictionId, drawName, date } = await req.json();

    // Fetch the prediction
    let prediction: Prediction | null = null;
    
    if (predictionId) {
      const { data } = await supabase
        .from('predictions')
        .select('*')
        .eq('id', predictionId)
        .single();
      prediction = data;
    } else if (drawName && date) {
      const { data } = await supabase
        .from('predictions')
        .select('*')
        .eq('draw_name', drawName)
        .eq('target_date', date)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
      prediction = data;
    }

    if (!prediction) {
      return new Response(JSON.stringify({ 
        error: 'Prediction not found' 
      }), { 
        status: 404, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    // Fetch the actual result
    const { data: result } = await supabase
      .from('draw_results')
      .select('*')
      .eq('draw_name', prediction.draw_name)
      .eq('date', prediction.target_date)
      .single();

    if (!result) {
      return new Response(JSON.stringify({ 
        error: 'Draw result not yet available',
        prediction
      }), { 
        status: 202, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    // Calculate accuracy
    const accuracy = calculateAccuracy(prediction.predicted_numbers, result.gagnants);

    // Store analysis result
    const analysis = {
      prediction_id: prediction.id,
      draw_name: prediction.draw_name,
      target_date: prediction.target_date,
      predicted_numbers: prediction.predicted_numbers,
      actual_numbers: result.gagnants,
      exact_matches: accuracy.exactMatches,
      proximity_score: accuracy.proximityScore,
      overall_score: accuracy.overallScore,
      algo_weights_used: prediction.algo_weights,
      confidence_at_prediction: prediction.confidence,
      analyzed_at: new Date().toISOString()
    };

    await supabase.from('prediction_analysis').upsert(analysis, {
      onConflict: 'prediction_id'
    });

    // Update algo weights performance tracking
    if (accuracy.exactMatches >= 2) {
      // Good prediction - boost these weights
      await supabase.from('algo_performance').upsert({
        weights_hash: JSON.stringify(prediction.algo_weights),
        total_predictions: 1,
        successful_predictions: 1,
        avg_matches: accuracy.exactMatches,
        last_used: new Date().toISOString()
      }, {
        onConflict: 'weights_hash'
      });
    }

    return new Response(JSON.stringify({
      success: true,
      analysis,
      summary: {
        predicted: prediction.predicted_numbers,
        actual: result.gagnants,
        matches: accuracy.exactMatches,
        score: accuracy.overallScore,
        verdict: accuracy.exactMatches >= 3 ? 'EXCELLENT' : 
                 accuracy.exactMatches >= 2 ? 'GOOD' : 
                 accuracy.exactMatches >= 1 ? 'PARTIAL' : 'MISS'
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('[Analyze] Error:', error.message);
    return new Response(JSON.stringify({ error: error.message }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
});
