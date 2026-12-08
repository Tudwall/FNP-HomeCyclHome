import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Mentions légales" };

export default function MentionsLegalesPages() {
	return (
		<LegalPage title="Mentions légales" updatedAt="8 décembre 2026">
			<h2>Nature du site</h2>
			<p>
				HomeCyclHome est un projet pédagogique réalisé dans le cadre de la
				formation CDA spécialisation IA de la Fabrique Numérique Paloise. Aucune
				prestation réelle n&apos;est vendue : les réservations ne donnent lieu à
				aucune intervention ni à aucun paiement.
			</p>

			<h2>Éditeur et responsable de publication</h2>
			<p>
				Pierre Laffaille
				<br />
				Contact: homecyclhome[at]outlook.com
			</p>

			<h2>Hébergement</h2>
			<p>
				Le site est hébergé sur un serveur personnel administré par le
				responsable de publication, situé en France.
			</p>

			<h2>Propriété intellectuelle</h2>
			<p>
				Les textes et le code du site sont la propriété de leur auteur. Les
				images proviennent de sources libres de droit.
			</p>

			<h2>Données personnelles</h2>
			<p>
				Le traitement de vos données est décrit dans la{" "}
				<Link href="/confidentialite">politique de confidentialité</Link>
			</p>
		</LegalPage>
	);
}
