import Link from "next/link";

type BookingPrerequisiteProps = {
	message: string;
	href: string;
	linkLabel: string;
};

export function BookingPrerequisite({
	message,
	href,
	linkLabel,
}: BookingPrerequisiteProps) {
	return (
		<div className="mt-6 bg-white p-6 shadow-sm">
			<p className="text-navy/80">{message}</p>
			<Link
				href={href}
				className="mt-4 inline-flex rounded-sm bg-brand px-5 py-3 text-sm font-semibold uppercase tracking-widest text-white transition-colors hover:bg-brand-hover"
			>
				{linkLabel}
			</Link>
		</div>
	);
}
