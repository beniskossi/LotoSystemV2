import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { GoogleGenAI, Type } from "@google/genai";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface Payload {
  task?: 'narrative' | 'analyze';
  drawName: string;
  history: any[];
  metrics?: {
    entropy: number;
    chiSquare: number;
    hurst: number;
  };
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const payload: Payload = await req.json();
    const { task, drawName, history, metrics } = payload;

    if (!drawName || !history) throw new Error("Paramètres 'drawName' ou 'history' manquants.");

    // Fix: Use process.env.API_KEY as per GenAI guidelines to resolve Deno global name issue
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    if (task === 'narrative') {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Génère un rapport narratif d'expert pour le jeu de loterie ${drawName}. 
                  Métriques calculées: Entropie=${metrics?.entropy}, Chi²=${metrics?.chiSquare}, Hurst=${metrics?.hurst}. 
                  Historique récent: ${JSON.stringify(history.slice(0, 3))}.`,
        config: {
          systemInstruction: "Tu es l'Oracle de LotoPro, expert en patterns stochastiques et théorie des jeux. Rédige un rapport technique court, froid et extrêmement précis sur la dynamique du flux. Ne sois pas générique. Réponds exclusivement en JSON strict.",
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: "Résumé incisif de la dynamique actuelle" },
              technicalVerdict: { type: Type.STRING, description: "Analyse du régime de jeu (stationnaire, chaotique, persistant)" },
              riskAssessment: { type: Type.STRING, description: "Évaluation de la volatilité et du bruit" },
              confidence: { type: Type.NUMBER, description: "Score de fiabilité du signal oracle (0-100)" }
            },
            required: ['summary', 'technicalVerdict', 'riskAssessment', 'confidence']
          }
        }
      });
      return new Response(response.text, { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Tâche par défaut: Analyse technique profonde
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Analyse critique du flux stochastique pour le jeu ${drawName}. Historique complet: ${JSON.stringify(history)}. Identifie les ruptures de symétrie, les échos de registre et les zones de tension probabiliste.`,
      config: {
        systemInstruction: "Tu es l'expert cryptographe LotoPro. Ton rôle est de décoder les cycles et les anomalies de distribution dans les tirages. Réponds exclusivement en JSON valide.",
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            logicalAnalysis: { type: Type.STRING, description: "Raisonnement logique détaillé" },
            patternType: { type: Type.STRING, description: "Catégorisation du pattern détecté" },
            nextSequence: { type: Type.STRING, description: "Projection de la prochaine phase du cycle" },
            anomalies: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Liste des irrégularités détectées" },
            strategicAdvice: { type: Type.STRING, description: "Conseil tactique pour la sélection" },
            suggestedFocus: { type: Type.ARRAY, items: { type: Type.NUMBER }, description: "Numéros attracteurs isolés" },
            intuitionScore: { type: Type.NUMBER, description: "Indice de certitude de l'IA (0-100)" }
          },
          required: ['logicalAnalysis', 'suggestedFocus', 'intuitionScore']
        }
      }
    });

    return new Response(response.text, { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }
});
