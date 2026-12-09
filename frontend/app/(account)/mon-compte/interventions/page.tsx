import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/session";
import {
	getMyInterventions,
	splitInterventions,
	type Intervention,
} from "@/lib/interventions";
import { InterventionCard } from "@/components/interventions/intervention-card";

export const metadata: Metadata = { title: "Mes interventions" };

function InterventionSection({
	title,
	interventions,
	empty,
}: {
	title: string;
	interventions: Intervention[];
	empty: string;
}) {
	return (
		<section className="mt-8">
			<h2 className="text-xs font-bold uppercase tracking-wider text-navy/50">
				{title}
			</h2>
			{interventions.length === 0 ? (
				<p className="mt-3 text-sm text-navy/70">{empty}</p>
			) : (
				<ul className="mt-3 space-y-3">
					{interventions.map((intervention) => (
						<li key={intervention.id}>
							<InterventionCard intervention={intervention} />
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

export default async function InterventionsPage() {
	await requireUser();
	const { upcoming, past } = splitInterventions(await getMyInterventions());

	return (
		<section>
			<div className="flex flex-wrap items-center justify-between gap-4">
				<h1 className="font-heading text-2xl font-extrabold text-navy">
					Mes interventions
				</h1>
				<Link
					href="/reserver"
					className="rounded-md bg-brand px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
				>
					Réserver
				</Link>
			</div>

			<InterventionSection
				title="À venir"
				interventions={upcoming}
				empty="Aucune intervention prévue."
			/>
			<InterventionSection
				title="Historique"
				interventions={past}
				empty="Aucune intervention passée."
			/>
		</section>
	);
}
