ALTER TABLE "sow" ADD CONSTRAINT "sow_distinct_people" CHECK (
        "sow"."exec_manager" <> "sow"."director_ga"
        AND "sow"."exec_manager" <> "sow"."exec_director"
        AND "sow"."director_ga" <> "sow"."exec_director"
    );