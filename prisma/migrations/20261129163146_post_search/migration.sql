-- Post search (lib/search.ts): Postgres full-text search plus trigram matching.
--
-- Prisma's schema language can't express these (an expression index and SQL
-- functions), so they live only in this migration. Prisma leaves objects it
-- doesn't model alone; `prisma migrate diff` shows no drift.

-- Trigrams: ILIKE '%…%' and fuzzy matching for partial words and typos.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- The 'simple' configuration only lowercases: no stemming and no stop words,
-- so romanised Bhutanese ("ema datshi", "suja") and Dzongkha are indexed as
-- written. Title words weigh more than body words when ranking.
-- IMMUTABLE so it can back an index; lib/search.ts calls the same expression.
CREATE FUNCTION post_search_vector(title text, body text) RETURNS tsvector
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT setweight(to_tsvector('simple'::regconfig, coalesce(title, '')), 'A')
      || setweight(to_tsvector('simple'::regconfig, coalesce(body, '')), 'B')
$$;

CREATE INDEX "Post_search_vector_idx" ON "Post" USING GIN (post_search_vector("title", "body"));
CREATE INDEX "Post_title_trgm_idx" ON "Post" USING GIN ("title" gin_trgm_ops);
CREATE INDEX "Post_body_trgm_idx" ON "Post" USING GIN ("body" gin_trgm_ops);
