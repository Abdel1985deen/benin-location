import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type N = { id: string; titre: string; message: string; created_at: string };

export default function Notifications() {
  const [liste, setListe] = useState<N[]>([]);
  const [msg, setMsg] = useState("");

  async function charger() {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return setMsg("Connectez-vous d’abord sur la page « Visiter un bien ».");
    const { data, error } = await supabase
      .from("notifications")
      .select("id, titre, message, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) return setMsg(error.message);
    setListe((data as N[]) ?? []);
  }

  useEffect(() => {
    charger();
    const t = setInterval(charger, 10000);
    return () => clearInterval(t);
  }, []);

  return (
    <div style={{ maxWidth: 640, margin: "24px auto", padding: 16, display: "grid", gap: 10 }}>
      <h1>Notifications</h1>
      {liste.length === 0 && <p>Aucune notification.</p>}
      {liste.map((n) => (
        <div key={n.id} style={{ border: "1px solid #ccc", padding: 10, borderRadius: 8 }}>
          <strong>{n.titre}</strong>
          <div>{n.message}</div>
          <small>{new Date(n.created_at).toLocaleString("fr-FR")}</small>
        </div>
      ))}
      {msg && <p>{msg}</p>}
    </div>
  );
}
