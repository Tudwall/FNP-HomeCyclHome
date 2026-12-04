"use client";

import { useState } from "react";
import { DayPicker } from "react-day-picker";
import { fr } from "react-day-picker/locale";
import type { SlotDay } from "@/lib/interventions";

type SlotPickerProps = {
	days: SlotDay[];
	errors?: string[];
};

const pad = (n: number) => String(n).padStart(2, "0");

function toKey(date: Date) {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromKey(key: string) {
	const [year, month, day] = key.split("-").map(Number);
	return new Date(year, month - 1, day);
}

const NAV_BUTTON =
	"rounded-sm p-1.5 text-navy transition-colors hover:bg-white disabled:opacity-30 aria-disabled:opacity-30";

export function SlotPicker({ days, errors }: SlotPickerProps) {
	const [date, setDate] = useState(days[0]?.date);
	const day = days.find((d) => d.date === date);
	const error = errors?.[0];

	if (days.length === 0 || !date) {
		return (
			<p className="text-sm text-navy/70">
				Aucun créneau disponible pour le moment.
			</p>
		);
	}

	const available = new Set(days.map((d) => d.date));

	return (
		<fieldset
			className="min-w-0 space-y-4"
			aria-describedby={error ? "startsAt-error" : undefined}
		>
			<legend className="text-xs font-bold uppercase tracking-wider text-navy">
				Créneau
			</legend>

			<div className="rounded-sm bg-surface-alt p-4">
				<DayPicker
					mode="single"
					required
					locale={fr}
					selected={fromKey(date)}
					onSelect={(selected) => setDate(toKey(selected))}
					disabled={(d) => !available.has(toKey(d))}
					startMonth={fromKey(days[0].date)}
					endMonth={fromKey(days[days.length - 1].date)}
					classNames={{
						root: "relative",
						nav: "absolute inset-x-0 top-0 flex h-9 items-center justify-between",
						button_previous: NAV_BUTTON,
						button_next: NAV_BUTTON,
						chevron: "size-4 fill-current",
						month_caption:
							"flex h-9 items-center justify-center font-heading font-bold capitalize text-navy",
						month_grid: "mt-3 w-full border-collapse",
						weekday: "pb-2 text-xs font-semibold uppercase text-navy/50",
						day: "p-0.5 text-center",
						day_button:
							"w-full rounded-sm bg-white py-2 text-sm font-semibold text-navy transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
						selected:
							"[&>button]:bg-brand [&>button]:text-white [&>button]:hover:bg-brand",
						disabled:
							"[&>button]:cursor-not-allowed [&>button]:bg-transparent [&>button]:font-normal [&>button]:text-navy/30 [&>button]:hover:bg-transparent",
						today: "[&>button]:underline [&>button]:underline-offset-4",
					}}
				/>
			</div>

			{day && (
				<div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
					{day.slots.map((slot) => (
						<label
							key={slot.startsAt}
							className="relative cursor-pointer rounded-sm bg-surface-alt py-2 text-center text-sm font-medium text-navy transition-colors hover:bg-brand-soft has-checked:bg-brand has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-brand/40"
						>
							<input
								type="radio"
								name="startsAt"
								value={slot.startsAt}
								required
								className="sr-only"
							/>
							{slot.time}
						</label>
					))}
				</div>
			)}

			{error && (
				<p id="startsAt-error" className="text-xs font-medium text-red-600">
					{error}
				</p>
			)}
		</fieldset>
	);
}
