"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wrench, CalendarClock } from "lucide-react";

const ITEMS = [
	{ href: "/admin/mecaniciens", label: "Mécaniciens", icon: Wrench },
	{ href: "/admin/plannings", label: "Plannings", icon: CalendarClock },
] as const;

export function AdminNav() {
	const pathname = usePathname();

	return (
		<nav aria-label="Administration" className="flex gap-2 md:flex-col">
			{ITEMS.map(({ href, label, icon: Icon }) => {
				const isActive = pathname.startsWith(href);

				return (
					<Link
						key={href}
						href={href}
						aria-current={isActive ? "page" : undefined}
						className={`flex items-center gap-2 rounded-sm px-3 py-2 text-sm font-medium transition-colors ${
							isActive
								? "bg-brand-soft text-brand"
								: "text-navy hover:bg-surface-alt"
						}`}
					>
						<Icon size={18} aria-hidden="true" />
						{label}
					</Link>
				);
			})}
		</nav>
	);
}
