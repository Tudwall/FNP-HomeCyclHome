type LegalPageProps = {
	title: string;
	updatedAt: string;
	children: React.ReactNode;
};

export function LegalPage({ title, updatedAt, children }: LegalPageProps) {
	return (
		<div className="bg-surface">
			<article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
				<h1 className="font-heading text-3xl font-extrabold text-navy">
					{title}
				</h1>
				<p className="mt-2 text-sm text-navy/60">
					Dernière mise à jour : {updatedAt}
				</p>
				<div className="mt-10 space-y-4 text-sm leading-relaxed text-navy/80 [&_a]:font-semibold [&_a]:text-navy [&_a]:hover:text-brand [&_h2]:pt-6 [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-navy [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
					{children}
				</div>
			</article>
		</div>
	);
}
