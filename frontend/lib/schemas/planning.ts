import { z } from "zod";
import { toMinutes } from "../planning-time";

const timeSchema = z
	.string()
	.regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide")
	.transform(toMinutes);

const periodSchema = z
	.object({
		dayOfWeek: z.number().int().min(1).max(7),
		start: timeSchema,
		end: timeSchema,
	})
	.refine((period) => period.end > period.start, {
		message: "Chaque plage doit finir après son début",
	})
	.transform(({ dayOfWeek, start, end }) => ({
		dayOfWeek,
		startMinute: start,
		endMinute: end,
	}));

export const planningTemplateSchema = z.object({
	label: z
		.string()
		.trim()
		.min(1, "Nom requis")
		.max(100, "100 caractères maximum"),
	periods: z
		.array(periodSchema)
		.min(1, "Ajoutez au moins une plage horaire")
		.max(50, "50 plages maximum"),
});

export type PlanningTemplateInput = z.input<typeof planningTemplateSchema>;
