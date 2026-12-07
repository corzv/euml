-- Tercer propósito de los códigos por correo: confirmar un cambio sensible (quitar un segundo paso).
alter table public.mfa_email_codes drop constraint mfa_email_codes_purpose_check;
alter table public.mfa_email_codes add constraint mfa_email_codes_purpose_check check (purpose in ('signin', 'enable', 'confirm'));
