INSERT INTO "role" ("id", "label") VALUES
    (1, 'admin'),
    (2, 'mechanic')
  ON CONFLICT ("id") DO NOTHING;