import "server-only";
import { cache } from "react";
import { apiFetch } from "./api";

export type PlanningPeriod = {
	dayOfWeek: number;
	startMinute: number;
	endMinute: number;
};

export type PlanningTemplate = {
	id: number;
	label: string;
	periods: PlanningPeriod[];
};

export type Mechanic = {
	id: number;
	firstName: string;
	lastName: string;
	email: string;
	planningTemplate: { id: number; label: string } | null;
};

export const getMechanics = cache(() => apiFetch<Mechanic[]>("/mechanics"));

export const getPlanningTemplateList = cache(() =>
	apiFetch<PlanningTemplate[]>("/planning-templates"),
);

export const getPlanningTemplate = cache(
	async (id: number): Promise<PlanningTemplate | null> =>
		(await getPlanningTemplateList()).find((template) => template.id === id) ??
		null,
);
