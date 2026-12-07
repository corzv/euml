-- La API (llave de servicio) lee y escribe los códigos y las sesiones verificadas; nadie más.
grant select, insert, update, delete on public.mfa_email_codes, public.mfa_email_sessions to service_role;
