import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Conditions d'utilisation" };

export default function ConditionsPages() {
	return (
		<LegalPage title="Conditions d'utilisation" updatedAt="8 décembre 2026">
			<h2>Objet</h2>
			<p>
				Ces conditions encadrent l&apos;utilisation de HomeCyclHome, un projet
				pédagogique de démonstration d&apos;un service de réparations de vélos à
				domicile dans la métropole de Lyon.
			</p>

			<h2>Compte utilisateur</h2>
			<ul>
				<li>Vous vous engagez à fournir des informations exactes.</li>
				<li>
					Vous êtes responsable de la confidentialité de votre mot de passe.
				</li>
				<li>
					Un compte peut être supprimé à tout moment, sur demande ou en cas
					d&apos;abus.
				</li>
			</ul>

			<h2>Réservations</h2>
			<p>
				Les réservations effectuées sur le site sont fictives : elles
				n&apos;engagent aucune intervention, aucun déplacement et aucun
				paiement.
			</p>

			<h2>Disponibilité</h2>
			<p>
				Le service est fourni en l&apos;état, sans garantie de disponibilité.
				Les données peuvent être réinitialisées à tout moment.
			</p>

			<h2>Données personnelles</h2>
			<p>
				Voir la{" "}
				<Link href="/confidentialite">politique de confidentialité</Link>
			</p>

			<h2>Droit applicable</h2>
			<p>Ces conditions sont soumises au droit français.</p>
		</LegalPage>
	);
}
