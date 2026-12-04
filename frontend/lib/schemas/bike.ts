import { z } from "zod";
import { selectedId } from "./common";

export const bikeSchema = z.object({
	bikeModelId: selectedId("Choisissez un modèle"),
	typeId: selectedId("Choisissez un type de vélo"),
});

export type BikeInput = z.infer<typeof bikeSchema>;
