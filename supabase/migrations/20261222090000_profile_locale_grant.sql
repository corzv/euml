-- El idioma se guarda desde el editor, pero la columna locale se agregó sin permiso de escritura: el guardado respondía 403
-- y los correos de la plataforma salían siempre en inglés. La política profiles_update ya limita a la fila propia.
grant update (locale) on public.profiles to authenticated;
