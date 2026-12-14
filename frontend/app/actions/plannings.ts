"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError, apiFetch } from "@/lib/api";
import { selectedId } from "@/lib/schemas/common";
import type { FormState } from "./auth";

const templateIdSchema = z.union([
	z.literal("").transform(() => null),
	selectedId("Modèle invalide"),
]);

const ASSIGN_ERRORS: Record<number, string> = {
	400: "Ce modèle n'existe plus.",
	403: "Accès réservé aux administrateurs.",
	404: "Ce mécanicien est introuvable.",
};

export async function assignPlanningTemplateAction(
	mechanicId: number,
	_prev: FormState,
	formData: FormData,
): Promise<FormState> {
	const parsed = templateIdSchema.safeParse(formData.get("templateId"));
	if (!parsed.success) return { message: "Modèle invalide." };

	try {
		await apiFetch(`/mechanics/${mechanicId}/planning-template`, {
			method: "PUT",
			body: { templateId: parsed.data },
		});
	} catch (error) {
		if (error instanceof ApiError) {
			if (error.status === 401) redirect("/connexion");
			return {
				message:
					ASSIGN_ERRORS[error.status] ?? "Impossible d'enregistrer, réessayez.",
			};
		}
		throw error;
	}

	revalidatePath("/admin/mecaniciens");
	revalidatePath("/reserver");
	return { success: "Modèle enregistré." };
}
