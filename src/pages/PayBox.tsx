import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function PayBox({ reservationId, onDone }: { reservationId: string; onDone: () => void }) {
  const [msg, setMsg] = useState("");
  const [occupe, setOccupe] = useState(false);

  async function payer() {
    setOccupe(true);
    const { error } = await supabase.rpc("payer_reservation", { p_reservation: reservationId });
    setOccupe(false);
    if (error) return setMsg(error.message);
    setMsg("");
    onDone();
  }

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <small>Paiement simulé : aucun argent n’est prélevé.</small>
      <button disabled={occupe} onClick={payer}>{occupe ? "Paiement…" : "Payer et recevoir mes documents"}</button>
      {msg && <span>{msg}</span>}
    </div>
  );
}
