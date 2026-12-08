-- La API (llave de servicio) lee y escribe los links; nadie más.
grant select, insert, update, delete on public.diagram_shares to service_role;
