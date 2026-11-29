import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Ligne = {
  id: string;
  statut: string;
  doc_identite: string | null;
  doc_moralite_mairie: string | null;
  doc_chef_quartier: string | null;
  doc_police: string | null;
  profiles: { nom_complet: string | null; telephone: string | null } | null;
};

const DOCS: { cle: keyof Ligne; label: string }[] = [
  { cle: "doc_identite", label: "Pièce d’identité" },
  { cle: "doc_moralite_mairie", label: "Moralité (mairie)" },
  { cle: "doc_chef_quartier", label: "Chef de quartier" },
  { cle: "doc_police", label: "Police républicaine" },
];

const box: React.CSSProperties = { maxWidth: 640, margin: "24px auto", padding: 16, display: "grid", gap: 10 };

export default function AgentValidation() {
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [msg, setMsg] = useState("");
  const [autorise, setAutorise] = useState<boolean | null>(null);

  async function charger() {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      setAutorise(false);
      return;
    }
    const { data: p } = await supabase.from("profiles").select("role").eq("id", u.user.id).maybeSingle();
    const ok = p?.role === "agence" || p?.role === "admin";
    setAutorise(ok);
    if (!ok) return;
    const { data, error } = await supabase
      .from("agents")
      .select("id, statut, doc_identite, doc_moralite_mairie, doc_chef_quartier, doc_police, profiles(nom_complet, telephone)")
      .order("created_at", { ascending: false });
    if (error) return setMsg(error.message);
    setLignes((data as unknown as Ligne[]) ?? []);
  }

  useEffect(() => {
    charger();
  }, []);

  async function ouvrir(chemin: string | null) {
    if (!chemin) return;
    const { data, error } = await supabase.storage.from("documents-agents").createSignedUrl(chemin, 300);
    if (error || !data) return setMsg(error?.message ?? "Document introuvable");
    window.open(data.signedUrl, "_blank");
  }

  async function changer(id: string, statut: string) {
    const { error } = await supabase.from("agents").update({ statut }).eq("id", id);
    if (error) return setMsg(error.message);
    charger();
  }

  if (autorise === null) return <p style={box}>Chargement…</p>;
  if (!autorise) {
    return (
      <p style={box}>
        Accès réservé au personnel de l’agence. Connectez-vous d’abord avec un compte « agence » ou « admin ».
      </p>
    );
  }

  return (
    <div style={box}>
      <h1>Validation des agents</h1>
      {lignes.length === 0 && <p>Aucun agent pour le moment.</p>}
      {lignes.map((l) => (
        <div key={l.id} style={{ border: "1px solid #ccc", padding: 10, borderRadius: 8, display: "grid", gap: 6 }}>
          <strong>{l.profiles?.nom_complet ?? "Sans nom"}</strong>
          <span>{l.profiles?.telephone} · statut : {l.statut}</span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {DOCS.map((d) => (
              <button key={d.cle} onClick={() => ouvrir(l[d.cle] as string | null)}>{d.label}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => changer(l.id, "valide")}>Valider</button>
            <button onClick={() => changer(l.id, "refuse")}>Refuser</button>
            <button onClick={() => changer(l.id, "suspendu")}>Suspendre</button>
          </div>
        </div>
      ))}
      {msg && <p>{msg}</p>}
    </div>
  );
}
