-- Convert user_profiles.preferred_language from rigid PreferredLanguage enum to extensible VARCHAR(10)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'user_profiles'
      AND column_name = 'preferred_language'
      AND udt_name = 'PreferredLanguage'
  ) THEN
    ALTER TABLE "user_profiles"
      ALTER COLUMN "preferred_language" DROP DEFAULT,
      ALTER COLUMN "preferred_language" TYPE VARCHAR(10) USING LOWER("preferred_language"::text),
      ALTER COLUMN "preferred_language" SET DEFAULT 'fr';
  END IF;
END
$$;

-- Normalize any existing values to lowercase ISO locale codes
UPDATE "user_profiles"
SET "preferred_language" = LOWER(TRIM("preferred_language"))
WHERE "preferred_language" <> LOWER(TRIM("preferred_language"));

-- Drop obsolete rigid enum type if it still exists
DROP TYPE IF EXISTS "PreferredLanguage";
