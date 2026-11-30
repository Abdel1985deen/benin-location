import { jsPDF } from "jspdf";

export type Contrat = {
  id: string;
  type: string;
  bien_titre: string;
  commune: string | null;
  client_nom: string | null;
  client_tel: string | null;
  proprietaire_nom: string | null;
  loyer_fcfa: number;
  impot_taux: number;
  impot_fcfa: number;
  duree_mois: number;
  jour_paiement: number;
  date_debut: string;
  paiement_ref: string | null;
};

const fcfa = (n: number) => Math.round(n).toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ") + " FCFA";
const dateFr = (d: Date) => d.toLocaleDateString("fr-FR");
const NOTE = "Document genere automatiquement par la plateforme ALLOCA BENIN IMMO. Modele a faire valider avant tout usage officiel.";

function entete(doc: jsPDF, titre: string) {
  doc.setFontSize(16);
  doc.text("ALLOCA BENIN IMMO", 20, 20);
  doc.setFontSize(13);
  doc.text(titre, 20, 32);
  doc.setFontSize(11);
}

function ecrire(doc: jsPDF, lignes: string[], debut = 46) {
  let y = debut;
  for (const l of lignes) {
    const parts = doc.splitTextToSize(l, 170) as string[];
    if (y + parts.length * 6 > 280) {
      doc.addPage();
      y = 20;
    }
    doc.text(parts, 20, y);
    y += parts.length * 6 + 3;
  }
}

function parties(c: Contrat) {
  return [
    "Bien : " + c.bien_titre + (c.commune ? " (" + c.commune + ")" : ""),
    "Proprietaire : " + (c.proprietaire_nom ?? "non renseigne"),
    "Client : " + (c.client_nom ?? "non renseigne") + (c.client_tel ? " - " + c.client_tel : ""),
  ];
}

export function declarationMairie(c: Contrat) {
  const doc = new jsPDF();
  entete(doc, c.type === "terrain" ? "Declaration d'acquisition a la mairie" : "Declaration de location a la mairie");
  ecrire(doc, [
    "Date : " + dateFr(new Date(c.date_debut + "T00:00:00")),
    ...parties(c),
    c.type === "terrain" ? "Prix : " + fcfa(c.loyer_fcfa) : "Loyer mensuel : " + fcfa(c.loyer_fcfa) + " pour " + c.duree_mois + " mois.",
    "Reference de paiement : " + (c.paiement_ref ?? "-"),
    "Nous declarons a la mairie la conclusion de cette operation entre les parties ci-dessus.",
    NOTE,
  ]);
  doc.save("declaration-mairie.pdf");
}

export function contratPdf(c: Contrat) {
  const doc = new jsPDF();
  const vente = c.type === "terrain";
  entete(doc, vente ? "Contrat d'acquisition de terrain" : "Contrat de location");
  ecrire(doc, [
    ...parties(c),
    vente
      ? "Prix convenu : " + fcfa(c.loyer_fcfa) + "."
      : "Loyer mensuel : " + fcfa(c.loyer_fcfa) + ", payable le " + c.jour_paiement + " de chaque mois pendant " + c.duree_mois + " mois, a compter du " + dateFr(new Date(c.date_debut + "T00:00:00")) + ".",
    vente ? "" : "Impot estime (" + c.impot_taux + " %, estimation a confirmer) : " + fcfa(c.impot_fcfa) + " par mois, preleve pour le Tresor public.",
    "Reference de paiement : " + (c.paiement_ref ?? "-"),
    "Le client et le proprietaire s'engagent a respecter les conditions convenues sur la plateforme.",
    "Signature du proprietaire : ____________________",
    "Signature du client : ____________________",
    NOTE,
  ].filter((l) => l !== ""));
  doc.save("contrat.pdf");
}

export function calendrierPdf(c: Contrat) {
  const doc = new jsPDF();
  entete(doc, "Calendrier des paiements mensuels");
  const debut = new Date(c.date_debut + "T00:00:00");
  const lignes: string[] = [...parties(c), "Loyer " + fcfa(c.loyer_fcfa) + " - impot estime " + fcfa(c.impot_fcfa) + " - net proprietaire " + fcfa(c.loyer_fcfa - c.impot_fcfa)];
  for (let i = 0; i < c.duree_mois; i++) {
    const d = new Date(debut.getFullYear(), debut.getMonth() + i, c.jour_paiement);
    lignes.push("Echeance " + (i + 1) + " : " + dateFr(d) + " - " + fcfa(c.loyer_fcfa));
  }
  lignes.push(NOTE);
  ecrire(doc, lignes);
  doc.save("calendrier-paiements.pdf");
}
