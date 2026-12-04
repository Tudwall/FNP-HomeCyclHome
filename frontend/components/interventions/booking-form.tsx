"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions/auth";
import { createInterventionAction } from "@/app/actions/interventions";
import type { SlotDay } from "@/lib/interventions";
import { SelectField } from "@/components/ui/select-field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormFeedback } from "@/components/ui/form-feedback";
import { SlotPicker } from "./slot-picker";

type Option = { value: number; label: string };

type BookingFormProps = {
	bikes: Option[];
	jobs: Option[];
	days: SlotDay[];
};

const INITIAL_STATE: FormState = {};

export function BookingForm({ bikes, jobs, days }: BookingFormProps) {
	const [state, formAction] = useActionState(
		createInterventionAction,
		INITIAL_STATE,
	);
	const [bikeId, setBikeId] = useState(
		bikes.length === 1 ? String(bikes[0].value) : "",
	);
	const [jobId, setJobId] = useState("");

	return (
		<form action={formAction} className="mt-6 space-y-6 bg-white p-6 shadow-sm">
			<FormFeedback error={state.message} success={state.success} />
			<SelectField
				id="bikeId"
				name="bikeId"
				label="Vélo"
				placeholder="Choisissez un vélo"
				options={bikes}
				value={bikeId}
				onChange={(e) => setBikeId(e.target.value)}
				required
				errors={state.errors?.bikeId}
			/>

			<SelectField
				id="jobId"
				name="jobId"
				label="Prestation"
				placeholder="Choisissez une prestation"
				options={jobs}
				value={jobId}
				onChange={(e) => setJobId(e.target.value)}
				required
				errors={state.errors?.jobId}
			/>
			<SlotPicker days={days} errors={state.errors?.startsAt} />

			<SubmitButton>Réserver</SubmitButton>
		</form>
	);
}
