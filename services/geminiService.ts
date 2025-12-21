import type { DrawResult, GeminiReasoning } from "../types";
import { GoogleGenAI, Type } from "@google/genai";

const CACHE_PREFIX = 'nexus_ai_cache_';

const getAiClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Génère une clé de cache unique basée sur l'état du flux
 */
const generateFlowHash = (drawName: string, history: DrawResult[]): string => {
    const signature = history.slice(0, 10).map(h => h.gagnants.join('-')).join('|');
    return `${drawName}_${signature}`;
};

export const analyzeDrawLogic = async (drawName: string, history: DrawResult[]): Promise<GeminiReasoning | null> => {
    const flowHash = generateFlowHash(drawName, history);
    const cached = localStorage.getItem(CACHE_PREFIX + flowHash);
    
    if (cached) {
        console.debug("[Nexus Cache] Restitution de l'analyse sémantique.");
        return JSON.parse(cached);
    }

    try {
        const ai = getAiClient();
        const historyContext = history.slice(0, 20).map(h => 
            `${h.date}: Winners[${h.gagnants.join(',')}] Machine[${h.machine?.join(',') || 'N/A'}]`
        ).join('\n');
        
        const response = await ai.models.generateContent({
            model: 'gemini-3-pro-preview',
            contents: `Effectue une autopsie critique du flux stochastique pour ${drawName}:\n${historyContext}\nDétermine les vecteurs de translocation entre les tirages Machine et Gagnants.`,
            config: {
                systemInstruction: "Tu es le Nexus Cryptographe, expert en synchronicités et analyse de bruit machine. Détecte les échos, les sauts de registre et les zones d'ombre. Réponds exclusivement en JSON valide.",
                thinkingConfig: { thinkingBudget: 3500 }, 
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        logicalAnalysis: { type: Type.STRING },
                        patternType: { type: Type.STRING },
                        nextSequence: { type: Type.STRING },
                        anomalies: { type: Type.ARRAY, items: { type: Type.STRING } },
                        strategicAdvice: { type: Type.STRING },
                        suggestedFocus: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                        intuitionScore: { type: Type.NUMBER }
                    },
                    required: ['logicalAnalysis', 'suggestedFocus', 'intuitionScore']
                }
            }
        });

        const result = JSON.parse(response.text || 'null');
        if (result) {
            localStorage.setItem(CACHE_PREFIX + flowHash, JSON.stringify(result));
            // Nettoyage des vieux caches (garde les 20 derniers)
            const keys = Object.keys(localStorage).filter(k => k.startsWith(CACHE_PREFIX));
            if (keys.length > 20) localStorage.removeItem(keys[0]);
        }
        return result;
    } catch (e) {
        console.warn("Nexus AI Bypass - Transition vers analyse stochastique locale.");
        return null;
    }
};

export const parseResultFromImage = async (imageBase64: string): Promise<Partial<DrawResult> | null> => {
    try {
        const ai = getAiClient();
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: {
                parts: [
                    { inlineData: { mimeType: "image/jpeg", data: imageBase64 } },
                    { text: "Extrait la date DD/MM/YYYY et les numéros gagnants (G) et machine (M)." }
                ]
            },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        date: { type: Type.STRING },
                        gagnants: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                        machine: { type: Type.ARRAY, items: { type: Type.INTEGER } }
                    },
                    required: ["date", "gagnants"]
                }
            }
        });
        return JSON.parse(response.text || '{}');
    } catch (e) { return null; }
};
