ALTER TABLE "intervention"
    ADD CONSTRAINT "intervention_cancelled_consistency_check"
    CHECK (("status" = 'cancelled') = ("cancelled_on" IS NOT NULL));