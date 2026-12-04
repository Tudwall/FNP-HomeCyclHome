import { z } from "zod";
import { selectedId } from "./common";

const SLOT_REQUIRED = "Choisissez un créneau";

export const interventionSchema = z.object({
	bikeId: selectedId("Choisissez un vélo"),
	jobId: selectedId("Choisissez une prestation"),
	startsAt: z.string({ error: SLOT_REQUIRED }).min(1, SLOT_REQUIRED),
});
