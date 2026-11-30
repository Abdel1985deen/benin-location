grant usage on schema public to anon, authenticated;
grant select on public.zones, public.agences, public.biens to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.agents to authenticated;
grant insert, update on public.biens to authenticated;
grant select, insert on public.visites to authenticated;
grant select, insert on public.cles_evenements to authenticated;
grant select on public.reservations to authenticated;

alter table public.zones add column if not exists departement text;
alter table public.zones enable row level security;
drop policy if exists "zones lisibles" on public.zones;
create policy "zones lisibles" on public.zones for select to anon, authenticated using (true);

insert into public.zones (nom, departement) values
('Banikoara','Alibori'),('Gogounou','Alibori'),('Kandi','Alibori'),('Karimama','Alibori'),('Malanville','Alibori'),('Ségbana','Alibori'),
('Boukoumbé','Atacora'),('Cobly','Atacora'),('Kérou','Atacora'),('Kouandé','Atacora'),('Matéri','Atacora'),('Natitingou','Atacora'),('Pehunco','Atacora'),('Tanguiéta','Atacora'),('Toucountouna','Atacora'),
('Abomey-Calavi','Atlantique'),('Allada','Atlantique'),('Kpomassè','Atlantique'),('Ouidah','Atlantique'),('Sô-Ava','Atlantique'),('Toffo','Atlantique'),('Tori-Bossito','Atlantique'),('Zè','Atlantique'),
('Bembèrèkè','Borgou'),('Kalalé','Borgou'),('N''Dali','Borgou'),('Nikki','Borgou'),('Parakou','Borgou'),('Pèrèrè','Borgou'),('Sinendé','Borgou'),('Tchaourou','Borgou'),
('Bantè','Collines'),('Dassa-Zoumè','Collines'),('Glazoué','Collines'),('Ouèssè','Collines'),('Savalou','Collines'),('Savè','Collines'),
('Aplahoué','Couffo'),('Djakotomey','Couffo'),('Dogbo','Couffo'),('Klouékanmè','Couffo'),('Lalo','Couffo'),('Toviklin','Couffo'),
('Bassila','Donga'),('Copargo','Donga'),('Djougou','Donga'),('Ouaké','Donga'),
('Cotonou','Littoral'),
('Athiémé','Mono'),('Bopa','Mono'),('Comè','Mono'),('Grand-Popo','Mono'),('Houéyogbé','Mono'),('Lokossa','Mono'),
('Adjarra','Ouémé'),('Adjohoun','Ouémé'),('Aguégués','Ouémé'),('Akpro-Missérété','Ouémé'),('Avrankou','Ouémé'),('Bonou','Ouémé'),('Dangbo','Ouémé'),('Porto-Novo','Ouémé'),('Sèmè-Podji','Ouémé'),
('Adja-Ouèrè','Plateau'),('Ifangni','Plateau'),('Kétou','Plateau'),('Pobè','Plateau'),('Sakété','Plateau'),
('Abomey','Zou'),('Agbangnizoun','Zou'),('Bohicon','Zou'),('Covè','Zou'),('Djidja','Zou'),('Ouinhi','Zou'),('Za-Kpota','Zou'),('Zagnanado','Zou'),('Zogbodomey','Zou')
on conflict (nom) do update set departement = excluded.departement;

alter table public.visites
  add column if not exists issue text check (issue in ('refuse','prend')),
  add column if not exists cle_a_rendre_avant timestamptz,
  add column if not exists cle_rendue_le timestamptz,
  add column if not exists commission_statut text not null default 'en_attente'
    check (commission_statut in ('en_attente','due','perdue'));

create or replace function public.retirer_cle(p_visite uuid, p_reference text, p_photo text)
returns public.visites
language plpgsql security definer set search_path = public as $$
declare v public.visites;
begin
  update visites set statut = 'cle_retiree'
  where id = p_visite and agent_id = auth.uid() and statut = 'acceptee'
  returning * into v;
  if v.id is null then raise exception 'Visite introuvable ou deja traitee'; end if;
  insert into cles_evenements(visite_id, agent_id, type, reference, photo_chemin)
  values (p_visite, auth.uid(), 'retrait', p_reference, p_photo);
  return v;
