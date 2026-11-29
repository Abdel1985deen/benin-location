import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import VisitActions from "./VisitActions";

type Zone = { id: string; nom: string };
type AgentRow = { id: string; statut: string; zone_id: string };
type Visite = {
  id: string;
  mode: string;
  statut: string;
  rendez_vous_le: string | null;
  distance_km: number | null;
  frais_fcfa: number | null;
  part_agent_fcfa: number | null;
};

const DOCS = [
  { cle: "doc_identite", label: "Pièce d’identité" },
  { cle: "doc_moralite_mairie", label: "Attestation de moralité (mairie)" },
  { cle: "doc_chef_quartier", label: "Avis du chef de quartier" },
  { cle: "doc_police", label: "Attestation de la Police républicaine" },
] as const;

const box: React.CSSProperties = { maxWidth: 560, margin: "24px auto", padding: 16, display: "grid", gap: 10 };
const champ: React.CSSProperties = { padding: 10, fontSize: 16, width: "100%", boxSizing: "border-box" };

export default function AgentSpace() {
  const [session, setSession] = useState<Session | null>(null);
  const [pret, setPret] = useState(false);
  const [zones, setZones] = useState<Zone[]>([]);
  const [agent, setAgent] = useState<AgentRow | null>(null);
  const [visites, setVisites] = useState<Visite[]>([]);
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [nom, setNom] = useState("");
  const [tel, setTel] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [fichiers, setFichiers] = useState<Record<string, File | null>>({});
  const [distances, setDistances] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setPret(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase
      .from("zones")
      .select("id, nom")
      .order("nom")
      .then(({ data, error }) => {
        if (error) setMsg("Zones : " + error.message);
        else if (data) setZones(data as Zone[]);
      });
    return () => sub.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;

  useEffect(() => {
    if (!uid) {
      setAgent(null);
      setVisites([]);
      return;
    }
    supabase
      .from("agents")
      .select("id, statut, zone_id")
      .eq("id", uid)
      .maybeSingle()
      .then(({ data }) => setAgent((data as AgentRow | null) ?? null));
  }, [uid]);

  async function chargerVisites() {
    const { data } = await supabase
      .from("visites")
      .select("id, mode, statut, rendez_vous_le, distance_km, frais_fcfa, part_agent_fcfa")
      .order("created_at", { ascending: false });
    setVisites((data as Visite[] | null) ?? []);
  }

  useEffect(() => {
    if (agent?.statut !== "valide") return;
    chargerVisites();
    const t = setInterval(chargerVisites, 10000);
    return () => clearInterval(t);
  }, [agent?.statut]);

  async function creerCompte() {
    setMsg("");
    if (!email.includes("@") || mdp.length < 6) return setMsg("Entrez un e-mail valide et un mot de passe de 6 caractères minimum.");
    setOccupe(true);
    const { data, error } = await supabase.auth.signUp({ email, password: mdp });
    setOccupe(false);
    if (error) return setMsg(error.message);
    if (!data.session) setMsg("Compte créé. Confirmez votre e-mail, puis connectez-vous.");
  }

  async function seConnecter() {
    setMsg("");
    if (!email.includes("@") || mdp.length < 6) return setMsg("Entrez un e-mail valide et un mot de passe de 6 caractères minimum.");
    setOccupe(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: mdp });
    setOccupe(false);
    if (error) setMsg(error.message);
  }

  async function envoyerDossier() {
    if (!uid) return;
    if (!nom || !tel || !zoneId) return setMsg("Remplissez le nom, le téléphone et la zone.");
    for (const d of DOCS) {
      if (!fichiers[d.cle]) return setMsg("Document manquant : " + d.label);
    }
    setOccupe(true);
    setMsg("");
    const chemins: Record<string, string> = {};
    for (const d of DOCS) {
      const f = fichiers[d.cle] as File;
      const nomSur = f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const chemin = uid + "/" + d.cle + "-" + Date.now() + "-" + nomSur;
      const { error } = await supabase.storage.from("documents-agents").upload(chemin, f);
      if (error) {
        setOccupe(false);
        return setMsg("Envoi impossible (" + d.label + ") : " + error.message);
      }
      chemins[d.cle] = chemin;
    }
    const p = await supabase
      .from("profiles")
      .upsert({ id: uid, role: "agent", nom_complet: nom, telephone: tel });
    if (p.error) {
      setOccupe(false);
      return setMsg("Profil : " + p.error.message);
    }
    const a = await supabase
      .from("agents")
      .insert({ id: uid, zone_id: zoneId, statut: "en_attente", ...chemins });
    setOccupe(false);
    if (a.error) return setMsg("Candidature : " + a.error.message);
    setAgent({ id: uid, statut: "en_attente", zone_id: zoneId });
  }

  async function accepter(id: string) {
    const km = Number((distances[id] ?? "").replace(",", "."));
    if (!km || km <= 0) return setMsg("Indiquez la distance en km.");
    const { error } = await supabase.rpc("accepter_visite", { p_visite: id, p_distance_km: km });
    if (error) return setMsg(error.message);
    setMsg("Course acceptée.");
    chargerVisites();
  }

  if (!pret) return <p style={box}>Chargement…</p>;

  if (!session) {
    return (
      <div style={box}>
        <h1>Espace agent</h1>
        <input style={champ} type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input style={champ} type="password" placeholder="Mot de passe (6 caractères minimum)" value={mdp} onChange={(e) => setMdp(e.target.value)} />
        <button disabled={occupe} onClick={seConnecter}>Se connecter</button>
        <button disabled={occupe} onClick={creerCompte}>Créer mon compte agent</button>
        {msg && <p>{msg}</p>}
      </div>
    );
  }

  return (
    <div style={box}>
      <h1>Espace agent</h1>
      <p>
        Connecté : {session.user.email}{" "}
        <button onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </p>

      {!agent && (
        <>
          <h2>Mon dossier de candidature</h2>
          <input style={champ} placeholder="Nom complet" value={nom} onChange={(e) => setNom(e.target.value)} />
          <input style={champ} placeholder="Téléphone (+229 …)" value={tel} onChange={(e) => setTel(e.target.value)} />
          <select style={champ} value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
            <option value="">Ma zone de travail</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>{z.nom}</option>
            ))}
          </select>
          {DOCS.map((d) => (
            <label key={d.cle}>
              {d.label}
              <input
                style={champ}
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setFichiers({ ...fichiers, [d.cle]: e.target.files?.[0] ?? null })}
              />
            </label>
          ))}
          <button disabled={occupe} onClick={envoyerDossier}>
            {occupe ? "Envoi en cours…" : "Envoyer mon dossier"}
          </button>
        </>
      )}

      {agent?.statut === "en_attente" && <p>Dossier reçu. L’agence l’examine : vous serez activé après validation.</p>}
      {agent?.statut === "refuse" && <p>Votre candidature n’a pas été retenue.</p>}
      {agent?.statut === "suspendu" && <p>Votre compte est suspendu. Contactez l’agence.</p>}

      {agent?.statut === "valide" && (
        <>
          <h2>Visites</h2>
          <button onClick={chargerVisites}>Actualiser</button>
          {visites.length === 0 && <p>Aucune visite pour le moment.</p>}
          {visites.map((v) => (
            <div key={v.id} style={{ border: "1px solid #ccc", padding: 10, borderRadius: 8, display: "grid", gap: 6 }}>
              <div>
                {v.mode === "maintenant" ? "Visite immédiate" : "Rendez-vous"} · {v.statut}
                {v.rendez_vous_le ? " · " + new Date(v.rendez_vous_le).toLocaleString() : ""}
              </div>
              {v.statut === "demandee" ? (
                <>
                  <input
                    style={champ}
                    placeholder="Ma distance jusqu’à l’agence (km)"
                    value={distances[v.id] ?? ""}
                    onChange={(e) => setDistances({ ...distances, [v.id]: e.target.value })}
                  />
                  <button onClick={() => accepter(v.id)}>Accepter la course</button>
                </>
              ) : (
                <>
                  <div>
                    {v.distance_km} km · facture {v.frais_fcfa} FCFA · ma part {v.part_agent_fcfa} FCFA
                  </div>
                  <VisitActions id={v.id} statut={v.statut} onDone={chargerVisites} />
                </>
              )}
            </div>
          ))}
        </>
      )}
      {msg && <p>{msg}</p>}
    </div>
  );
}
