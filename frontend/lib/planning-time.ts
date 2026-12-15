import type { PlanningPeriod } from "./plannings";

export const DAYS = [
	{ value: 1, label: "Lundi" },
	{ value: 2, label: "Mardi" },
	{ value: 3, label: "Mercredi" },
	{ value: 4, label: "Jeudi" },
	{ value: 5, label: "Vendredi" },
	{ value: 6, label: "Samedi" },
	{ value: 7, label: "Dimanche" },
] as const;

const pad = (n: number) => String(n).padStart(2, "0");

export function toTime(minutes: number): string {
	return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function toMinutes(time: string): number {
	const [hours, minutes] = time.split(":").map(Number);
	return hours * 60 + minutes;
}

export function groupPeriodsByDay(periods: PlanningPeriod[]) {
	return DAYS.map(({ value, label }) => ({
		label,
		ranges: periods
			.filter((period) => period.dayOfWeek === value)
			.map(
				(period) => `${toTime(period.startMinute)}-${toTime(period.endMinute)}`,
			),
	})).filter((day) => day.ranges.length > 0);
}
