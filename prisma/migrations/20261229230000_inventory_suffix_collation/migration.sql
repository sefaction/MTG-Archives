-- Match the application's ordering of the letters and symbols after a collector
-- number, where case and accents count. Without ICU the existing application sort still works.
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_collation WHERE collprovider = 'i') THEN
    CREATE COLLATION "inventory_suffix_order"
      (provider = icu, locale = 'en-u-kn-true', deterministic = false);
  END IF;
END $$;
