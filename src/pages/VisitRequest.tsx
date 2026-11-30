import PayBox from "./PayBox";
import Documents from "./Documents";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

type Bien = { id: string; titre: string; type: string; prix: number; statut: string; zones: { nom: string } | null };
type Visite = {
  id: string;
  bien_id: string;
  mode: string;
  statut: string;
  rendez_vous_le: string | null;
  distance_km: number | null;
  frais_fcfa: number | null;
  issue: string | null;
  biens: { titre: string } | null;
};
type Reservation = { id: string; statut: string; expire_le: string; biens: { titre: string } | null };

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

function reste(ms: number) {
  if (ms <= 0) return "expirée";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return h + " h " + m + " min " + s + " s";
}

function Decision({ visite, onDone }: { visite: Visite; onDone: () => void }) {
  const [msg, setMsg] = useState("");
  const [occupe, setOccupe] = useState(false);

  async function refuser() {
    const { error } = await supabase.rpc("refuser_bien", { p_visite: visite.id });
    if (error) return setMsg(error.message);
    setMsg("");
    onDone();
  }

  async function reserver() {
    setOccupe(true);
    const { error } = await supabase.rpc("reserver_bien", { p_bien: visite.bien_id, p_visite: visite.id });
    setOccupe(false);
    if (error) return setMsg(error.message);
    setMsg("");
    onDone();
  }

  if (visite.issue === "refuse") return <span>Vous avez décliné ce bien. Il reste disponible pour d’autres clients.</span>;
  if (visite.issue === "prend") return <span>Bien réservé : voyez « Mes réservations » ci-dessus.</span>;
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <button disabled={occupe} onClick={reserver}>{occupe ? "Réservation…" : "Réserver ce bien (48 h)"}</button>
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
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [rdv, setRdv] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [maintenant, setMaintenant] = useState(Date.now());

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setPret(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    const t = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => {
      sub.subscription.unsubscribe();
      clearInterval(t);
    };
  }, []);

  const uid = session?.user.id;

  async function charger() {
    await supabase.rpc("liberer_reservations_expirees");
    const b = await supabase
      .from("biens")
      .select("id, titre, type, prix, statut, zones(nom)")
      .eq("statut", "disponible")
      .order("created_at", { ascending: false });
    if (b.error) setMsg("Biens : " + b.error.message);
    else {
      setBiens((b.data as unknown as Bien[]) ?? []);
      setMsg("");
    }
    if (uid) {
      const v = await supabase
        .from("visites")
        .select("id, bien_id, mode, statut, rendez_vous_le, distance_km, frais_fcfa, issue, biens(titre)")
        .eq("client_id", uid)
        .order("created_at", { ascending: false });
      if (!v.error) setVisites((v.data as unknown as Visite[]) ?? []);
      const r = await supabase
        .from("reservations")
        .select("id, statut, expire_le, biens(titre)")
        .eq("client_id", uid)
        .order("created_at", { ascending: false })
        .limit(10);
      if (!r.error) setReservations((r.data as unknown as Reservation[]) ?? []);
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

      <h2>Mes réservations</h2>
      {reservations.length === 0 && <p>Aucune réservation.</p>}
      {reservations.map((r) => {
        const fin = new Date(r.expire_le).getTime();
        const active = r.statut === "active" && fin > maintenant;
        return (
          <div key={r.id} style={carte}>
            <strong>{r.biens?.titre}</strong>
            {active ? (
              <>
                <span>Temps restant pour finaliser : {reste(fin - maintenant)}</span>
                <PayBox reservationId={r.id} onDone={charger} />
              </>
            ) : (
              r.statut === "payee" ? <Documents reservationId={r.id} /> : <span>Réservation expirée : le bien est de nouveau disponible.</span>
            )}
          </div>
        );
      })}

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
          {v.statut === "terminee" && <Decision visite={v} onDone={charger} />}
        </div>
      ))}
      {msg && <p>{msg}</p>}
    </div>
  );
}
