CREATE FUNCTION editorial.lock_catalog_head() RETURNS text LANGUAGE sql SECURITY DEFINER
  SET search_path=pg_catalog,editorial
  AS 'SELECT import_id FROM editorial.catalog_head FOR SHARE';
REVOKE ALL ON FUNCTION editorial.lock_catalog_head() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION editorial.lock_catalog_head() TO openmedtalk_app;
