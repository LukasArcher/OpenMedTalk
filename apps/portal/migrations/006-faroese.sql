ALTER TABLE editorial.contributor DROP CONSTRAINT contributor_languages_check;
ALTER TABLE editorial.contributor ADD CONSTRAINT contributor_languages_check
  CHECK (jsonb_typeof(languages) = 'array' AND jsonb_array_length(languages) <= 46);
