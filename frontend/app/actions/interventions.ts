"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError, apiFetch } from "@/lib/api";
import { formatSlot } from "@/lib/interventions";
import { interventionSchema } from "@/lib/schemas/intervention";
import type { FormState } from "./auth";

const BOOKING_ERRORS: Record<number, string> = {
	400: "Ce créneau n'est plus disponible. Choisissez-en un autre.",
	403: "Vous avez atteint le nombre maximum de réservations à venir.",
	404: "Ce vélo ou cette prestation est introuvable.",
	409: "Ce créneau vient d'être réservé. Choisissez-en un autre.",
	422: "Renseignez votre adresse avant de réserver.",
};

export async function createInterventionAction(
	_prev: FormState,
	formData: FormData,
): Promise<FormState> {
	const parsed = interventionSchema.safeParse({
		bikeId: formData.get("bikeId"),
		jobId: formData.get("jobId"),
		startsAt: formData.get("startsAt"),
	});
	if (!parsed.success) {
		return { errors: z.flattenError(parsed.error).fieldErrors };
	}

	let booking: { startsAt: string };
	try {
		booking = await apiFetch("/interventions", {
			method: "POST",
			body: parsed.data,
		});
	} catch (error) {
		if (error instanceof ApiError) {
			if (error.status === 401) redirect("/connexion");
			revalidatePath("/reserver");
			return {
				message:
					BOOKING_ERRORS[error.status] ??
					"Impossible de réserver pour le moment. Réessayez.",
			};
		}
		throw error;
	}
	revalidatePath("/reserver");
	return {
		success: `Réservation confirmée pour le ${formatSlot(booking.startsAt)}`,
	};
}

const CANCEL_ERRORS: Record<number, string> = {
	404: "Cette intervention est introuvable.",
	409: "Cette intervention ne peut plus être annulée (moins d'une heure avant le début).",
};

export async function cancelInterventionAction(
	id: number,
	_prev: FormState,
): Promise<FormState> {
	try {
		await apiFetch(`/interventions/${id}/cancel`, { method: "POST" });
	} catch (error) {
		if (error instanceof ApiError) {
			if (error.status === 401) redirect("/connexion");
			revalidatePath("/mon-compte/interventions");
			return {
				message:
					CANCEL_ERRORS[error.status] ??
					"Impossible d'annuler pour le moment. Réessayez.",
			};
		}
		throw error;
	}
	revalidatePath("/mon-compte/interventions");
	revalidatePath("/reserver");
	return {};
}
