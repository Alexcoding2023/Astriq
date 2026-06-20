-- Enable pgvector
create extension if not exists vector;

-- Users (identity managed by Clerk; id is the Clerk user id, e.g. "user_xxx")
create table profiles (
  id text primary key,
  email text,
  created_at timestamp default now()
);

-- Topics: separate graphs/workspaces within a user's account
create table topics (
  id uuid primary key default gen_random_uuid(),
  user_id text references profiles(id),
  name text not null,
  outline text,
  outline_updated_at timestamp,
  created_at timestamp default now()
);

-- Raw notes
create table notes (
  id uuid primary key default gen_random_uuid(),
  user_id text references profiles(id),
  topic_id uuid references topics(id) on delete cascade,
  title text,
  content text,
  source_type text, -- 'text' | 'pdf' | 'audio' | 'youtube'
  source_url text,
  created_at timestamp default now()
);

-- Chunked text with embeddings
create table chunks (
  id uuid primary key default gen_random_uuid(),
  note_id uuid references notes(id) on delete cascade,
  user_id text references profiles(id),
  content text,
  embedding vector(768),
  created_at timestamp default now()
);

-- Extracted concepts
create table concepts (
  id uuid primary key default gen_random_uuid(),
  user_id text references profiles(id),
  topic_id uuid references topics(id) on delete cascade,
  name text,
  description text,
  confidence_score float default 0.5,
  last_reviewed timestamp,
  next_review timestamp,
  created_at timestamp default now()
);

-- Links between concepts (knowledge graph edges)
create table concept_links (
  id uuid primary key default gen_random_uuid(),
  user_id text references profiles(id),
  concept_a uuid references concepts(id) on delete cascade,
  concept_b uuid references concepts(id) on delete cascade,
  strength float default 0.5,
  created_at timestamp default now(),
  unique (user_id, concept_a, concept_b)
);

-- Concept to note mapping
create table concept_notes (
  concept_id uuid references concepts(id) on delete cascade,
  note_id uuid references notes(id) on delete cascade,
  primary key (concept_id, note_id)
);

-- Study sessions
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id text references profiles(id),
  concept_id uuid references concepts(id) on delete cascade,
  messages jsonb default '[]',
  confidence_before float,
  confidence_after float,
  completed boolean default false,
  created_at timestamp default now()
);

-- Vector similarity search index
create index on chunks using ivfflat (embedding vector_cosine_ops);

-- Row Level Security: the FastAPI backend is the only client and always
-- connects with the service_role key, which bypasses RLS by design. There
-- are no policies for anon/authenticated roles, so enabling RLS here makes
-- every table default-deny for anyone using a non-service key (e.g. if the
-- publishable/anon key were ever exposed or used directly against Supabase).
alter table profiles enable row level security;
alter table topics enable row level security;
alter table notes enable row level security;
alter table chunks enable row level security;
alter table concepts enable row level security;
alter table concept_links enable row level security;
alter table concept_notes enable row level security;
alter table sessions enable row level security;
