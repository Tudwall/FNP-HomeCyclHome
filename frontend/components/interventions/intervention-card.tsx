import {
	formatSlot,
	isCancellable,
	type Intervention,
} from "@/lib/interventions";
import { priceFormat } from "@/lib/format";
import { CancelInterventionForm } from "./cancel-intervention-form";
import { cancelInterventionAction } from "@/app/actions/interventions";

const STATUS = {
	pending: { label: "Confirmée", className: "bg-brand-soft text-brand" },
	done: { label: "Effectuée", className: "bg-emerald-50 text-emerald-700" },
	cancelled: { label: "Annulée", className: "bg-zinc-100 text-zinc-500" },
} as const satisfies Record<
	Intervention["status"],
	{ label: string; className: string }
>;

export function InterventionCard({
	intervention,
}: {
	intervention: Intervention;
}) {
	const { status, startsAt, job, bike, payment } = intervention;
	const badge = STATUS[status];
	const amount = payment[0]?.amount;

	return (
		<article className="flex flex-wrap items-start justify-between gap-4 bg-white p-5 shadow-sm">
			<div>
				<p className="font-heading font-bold text-navy first-letter:uppercase">
					<time dateTime={startsAt}>{formatSlot(startsAt)}</time>
				</p>
				<p className="mt-1 text-sm text-navy/80">{job.name}</p>
				<p className="mt-1 text-sm text-navy/60">
					{bike.bikeModel.bikeBrand.name} {bike.bikeModel.name}
				</p>
			</div>
			<div className="text-right">
				<span
					className={`inline-block rounded-sm px-2 py-0.5 text-xs font-semibold ${badge.className}`}
				>
					{badge.label}
				</span>
				{amount && (
					<p className="mt-2 font-semibold text-navy">
						{priceFormat.format(Number(amount))}
					</p>
				)}
				{isCancellable(intervention) && (
					<CancelInterventionForm
						action={cancelInterventionAction.bind(null, intervention.id)}
					/>
				)}
			</div>
		</article>
	);
}
