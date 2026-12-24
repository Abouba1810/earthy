import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl bg-canvas px-6 py-10 text-[15px] leading-relaxed text-primary">
      <Link href="/" className="text-sm text-accent hover:underline">
        ← Earthy
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Conditions d&apos;utilisation et confidentialité</h1>
      <h2 className="mt-6 text-lg font-semibold">1. Compte et âge</h2>
      <p className="mt-2 text-secondary">
        Earthy est destiné aux personnes de 13 ans et plus. Les utilisateurs mineurs disposent de protections renforcées :
        profil privé par défaut, pas de partage public de position exacte et pas de messagerie privée entre inconnus.
      </p>
      <h2 className="mt-5 text-lg font-semibold">2. Données et confidentialité</h2>
      <p className="mt-2 text-secondary">
        Ton profil est privé par défaut. La géolocalisation est facultative. Les coordonnées exactes d&apos;une découverte ne sont
        jamais publiées. Une localisation publique est approximative et le partage peut être désactivé à tout moment. Tu peux
        supprimer tes découvertes.
      </p>
      <h2 className="mt-5 text-lg font-semibold">3. Contenus et intelligence artificielle</h2>
      <p className="mt-2 text-secondary">
        L&apos;analyse IA est une aide, pas une preuve. Elle ne remplace jamais la validation d&apos;une organisation. Les photos ne
        doivent pas identifier des personnes sans leur accord. Tu peux signaler tout contenu inapproprié.
      </p>
      <h2 className="mt-5 text-lg font-semibold">4. Impact Passport et certificats</h2>
      <p className="mt-2 text-secondary">
        L&apos;Impact Passport est un relevé personnel de contributions validées. Il ne constitue ni un diplôme scolaire, ni une
        certification professionnelle automatique. Seules les organisations partenaires peuvent cosigner un Mission Certificate.
      </p>
      <h2 className="mt-5 text-lg font-semibold">5. Sécurité des mineurs</h2>
      <p className="mt-2 text-secondary">
        Les missions proposées sont adaptées à l&apos;âge des participants. Les missions physiques indiquent leurs consignes de
        sécurité et, si nécessaire, une supervision est requise.
      </p>
    </main>
  );
}
