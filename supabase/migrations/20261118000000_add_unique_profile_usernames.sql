CREATE UNIQUE INDEX profiles_username_unique
    ON public.profiles (pg_catalog.lower(pg_catalog.btrim(username)))
    WHERE username IS NOT NULL;
