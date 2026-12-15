import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { createPlanningTemplateAction } from "@/app/actions/plannings";
import { PlanningTemplateForm } from "@/components/admin/planning-template-form";

export const metadata: Metadata = { title: "Nouveau modèle de planning" };

export default async function NewPlanningPage() {
	await requireAdmin();

	return (
		<section className="max-w-xl">
			<Link
				href="/admin/plannings"
				className="inline-flex items-center gap-1 text-sm text-navy/70 transition-colors hover:text-brand"
			>
				<ArrowLeft size={16} aria-hidden="true" />
				Modèles de planning
			</Link>
			<h1 className="mt-4 font-heading text-2xl font-extrabold text-navy">
				Nouveau modèle
			</h1>
			<PlanningTemplateForm
				action={createPlanningTemplateAction}
				submitLabel="Créer le modèle"
			/>
		</section>
	);
}
