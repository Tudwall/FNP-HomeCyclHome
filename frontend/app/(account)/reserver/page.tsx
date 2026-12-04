import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { getMyBikes } from "@/lib/bikes";
import { getMyAddress } from "@/lib/address";
import { getJobs } from "@/lib/catalog";
import { getAvailableSlots, groupSlotsByDay } from "@/lib/interventions";
import { BookingForm } from "@/components/interventions/booking-form";
import { BookingPrerequisite } from "@/components/interventions/booking-prerequisite";

export const metadata: Metadata = { title: "Réserver une intervention" };

const priceFormat = new Intl.NumberFormat("fr-FR", {
	style: "currency",
	currency: "EUR",
});

function missingPrerequisite(hasBike: boolean, hasAddress: boolean) {
	if (!hasBike) {
		return {
			message: "Ajoutez d'abord le vélo à réparer.",
			href: "/mon-compte/velos/nouveau",
			linkLabel: "Ajouter un vélo",
		};
	}
	if (!hasAddress) {
		return {
			message: "Renseignez l'adresse où le mécanicien doit intervenir.",
			href: "/mon-compte",
			linkLabel: "Renseigner mon adresse",
		};
	}
	return null;
}

export default async function BookingPage() {
	await requireUser();
	const [bikes, address, jobs, slots] = await Promise.all([
		getMyBikes(),
		getMyAddress(),
		getJobs(),
		getAvailableSlots(),
	]);
	const missing = missingPrerequisite(bikes.length > 0, address !== null);

	return (
		<section className="max-w-xl">
			<h1 className="font-heading text-2xl font-extrabold text-navy">
				Réserver une intervention
			</h1>
			{missing ? (
				<BookingPrerequisite {...missing} />
			) : (
				<BookingForm
					bikes={bikes.map((b) => ({
						value: b.id,
						label: `${b.bikeModel.bikeBrand.name} - ${b.bikeModel.name} ${b.bikeType.name}`,
					}))}
					jobs={jobs.map((j) => ({
						value: j.id,
						label: `${j.name}: ${priceFormat.format(Number(j.price))}`,
					}))}
					days={groupSlotsByDay(slots)}
				/>
			)}
		</section>
	);
}
