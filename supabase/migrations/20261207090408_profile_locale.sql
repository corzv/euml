-- Idioma de cada persona: la app lo recuerda y los correos de la plataforma lo usan (los de Supabase leen user_metadata.locale).
alter table public.profiles add column locale text not null default 'en' check (locale in ('en', 'es'));
