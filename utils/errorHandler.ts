/**
 * Transforme une erreur technique brute en un message convivial pour l'utilisateur.
 */
export const getUserFriendlyError = (error: any): string => {
    let rawMessage = "Une erreur inconnue est survenue.";
    
    if (typeof error === 'string') rawMessage = error;
    else if (error instanceof Error) rawMessage = error.message;
    else if (error && typeof error === 'object' && 'message' in error) rawMessage = (error as any).message;
    else if (error && typeof error === 'object') rawMessage = JSON.stringify(error);

    const lowerMsg = rawMessage.toLowerCase();

    // Dictionnaire de traduction contextuelle v3.3.5
    if (lowerMsg.includes('fetch') || lowerMsg.includes('network') || lowerMsg.includes('connection')) {
        return "Impossible de joindre le serveur. Vérifiez votre connexion internet.";
    }
    if (lowerMsg.includes('timeout') || lowerMsg.includes('timed out')) {
        return "Le serveur met trop de temps à répondre. Réessayez plus tard.";
    }
    if (lowerMsg.includes('429') || lowerMsg.includes('quota') || lowerMsg.includes('rate limit')) {
        return "Trop de demandes envoyées. Veuillez patienter quelques instants.";
    }
    if (lowerMsg.includes('no results') || lowerMsg.includes('aucun résultat') || lowerMsg.includes('empty')) {
        return "Aucun résultat récent disponible. Les serveurs officiels sont peut-être en maintenance.";
    }
    if (lowerMsg.includes('proxy') || lowerMsg.includes('invocation')) {
        return "Le relais de données (Proxy) est momentanément saturé. Réessayez dans 30s.";
    }
    if (lowerMsg.includes('supabase') || lowerMsg.includes('postgres')) {
        if (lowerMsg.includes('duplicate')) return "Cette donnée existe déjà dans la base.";
        return "Problème de liaison avec le Cloud Nexus.";
    }
    if (lowerMsg.includes('gemini') || lowerMsg.includes('ai')) {
        return "L'Oracle IA est surchargé. Passage en mode analyse locale.";
    }

    if (rawMessage.length < 60 && !rawMessage.includes('{')) {
        return rawMessage;
    }

    return "Une anomalie structurelle a été détectée. Redémarrez l'infrastructure.";
};
