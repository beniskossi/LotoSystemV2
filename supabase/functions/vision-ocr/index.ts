import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { GoogleGenAI, Type } from "@google/genai";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { imageBase64 } = await req.json();
    if (!imageBase64) throw new Error("Image manquante.");

    // Fix: Use process.env.API_KEY directly as per GenAI instructions to avoid 'Cannot find name Deno' issue
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: "image/jpeg", data: imageBase64 } },
          { text: "Analyse ce ticket de loterie. Extrait la date au format DD/MM/YYYY, les 5 numéros gagnants et les 5 numéros machine." }
        ]
      },
      config: {
        systemInstruction: "Tu es un extracteur de données OCR haute fidélité pour LotoPro. Ne fournis aucun texte explicatif, réponds uniquement en JSON valide selon le schéma fourni.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            date: { type: Type.STRING, description: "Date extraite du ticket" },
            gagnants: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: "Liste des 5 numéros gagnants" },
            machine: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: "Liste des 5 numéros machine" },
            confidence: { type: Type.NUMBER, description: "Score de certitude de l'extraction (0-100)" }
          },
          required: ["date", "gagnants"]
        }
      }
    });

    return new Response(response.text, { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }
});
