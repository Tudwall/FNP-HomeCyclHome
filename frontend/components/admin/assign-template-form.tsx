"use client";

import { startTransition, useActionState, useId } from "react";
import type { FormState } from "@/app/actions/auth";
import { FormFeedback } from "../ui/form-feedback";

type AssignTemplateFormProps = {
	action: (prev: FormState, formData: FormData) => Promise<FormState>;
	currentTemplateId: number | null;
	templates: { value: number; label: string }[];
};

export function AssignTemplateForm({
	action,
	currentTemplateId,
	templates,
}: AssignTemplateFormProps) {
	const [state, formAction, isPending] = useActionState(action, {});
	const selectId = useId();

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				const formData = new FormData(e.currentTarget);
				startTransition(() => formAction(formData));
			}}
			className="space-y-2"
		>
			<div className="flex flex-wrap items-center gap-2">
				<label htmlFor={selectId} className="sr-only">
					Modèle de planning
				</label>
				<select
					id={selectId}
					name="templateId"
					defaultValue={currentTemplateId ?? ""}
					disabled={isPending}
					className="rounded-sm bg-surface-alt px-3 py-2 text-sm text-navy outline-none focus:ring-2 focus:ring-brand/40 disabled:opacity-60"
				>
					<option value="">Aucun modèle</option>
					{templates.map((template) => (
						<option key={template.value} value={template.value}>
							{template.label}
						</option>
					))}
				</select>
				<button
					type="submit"
					disabled={isPending}
					className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
				>
					{isPending ? "Enregistrement..." : "Enregistrer"}
				</button>
			</div>
			<FormFeedback error={state.message} success={state.success} />
		</form>
	);
}
