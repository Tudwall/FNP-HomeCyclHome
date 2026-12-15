import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { getPlanningTemplate } from "@/lib/plannings";
import { updatePlanningTemplateAction } from "@/app/actions/plannings";
import { PlanningTemplateForm } from "@/components/admin/planning-template-form";

export const metadata: Metadata = { title: "Modifier un modèle de planning" };

export default async function EditPlanningPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	await requireAdmin();
	const id = Number((await params).id);
	if (!Number.isInteger(id) || id <= 0) notFound();

	const template = await getPlanningTemplate(id);
	if (!template) notFound();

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
				{template.label}
			</h1>
			<PlanningTemplateForm
				action={updatePlanningTemplateAction.bind(null, template.id)}
				submitLabel="Enregistrer les modifications"
				defaultValues={template}
			/>
		</section>
	);
}
