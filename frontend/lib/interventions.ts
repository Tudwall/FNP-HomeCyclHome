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
