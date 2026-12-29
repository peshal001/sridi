import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description: 'Terms of use, listing rules and the legal ownership disclaimer for the Sridi demonstration platform.',
};

export default function TermsPage() {
  return (
    <div className="container max-w-4xl py-12 sm:py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Legal · Last updated December 2026</p>
      <h1 className="mt-3 font-serif text-4xl font-bold sm:text-5xl">Terms & Conditions</h1>
      <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        Sridi is a TU BCA academic demonstration project. All listings, prices, user profiles and contact details are
        demonstration data and are not real estate offers or legal records.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-muted-foreground">
        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">1. Acceptance of terms</h2>
          <p>
            By accessing or using the Sridi website you agree to these terms. If you do not agree, please do not use
            the platform. These terms govern the demonstration system only.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">2. Nature of the service</h2>
          <p>
            Sridi provides an online catalogue where sellers can submit property information for administrative
            review and buyers can search, save, compare and inquire about listings. Sridi is not a licensed
            real-estate brokerage, valuer, surveyor, escrow agent, notary or legal adviser. It does not broker
            transactions, collect payments, prepare sale deeds or guarantee any outcome.
          </p>
        </section>

        <section className="rounded-lg border-2 border-gold/60 bg-secondary/60 p-6 text-foreground">
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold">
            <ShieldAlert className="h-5 w-5 text-gold" /> 3. Ownership verification disclaimer
          </h2>
          <p className="mt-3 text-sm leading-relaxed">
            <strong>Administrative approval of a listing on Sridi does not certify legal ownership, land title,
            boundary correctness, tax clearance, encumbrance-free status or the legal right to sell.</strong>
            Approval reflects only an administrative check of submitted content completeness and suitability.
          </p>
          <p className="mt-3 text-sm leading-relaxed">
            Before making any payment, advance, deposit or binding commitment, buyers must independently verify
            ownership through official records (including lalpurja, char killa and land revenue records), confirm
            boundaries on site, check for mortgages, disputes or restrictions, and obtain independent legal advice.
            Sridi and its academic operators are not responsible for losses arising from reliance on listing content.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">4. Account responsibilities</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>Provide accurate account details and keep your password confidential.</li>
            <li>Use the role-appropriate features: sellers publish their own listings, buyers send inquiries, administrators moderate content.</li>
            <li>Do not impersonate another person, submit false ownership claims or scrape the catalogue.</li>
            <li>You are responsible for activity conducted under your account.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">5. Listing standards</h2>
          <p>
            Submitted listings must describe the property honestly, use accurate prices in Nepalese rupees and
            correct area units, and include only photographs and text the seller has the right to use. Listings may be
            approved, rejected or removed by an administrator if they are incomplete, duplicated, misleading,
            inappropriate or reported. Listing status may change to reserved or sold; buyers should confirm current
            availability directly with the seller.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">6. Communications and user content</h2>
          <p>
            Inquiries and messages are intended for property questions only. Do not send spam, discriminatory content,
            threats, fraudulent payment instructions or sensitive identification or banking information. Reports of
            inaccurate listings may be submitted using the Report listing control and are reviewed by administrators.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">7. Intellectual property</h2>
          <p>
            The Sridi interface, text and demonstration assets are provided for educational use as part of a TU BCA
            project. Property photographs and descriptions remain the responsibility of the submitting user. Do not
            copy or republish platform content for commercial purposes without permission.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">8. Disclaimer of warranties and liability</h2>
          <p>
            The platform is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; for demonstration purposes,
            without warranties of any kind, express or implied. To the maximum extent permitted by law, Sridi and its
            academic project contributors are not liable for any direct, indirect or consequential loss arising from
            use of the website, reliance on demonstration listings, communication between users, or any property
            transaction.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">9. Suspension and changes</h2>
          <p>
            Administrators may suspend accounts or remove listings that violate these terms. These terms may be
            updated as the academic project develops; continued use after an update constitutes acceptance.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">10. Governing law and contact</h2>
          <p>
            These terms are governed by the laws of Nepal. For questions about this demonstration project or these
            terms, see the <Link href="/contact" className="font-semibold text-primary underline">Contact page</Link>.
            The contact details shown there are illustrative academic project details.
          </p>
        </section>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild><Link href="/properties">Browse demonstration listings</Link></Button>
        <Button asChild variant="outline"><Link href="/privacy-policy">Privacy Policy</Link></Button>
        <Button asChild variant="ghost"><Link href="/faq">FAQ</Link></Button>
      </div>
    </div>
  );
}
