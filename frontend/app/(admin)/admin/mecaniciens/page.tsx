import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { getMechanics, getPlanningTemplateList } from "@/lib/plannings";
import { assignPlanningTemplateAction } from "@/app/actions/plannings";
import { AssignTemplateForm } from "@/components/admin/assign-template-form";

export const metadata: Metadata = { title: "Mécaniciens" };

export default async function MechanicsPage() {
	await requireAdmin();
	const [mechanics, templates] = await Promise.all([
		getMechanics(),
		getPlanningTemplateList(),
	]);
	const options = templates.map(({ id, label }) => ({ value: id, label }));

	return (
		<section>
			<h1 className="font-heading text-2xl font-extrabold text-navy">
				Mécaniciens
			</h1>
			<p className="mt-1 text-sm text-navy/70">
				Le modèle de planning détermine les créneaux proposés aux clients. Sans
				modèle, un mécanicien ne reçoit aucune réservation.
			</p>

			{mechanics.length === 0 ? (
				<p className="mt-6 text-sm text-navy/70">Aucun mécanicien actif.</p>
			) : (
				<ul className="mt-6 space-y-3">
					{mechanics.map((mechanic) => (
						<li
							key={mechanic.id}
							className="flex flex-wrap items-start justify-between gap-4 bg-white p-5 shadow-sm"
						>
							<div>
								<p className="font-heading font-bold text-navy">
									{mechanic.firstName} {mechanic.lastName}
								</p>
								<p className="mt-1 text-sm text-navy/60">{mechanic.email}</p>
							</div>
							<AssignTemplateForm
								action={assignPlanningTemplateAction.bind(null, mechanic.id)}
								currentTemplateId={mechanic.planningTemplate?.id ?? null}
								templates={options}
							/>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
