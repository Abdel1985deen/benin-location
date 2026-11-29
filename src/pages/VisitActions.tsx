import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Props = { id: string; statut: string; onDone: () => void };
type Extra = {
  issue: string | null;
  cle_a_rendre_avant: string | null;
  cle_rendue_le: string | null;
  commission_statut: string;
};

const champ: React.CSSProperties = { padding: 10, fontSize: 16, width: "100%", boxSizing: "border-box" };

function reste(ms: number) {
  if (ms <= 0) return "délai dépassé";
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return m + " min " + s + " s";
}

export default function VisitActions({ id, statut, onDone }: Props) {
  const [reference, setReference] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [msg, setMsg] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [extra, setExtra] = useState<Extra | null>(null);
  const [maintenant, setMaintenant] = useState(Date.now());

  async function chargerExtra() {
    await supabase.rpc("marquer_commissions_perdues");
    const { data } = await supabase
      .from("visites")
      .select("issue, cle_a_rendre_avant, cle_rendue_le, commission_statut")
      .eq("id", id)
      .maybeSingle();
    setExtra((data as Extra | null) ?? null);
  }

  useEffect(() => {
    chargerExtra();
    const a = setInterval(chargerExtra, 10000);
    const b = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, [id, statut]);

  async function appeler(nom: string, args: Record<string, unknown>) {
    const { error } = await supabase.rpc(nom, args);
    if (error) {
      setMsg(error.message);
      return false;
    }
    setMsg("");
    onDone();
    chargerExtra();
    return true;
  }

  async function envoyerPhoto(sorte: string) {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user || !photo) return null;
    const nomSur = photo.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const chemin = u.user.id + "/" + id + "-" + sorte + "-" + Date.now() + "-" + nomSur;
    const up = await supabase.storage.from("cles-photos").upload(chemin, photo);
    if (up.error) {
      setMsg("Photo : " + up.error.message);
      return null;
    }
    return chemin;
  }

  async function retirerCle() {
    if (!reference.trim() || !photo) return setMsg("Indiquez la référence de la clef et prenez la photo.");
    setOccupe(true);
    const chemin = await envoyerPhoto("retrait");
    if (chemin) await appeler("retirer_cle", { p_visite: id, p_reference: reference.trim(), p_photo: chemin });
    setOccupe(false);
  }

  async function rendreCle() {
    if (!reference.trim() || !photo) return setMsg("Indiquez la référence de la clef et prenez la photo.");
    setOccupe(true);
    const chemin = await envoyerPhoto("retour");
    if (chemin) await appeler("rendre_cle", { p_visite: id, p_reference: reference.trim(), p_photo: chemin });
    setOccupe(false);
  }

  const formClef = (
    <>
      <input style={champ} placeholder="Référence de la clef (étiquette, numéro…)" value={reference} onChange={(e) => setReference(e.target.value)} />
      <input style={champ} type="file" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
    </>
  );

  const limite = extra?.cle_a_rendre_avant ? new Date(extra.cle_a_rendre_avant).getTime() : 0;

  return (
    <div style={{ display: "grid", gap: 6 }}>
      {statut === "acceptee" && (
        <>
          {formClef}
          <button disabled={occupe} onClick={retirerCle}>{occupe ? "Envoi…" : "J’ai retiré la clef (photo envoyée)"}</button>
        </>
      )}
      {statut === "cle_retiree" && <button onClick={() => appeler("commencer_visite", { p_visite: id })}>Je commence la visite</button>}
      {statut === "en_cours" && <button onClick={() => appeler("terminer_visite", { p_visite: id })}>Visite terminée</button>}

      {statut === "terminee" && !extra?.issue && <span>Visite terminée. En attente de la décision du client.</span>}

      {statut === "terminee" && extra?.issue === "refuse" && !extra.cle_rendue_le && extra.commission_statut !== "perdue" && (
        <>
          <strong style={{ color: "#b00020" }}>
            Le client ne prend pas le bien. Rendez la clef à l’agence : il reste {reste(limite - maintenant)}.
          </strong>
          {formClef}
          <button disabled={occupe} onClick={rendreCle}>{occupe ? "Envoi…" : "J’ai rendu la clef (photo envoyée)"}</button>
        </>
      )}

      {statut === "terminee" && extra?.issue === "refuse" && !extra.cle_rendue_le && extra.commission_statut === "perdue" && (
        <>
          <strong style={{ color: "#b00020" }}>Délai d’une heure dépassé : commission perdue. Rendez quand même la clef à l’agence.</strong>
          {formClef}
          <button disabled={occupe} onClick={rendreCle}>{occupe ? "Envoi…" : "J’ai rendu la clef (photo envoyée)"}</button>
        </>
      )}

      {statut === "terminee" && extra?.issue === "refuse" && extra.cle_rendue_le && (
        <span>
          Clef rendue le {new Date(extra.cle_rendue_le).toLocaleString("fr-FR")}.{" "}
          {extra.commission_statut === "due" ? "Commission due : elle sera versée." : "Rendue hors délai : commission perdue."}
        </span>
      )}
      {msg && <span>{msg}</span>}
    </div>
  );
}
