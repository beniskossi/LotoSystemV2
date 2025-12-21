import { jsPDF } from "jspdf";
import type { Prediction } from '../types';

export const generatePredictionPDF = (drawName: string, prediction: Prediction) => {
    const doc = new jsPDF();
    const dateStr = new Date().toLocaleDateString('fr-FR', { dateStyle: 'full' });

    // Header
    doc.setFillColor(79, 70, 229); // Indigo-600
    doc.rect(0, 0, 210, 40, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.text("LotoPro - Rapport de Prédiction", 105, 20, { align: "center" });
    
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text(`Généré le ${dateStr}`, 105, 30, { align: "center" });

    // Info Tirage
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(14);
    doc.text(`Jeu : ${drawName}`, 20, 60);
    
    // Confiance
    doc.setDrawColor(79, 70, 229);
    doc.setFillColor(240, 240, 255);
    doc.roundedRect(140, 50, 50, 20, 3, 3, 'FD');
    doc.setTextColor(79, 70, 229);
    doc.setFontSize(10);
    doc.text("Confiance IA", 165, 58, { align: "center" });
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(`${prediction.confidence}%`, 165, 66, { align: "center" });

    // Numéros
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(14);
    doc.text("Combinaison Suggérée :", 20, 90);

    let x = 30;
    prediction.suggestedNumbers.forEach((num) => {
        doc.setFillColor(79, 70, 229);
        doc.circle(x, 105, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text(num.toString(), x, 107, { align: "center" });
        x += 25;
    });

    // Analyse
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.text("Analyse Stratégique :", 20, 130);
    
    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    const splitAnalysis = doc.splitTextToSize(prediction.analysis, 170);
    doc.text(splitAnalysis, 20, 140);

    // Footer
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text("Ce document est une prédiction statistique. Les jeux de hasard comportent des risques.", 105, 280, { align: "center" });

    doc.save(`LotoPro_Prediction_${drawName}_${Date.now()}.pdf`);
};
