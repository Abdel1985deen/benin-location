import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

type Bien = { id: string; titre: string; type: string; prix: number; statut: string; zones: { nom: string } | null };
type Visite = {
  id: string;
  mode: string;
  statut: string;
  rendez_vous_le: string | null;
  distance_km: number | null;
  frais_fcfa: number | null;
  issue: string | null;
  biens: { titre: string } | null;
};

const LIBELLE: Record<string, string> = {
  demandee: "En attente d’un agent",
  acceptee: "Agent trouvé, il récupère la clef",
  cle_retiree: "Clef retirée, rejoignez l’agent",
  en_cours: "Visite en cours",
  terminee: "Visite terminée",
  annulee: "Annulée",
};

const box: React.CSSProperties = { maxWidth: 640, margin: "24px auto", padding: 16, display: "grid", gap: 10 };
const champ: React.CSSProperties = { padding: 10, fontSize: 16, width: "100%", boxSizing: "border-box" };
const carte: React.CSSProperties = { border: "1px solid #ccc", padding: 10, borderRadius: 8, display: "grid", gap: 6 };

function Decision({ id, issue, onDone }: { id: string; issue: string | null; onDone: () => void }) {
  const [msg, setMsg] = useState("");

  async function refuser() {
    const { error } = await supabase.rpc("refuser_bien", { p_visite: id });
    if (error) return setMsg(error.message);
    setMsg("");
    onDone();
  }

  if (issue === "refuse") return <span>Vous avez décliné ce bien. Il reste disponible pour d’autres clients.</span>;
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <button disabled>Réserver ce bien (bientôt)</button>
      <button onClick={refuser}>Je ne prends pas ce bien</button>
      {msg && <span>{msg}</span>}
    </div>
  );
}

export default function VisitRequest() {
  const [session, setSession] = useState<Session | null>(null);
  const [pret, setPret] = useState(false);
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [biens, setBiens] = useState<Bien[]>([]);
  const [visites, setVisites] = useState<Visite[]>([]);
  const [rdv, setRdv] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setPret(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;

  async function charger() {
    const b = await supabase
      .from("biens")
      .select("id, titre, type, prix, statut, zones(nom)")
      .eq("statut", "disponible")
      .order("created_at", { ascending: false });
    if (b.error) setMsg("Biens : " + b.error.message);
    else setBiens((b.data as unknown as Bien[]) ?? []);
    if (uid) {
      const v = await supabase
        .from("visites")
        .select("id, mode, statut, rendez_vous_le, distance_km, frais_fcfa, issue, biens(titre)")
        .eq("client_id", uid)
        .order("created_at", { ascending: false });
      if (!v.error) setVisites((v.data as unknown as Visite[]) ?? []);
    }
  }

  useEffect(() => {
    charger();
    const t = setInterval(charger, 10000);
    return () => clearInterval(t);
  }, [uid]);

  async function creerCompte() {
    if (!email.includes("@") || mdp.length < 6) return setMsg("Entrez un e-mail valide et un mot de passe de 6 caractères minimum.");
    setOccupe(true);
    const { error } = await supabase.auth.signUp({ email, password: mdp });
    setOccupe(false);
    setMsg(error ? error.message : "");
  }

  async function seConnecter() {
    if (!email.includes("@") || mdp.length < 6) return setMsg("Entrez un e-mail valide et un mot de passe de 6 caractères minimum.");
    setOccupe(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: mdp });
    setOccupe(false);
    setMsg(error ? error.message : "");
  }

  async function demander(bien: Bien, mode: "maintenant" | "rendez_vous") {
    if (!uid) return;
    setMsg("");
    let quand: string | null = null;
    if (mode === "rendez_vous") {
      const saisie = rdv[bien.id];
      if (!saisie) return setMsg("Choisissez la date et l’heure du rendez-vous.");
      quand = new Date(saisie).toISOString();
    }
    setOccupe(true);
    const p = await supabase.from("profiles").select("id").eq("id", uid).maybeSingle();
    if (!p.data) {
      const ins = await supabase.from("profiles").insert({ id: uid, role: "client" });
      if (ins.error) {
        setOccupe(false);
        return setMsg("Profil : " + ins.error.message);
      }
    }
    const r = await supabase
      .from("visites")
      .insert({ bien_id: bien.id, client_id: uid, mode, rendez_vous_le: quand, statut: "demandee" });
    setOccupe(false);
    if (r.error) return setMsg("Demande impossible : " + r.error.message);
    setMsg("Demande envoyée aux agents de la zone.");
    charger();
  }

  if (!pret) return <p style={box}>Chargement…</p>;

  if (!session) {
    return (
      <div style={box}>
        <h1>Visiter un bien</h1>
        <input style={champ} type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input style={champ} type="password" placeholder="Mot de passe (6 caractères minimum)" value={mdp} onChange={(e) => setMdp(e.target.value)} />
        <button disabled={occupe} onClick={seConnecter}>Se connecter</button>
        <button disabled={occupe} onClick={creerCompte}>Créer mon compte client</button>
        {msg && <p>{msg}</p>}
      </div>
    );
  }

  return (
    <div style={box}>
      <h1>Visiter un bien</h1>
      <p>
        Connecté : {session.user.email}{" "}
        <button onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </p>

      <h2>Biens disponibles</h2>
      {biens.length === 0 && <p>Aucun bien disponible pour le moment.</p>}
      {biens.map((b) => (
        <div key={b.id} style={carte}>
          <strong>{b.titre}</strong>
          <span>
            {b.type === "terrain" ? "Terrain" : "Appartement"} · {b.zones?.nom} · {Number(b.prix).toLocaleString("fr-FR")} FCFA
          </span>
          <small>Frais de visite : 1000 FCFA par tranche de 4 km commencée, selon la distance de l’agent. Le montant exact s’affiche dès qu’un agent accepte.</small>
          <button disabled={occupe} onClick={() => demander(b, "maintenant")}>Visiter maintenant</button>
          <input style={champ} type="datetime-local" value={rdv[b.id] ?? ""} onChange={(e) => setRdv({ ...rdv, [b.id]: e.target.value })} />
          <button disabled={occupe} onClick={() => demander(b, "rendez_vous")}>Prendre rendez-vous</button>
        </div>
      ))}

      <h2>Mes visites</h2>
      {visites.length === 0 && <p>Aucune visite pour le moment.</p>}
      {visites.map((v) => (
        <div key={v.id} style={carte}>
          <strong>{v.biens?.titre}</strong>
          <span>
            {v.mode === "maintenant" ? "Visite immédiate" : "Rendez-vous"}
            {v.rendez_vous_le ? " · " + new Date(v.rendez_vous_le).toLocaleString("fr-FR") : ""}
          </span>
          <span>État : {LIBELLE[v.statut] ?? v.statut}</span>
          {v.frais_fcfa != null && (
            <span>
              Facture : {Number(v.frais_fcfa).toLocaleString("fr-FR")} FCFA ({v.distance_km} km)
            </span>
          )}
          {v.statut === "terminee" && <Decision id={v.id} issue={v.issue} onDone={charger} />}
        </div>
      ))}
      {msg && <p>{msg}</p>}
    </div>
  );
}
