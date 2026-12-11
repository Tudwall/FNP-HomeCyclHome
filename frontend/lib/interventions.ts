import "server-only";
import { cache } from "react";
import { apiFetch } from "./api";

export type Slot = { startsAt: string; endsAt: string };

export type SlotDay = {
	date: string;
	label: string;
	slots: { startsAt: string; time: string }[];
};

const TIMEZONE = "Europe/Paris";

const dayFormat = new Intl.DateTimeFormat("fr-FR", {
	weekday: "long",
	day: "numeric",
	month: "long",
	timeZone: TIMEZONE,
});

const timeFormat = new Intl.DateTimeFormat("fr-FR", {
	hour: "2-digit",
	minute: "2-digit",
	timeZone: TIMEZONE,
});

const dateParts = new Intl.DateTimeFormat("fr-FR", {
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	timeZone: TIMEZONE,
});

function toDateKey(date: Date) {
	const parts = Object.fromEntries(
		dateParts.formatToParts(date).map((p) => [p.type, p.value]),
	);
	return `${parts.year}-${parts.month}-${parts.day}`;
}

export const getAvailableSlots = cache(() =>
	apiFetch<Slot[]>("/interventions/slots"),
);

export type InterventionStatus = "pending" | "done" | "cancelled";

export type Intervention = {
	id: number;
	status: InterventionStatus;
	startsAt: string;
	endsAt: string;
	job: { name: string };
	bike: {
		id: number;
		bikeModel: { name: string; bikeBrand: { name: string } };
	};
	payment: { amount: string; status: "awaiting" | "processed" }[];
};

export const getMyInterventions = cache(() =>
	apiFetch<Intervention[]>("/interventions"),
);

export function splitInterventions(
	interventions: Intervention[],
	now = Date.now(),
) {
	const isUpcoming = (i: Intervention) =>
		i.status === "pending" && Date.parse(i.endsAt) > now;
	return {
		upcoming: interventions.filter(isUpcoming).toReversed(),
		past: interventions.filter((i) => !isUpcoming(i)),
	};
}

export function groupSlotsByDay(slots: Slot[]): SlotDay[] {
	const days = Map.groupBy(slots, (slot) => toDateKey(new Date(slot.startsAt)));
	return Array.from(days, ([date, daySlots]) => ({
		date,
		label: dayFormat.format(new Date(daySlots[0].startsAt)),
		slots: daySlots.map(({ startsAt }) => ({
			startsAt,
			time: timeFormat.format(new Date(startsAt)),
		})),
	}));
}

export function formatSlot(startsAt: string) {
	const date = new Date(startsAt);
	return `${dayFormat.format(date)} à ${timeFormat.format(date)}`;
}

const CANCEL_LEAD_MS = 60 * 60 * 1000;

export function isCancellable(intervention: Intervention, now = Date.now()) {
	return (
		intervention.status === "pending" &&
		Date.parse(intervention.startsAt) >= now + CANCEL_LEAD_MS
	);
}
