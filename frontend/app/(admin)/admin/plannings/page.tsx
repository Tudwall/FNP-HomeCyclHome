import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { getPlanningTemplateList } from "@/lib/plannings";
import { groupPeriodsByDay } from "@/lib/planning-time";

export const metadata: Metadata = { title: "Modèles de planning" };

export default async function PlanningsPage() {
	await requireAdmin();
	const templates = await getPlanningTemplateList();

	return (
		<section>
			<div className="flex flex-wrap items-center justify-between gap-4">
				<h1 className="font-heading text-2xl font-extrabold text-navy">
					Modèles de planning
				</h1>
				<Link
					href="/admin/plannings/nouveau"
					className="inline-flex items-center gap-2 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
				>
					<Plus size={16} aria-hidden="true" />
					Nouveau modèle
				</Link>
			</div>

			{templates.length === 0 ? (
				<p className="mt-6 text-sm text-navy/70">Aucun modèle.</p>
			) : (
				<ul className="mt-6 grid gap-4 sm:grid-cols-2">
					{templates.map((template) => (
						<li key={template.id}>
							<Link
								href={`/admin/plannings/${template.id}`}
								className="block bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
							>
								<p className="font-heading font-bold text-navy">
									{template.label}
								</p>
								<dl className="mt-3 space-y-1 text-sm">
									{groupPeriodsByDay(template.periods).map((day) => (
										<div key={day.label} className="flex gap-3">
											<dt className="w-20 text-navy/60">{day.label}</dt>
											<dd className="text-navy">{day.ranges.join(", ")}</dd>
										</div>
									))}
								</dl>
							</Link>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
