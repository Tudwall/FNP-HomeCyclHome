import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Politique de confidentialité" };

export default function ConfidentialitePage() {
	return (
		<LegalPage title="Politique de confidentialité" updatedAt="8 décembre 2026">
			<h2>Responsable du traitement</h2>
			<p>Pierre Laffaille, joignable à homecyclhome[at]outlook.com</p>

			<h2>Données collectées</h2>
			<ul>
				<li>Compte: prénom, nom, adresse e-mail, mot de passe.</li>
				<li>Adresse d&apos;intervention.</li>
				<li>Vélos: type, marque et modèle. </li>
				<li>
					Réservations: créneau, prestation choisie, mécanicien assigné,
					montant.
				</li>
			</ul>

			<h2>Finalité et base légale</h2>
			<p>
				Ces données servent uniquement à gérer votre compte et vos réservations.
				Leur traitement est nécessaire à l&apos;exécution du service que vous
				demandez (article 6.1.b du RGPD).
			</p>

			<h2>Destinataires</h2>
			<p>
				Seul le mécanicien assigné à une réservation accède aux informations
				nécessaires à l&apos;intervention. Aucune donnée n&apos;est vendue ni
				transmise à des tiers.
			</p>

			<h2>Hébergement et durée de conservation</h2>
			<p>
				Les données sont hébergées en France et conservées jusqu&apos;à la
				suppression de votre compte.
			</p>

			<h2>Cookies</h2>
			<p>
				Le site dépose un seul cookie <code>access_token</code>, qui maintient
				votre session pendant une heure après la connexion. Il est strictement
				nécessaire au fonctionnement du service: aucun cookie publicitaire ni de
				mesure d&apos;audience n&apos;est utilisé.
			</p>

			<h2>Vos droits</h2>
			<p>
				Vous disposez d&apos;un droit d&apos;accès, de rectification,
				d&apos;effacement, de limitation, de portabilité et d&apos;opposition.
				Pour l&apos;exercer, écrivez à homecyclhome[at]outlook.com. Vous pouvez
				aussi adresser une réclamation à la{" "}
				<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">
					CNIL
				</a>
			</p>
		</LegalPage>
	);
}
