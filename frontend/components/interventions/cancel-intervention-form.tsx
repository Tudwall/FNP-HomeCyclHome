"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/actions/auth";
import { FormFeedback } from "../ui/form-feedback";

export function CancelInterventionForm({
	action,
}: {
	action: (prev: FormState) => Promise<FormState>;
}) {
	const [state, formAction] = useActionState(action, {});

	return (
		<form
			action={formAction}
			onSubmit={(e) => {
				if (!window.confirm("Annuler cette intervention ?")) {
					e.preventDefault();
				}
			}}
			className="mt-3 space-y-2"
		>
			<FormFeedback error={state.message} />
			<CancelButton />
		</form>
	);
}

function CancelButton() {
	const { pending } = useFormStatus();

	return (
		<button
			type="submit"
			disabled={pending}
			className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
		>
			{pending ? "Annulation..." : "Annuler"}
		</button>
	);
}
