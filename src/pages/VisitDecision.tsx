import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Props = { id: string; statut: string };

export default function VisitDecision({ id, statut }: Props) {
  const [issue, setIssue] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  async function charger() {
    const { data } = await supabase.from("visites").select("issue").eq("id", id).maybeSingle();
    setIssue((data as { issue: string | null } | null)?.issue ?? null);
  }

  useEffect(() => {
    charger();
    const t = setInterval(charger, 10000);
    return () => clearInterval(t);
  }, [id, statut]);

  async function refuser() {
    const { error } = await supabase.rpc("refuser_bien", { p_visite: id });
    if (error) return setMsg(error.message);
    setMsg("");
    charger();
  }

  if (statut !== "terminee") return null;
  if (issue === "refuse") return <span>Vous avez décliné ce bien. Il reste disponible pour d’autres clients.</span>;

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <button disabled>Réserver ce bien (bientôt)</button>
      <button onClick={refuser}>Je ne prends pas ce bien</button>
      {msg && <span>{msg}</span>}
    </div>
  );
}