end $$;

create or replace function public.commencer_visite(p_visite uuid)
returns public.visites
language plpgsql security definer set search_path = public as $$
declare v public.visites;
begin
  update visites set statut = 'en_cours'
  where id = p_visite and agent_id = auth.uid() and statut = 'cle_retiree'
  returning * into v;
  if v.id is null then raise exception 'Retirez d abord la clef'; end if;
  return v;
end $$;

create or replace function public.terminer_visite(p_visite uuid)
returns public.visites
language plpgsql security definer set search_path = public as $$
declare v public.visites;
begin
  update visites set statut = 'terminee'
  where id = p_visite and agent_id = auth.uid() and statut = 'en_cours'
  returning * into v;
  if v.id is null then raise exception 'Visite non commencee'; end if;
  return v;
end $$;

create or replace function public.refuser_bien(p_visite uuid)
returns public.visites
language plpgsql security definer set search_path = public as $$
declare v public.visites;
begin
  update visites
  set issue = 'refuse', cle_a_rendre_avant = now() + interval '1 hour'
  where id = p_visite and client_id = auth.uid() and statut = 'terminee' and issue is null
  returning * into v;
  if v.id is null then raise exception 'Visite introuvable ou decision deja prise'; end if;
  return v;
end $$;

create or replace function public.rendre_cle(p_visite uuid, p_reference text, p_photo text)
returns public.visites
language plpgsql security definer set search_path = public as $$
declare v public.visites;
begin
  update visites
  set cle_rendue_le = now(),
      commission_statut = case when now() <= cle_a_rendre_avant then 'due' else 'perdue' end
  where id = p_visite and agent_id = auth.uid() and issue = 'refuse' and cle_rendue_le is null
  returning * into v;
  if v.id is null then raise exception 'Aucune clef a rendre pour cette visite'; end if;
  insert into cles_evenements(visite_id, agent_id, type, reference, photo_chemin)
  values (p_visite, auth.uid(), 'retour', p_reference, p_photo);
  return v;
end $$;

create or replace function public.marquer_commissions_perdues()
returns void
language sql security definer set search_path = public as $$
  update visites set commission_statut = 'perdue'
  where issue = 'refuse' and cle_rendue_le is null
    and cle_a_rendre_avant < now() and commission_statut = 'en_attente';
$$;

drop function if exists public.reserver_bien(uuid, uuid);
create or replace function public.reserver_bien(p_bien uuid, p_visite uuid)
returns public.reservations
language plpgsql security definer set search_path = public as $$
declare r public.reservations;
begin
  perform public.liberer_reservations_expirees();
  if not exists (
    select 1 from visites
    where id = p_visite and client_id = auth.uid() and bien_id = p_bien
      and statut = 'terminee' and issue is null
  ) then
    raise exception 'Une visite terminee est necessaire pour reserver';
  end if;
  update biens set statut = 'reserve' where id = p_bien and statut = 'disponible';
  if not found then raise exception 'Bien non disponible'; end if;
  insert into reservations(bien_id, client_id, visite_id)
  values (p_bien, auth.uid(), p_visite) returning * into r;
  update visites set issue = 'prend' where id = p_visite;
  return r;
end $$;

grant execute on all functions in schema public to authenticated;
grant execute on function public.liberer_reservations_expirees() to anon, authenticated;

insert into public.biens (proprietaire_id, zone_id, type, titre, prix, latitude, longitude)
select p.id, z.id, 'appartement', 'Appartement 2 chambres (test)', 60000, 6.4485, 2.3556
from (select id from public.profiles order by created_at limit 1) p, public.zones z
where z.nom = 'Abomey-Calavi' and not exists (select 1 from public.biens);

insert into public.biens (proprietaire_id, zone_id, type, titre, prix, latitude, longitude)
select p.id, z.id, 'terrain', 'Terrain 500 m2 (test)', 5000000, 6.4400, 2.3400
from (select id from public.profiles order by created_at limit 1) p, public.zones z
where z.nom = 'Abomey-Calavi' and (select count(*) from public.biens) = 1;

select count(*) as nombre_de_biens from public.biens;
