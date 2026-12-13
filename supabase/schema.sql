create table games (
  code text primary key,
  status text not null default 'waiting',
  names jsonb not null,
  scores jsonb not null,
  words jsonb not null default '[]',
  turn int not null default 0,
  deadline timestamptz,
  winner int,
  notice text,
  version int not null default 0
);
-- Jetons secrets des joueurs : jamais lisibles côté navigateur
create table secrets (
  code text primary key references games(code) on delete cascade,
  tokens jsonb not null
);
alter table games enable row level security;
alter table secrets enable row level security;
create policy "lecture publique des parties" on games for select using (true);
-- Aucune politique d'écriture : seules les routes serveur (clé service) modifient les données.
alter publication supabase_realtime add table games;
