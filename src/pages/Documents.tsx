import { useState } from "react";
import { supabase } from "../lib/supabase";
import { calendrierPdf, contratPdf, declarationMairie, recuPdf } from "../lib/pdf";
import type { Contrat } from "../lib/pdf";

const fcfa = (n: number) => Math.round(Number(n)).toLocaleString("fr-FR") + " FCFA";

export default function Documents({ reservationId }: { reservationId: string }) {
  const [c, setC] = useState<Contrat | null>(null);
  const [msg, setMsg] = useState("");

  async function ouvrir() {
    const { data, error } = await supabase.from("contrats").select("*").eq("reservation_id", reservationId).maybeSingle();
    if (error) return setMsg(error.message);
    if (!data) return setMsg("Documents introuvables.");
    setC(data as Contrat);
  }

  if (!c) {
    return (
      <div style={{ display: "grid", gap: 6 }}>
        <span>Payée.</span>
        <button onClick={ouvrir}>Mes documents et mon reçu (PDF)</button>
        {msg && <span>{msg}</span>}
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <span>Payée : {fcfa(c.montant_paye_fcfa)}</span>
      {c.type === "appartement" && (
        <>
          <span>Garantie de {c.garantie_mois} mois : {fcfa(c.garantie_fcfa)}</span>
          <span>Dont commission de l’agence (50 % d’un mois) : {fcfa(c.commission_agence_fcfa)}</span>
        </>
      )}
      <button onClick={() => recuPdf(c)}>Reçu de paiement</button>
      <button onClick={() => declarationMairie(c)}>Déclaration à la mairie</button>
      <button onClick={() => contratPdf(c)}>Contrat</button>
      {c.type === "appartement" && <button onClick={() => calendrierPdf(c)}>Calendrier des paiements</button>}
    </div>
  );
}
