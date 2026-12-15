"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { FormState } from "@/app/actions/auth";
import type { PlanningPeriod } from "@/lib/plannings";
import type { PlanningTemplateInput } from "@/lib/schemas/planning";
import { DAYS, toTime } from "@/lib/planning-time";
import { Field } from "../ui/field";
import { FormFeedback } from "../ui/form-feedback";

type Row = { key: number; dayOfWeek: number; start: string; end: string };

type PlanningTemplateFormProps = {
	action: (prev: FormState, input: PlanningTemplateInput) => Promise<FormState>;
	submitLabel: string;
	defaultValues?: { label: string; periods: PlanningPeriod[] };
};

const NEW_ROW = { dayOfWeek: 1, start: "09:00", end: "12:00" };
const INPUT_CLASS =
	"rounded-sm bg-surface-alt px-3 py-2 text-sm text-navy outline-none focus:ring-2 focus:ring-brand/40";

export function PlanningTemplateForm({
	action,
	submitLabel,
	defaultValues,
}: PlanningTemplateFormProps) {
	const [state, formAction, isPending] = useActionState(action, {});
	const [label, setLabel] = useState(defaultValues?.label ?? "");
	const [rows, setRows] = useState<Row[]>(() =>
		(defaultValues?.periods ?? []).map((period, index) => ({
			key: index,
			dayOfWeek: period.dayOfWeek,
			start: toTime(period.startMinute),
			end: toTime(period.endMinute),
		})),
	);
	const nextKey = useRef(rows.length);

	const updateRow = (key: number, patch: Partial<Row>) =>
		setRows((current) =>
			current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
		);
	const removeRow = (key: number) =>
		setRows((current) => current.filter((row) => row.key !== key));
	const addRow = () => {
		const key = nextKey.current++;
		setRows((current) => [...current, { key, ...NEW_ROW }]);
	};

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				const periods = rows.map(({ dayOfWeek, start, end }) => ({
					dayOfWeek,
					start,
					end,
				}));
				startTransition(() => formAction({ label, periods }));
			}}
			className="mt-6 space-y-6 bg-white p-6 shadow-sm"
		>
			<FormFeedback error={state.message} />

			<Field
				label="Nom du modèle"
				name="label"
				value={label}
				onChange={(e) => setLabel(e.target.value)}
				maxLength={100}
				required
				errors={state.errors?.label}
			/>

			<fieldset className="space-y-3">
				<legend className="text-xs font-bold uppercase tracking-wider text-navy">
					Plages horaires
				</legend>
				{rows.length === 0 ? (
					<p className="text-sm text-navy/70">Aucune plage horaire.</p>
				) : (
					<ul className="space-y-2">
						{rows.map((row, index) => (
							<li key={row.key} className="flex flex-wrap items-center gap-2">
								<select
									aria-label={`Jour de la plage ${index + 1}`}
									value={row.dayOfWeek}
									onChange={(e) =>
										updateRow(row.key, { dayOfWeek: Number(e.target.value) })
									}
									className={INPUT_CLASS}
								>
									{DAYS.map((day) => (
										<option key={day.value} value={day.value}>
											{day.label}
										</option>
									))}
								</select>
								<input
									type="time"
									aria-label={`Début de la plage ${index + 1}`}
									value={row.start}
									onChange={(e) =>
										updateRow(row.key, { start: e.target.value })
									}
									required
									className={INPUT_CLASS}
								/>
								<span aria-hidden="true" className="text-navy/40">
									{" "}
									-{" "}
								</span>
								<input
									type="time"
									aria-label={`Fin de la plage ${index + 1}`}
									value={row.end}
									onChange={(e) => updateRow(row.key, { end: e.target.value })}
									required
									className={INPUT_CLASS}
								/>
								<button
									type="button"
									onClick={() => removeRow(row.key)}
									aria-label={`Supprimer la plage ${index + 1}`}
									className="rounded-sm p-2 text-navy/50 transition-colors hover:bg-red-50 hover:text-red-600"
								>
									<Trash2 size={16} aria-hidden="true" />
								</button>
							</li>
						))}
					</ul>
				)}

				{state.errors?.periods && (
					<p className="text-xs font-medium text-red-600">
						{state.errors.periods[0]}
					</p>
				)}

				<button
					type="button"
					onClick={addRow}
					className="inline-flex items-center gap-2 rounded-md border border-navy/20 px-3 py-2 text-sm font-medium text-navy transition-colors hover:border-brand hover:text-brand"
				>
					<Plus size={16} aria-hidden="true" />
					Ajouter une plage
				</button>
			</fieldset>

			<button
				type="submit"
				disabled={isPending}
				className="flex w-full items-center justify-center rounded-sm bg-brand px-5 py-4 text-sm font-semibold uppercase tracking-widest text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
			>
				{isPending ? "Un instant..." : submitLabel}
			</button>
		</form>
	);
}
