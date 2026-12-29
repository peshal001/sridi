import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronDown, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description: 'Answers about Sridi listings, administrator review, ownership verification, accounts, inquiries and reporting.',
};

const GENERAL = [
  {
    q: 'What is Sridi?',
    a: 'Sridi is a Real Estate Management System developed as a TU BCA academic demonstration project. It lets users browse houses, apartments, commercial spaces and land across Nepal, filter and compare listings, and send direct inquiries to sellers.',
  },
  {
    q: 'Are the listings and user profiles real?',
    a: 'No. All properties, prices, photographs, seller profiles, office contact details and testimonials are demonstration data created for this academic project. Nothing on Sridi constitutes a real offer to sell or buy property.',
  },
  {
    q: 'Who can use the platform?',
    a: 'Visitors can browse and search without an account. Registering as a buyer unlocks saved properties, inquiries, conversations and recently viewed listings. Registering as a seller allows creating and submitting property listings for review. Administrators review submitted listings and handle reports.',
  },
  {
    q: 'What does administrator approval mean?',
    a: 'An administrator checks that a submitted listing has complete information and suitable content before publishing it in the public catalogue. Approval is strictly an administrative content review.',
  },
  {
    q: 'Does administrative approval certify legal ownership?',
    a: 'No. Administrative approval does not certify legal ownership, land title, boundary accuracy, tax status or freedom from disputes. Buyers must independently verify ownership documents such as lalpurja and char killa, check government revenue records, and consult qualified legal counsel before making any payment.',
  },
];

const SEARCH_AND_LISTINGS = [
  {
    q: 'How do I search for properties?',
    a: 'Use the homepage search box (province, district, type, budget and keyword), or open All Properties or Advanced Search. First choose a province and its district dropdown lists only districts in that province. You can also filter by category, municipality, price range, area in local units (Aana, Ropani, Kattha, Bigha, Dhur, sq. ft., sq. m.), bedrooms, bathrooms, land use, road surface, road access, parking, furnishing, amenities, featured flag, public status and listing date, and sort by newest, most viewed, price, area or oldest.',
  },
  {
    q: 'How are land areas measured and converted?',
    a: 'Listings display area in the local unit supplied by the seller (such as Aana, Ropani, Bigha, Kattha, Dhur, sq. ft. or sq. m.) along with the equivalent area in square feet. In Advanced Search you can enter minimum and maximum area in your preferred unit — values are converted to square feet automatically so different listings compare consistently.',
  },
  {
    q: 'Can I compare properties?',
    a: 'Yes. On any property detail page, choose Compare to add it to your comparison list (up to three properties). The list is stored in your browser so it remains available while you browse.',
  },
  {
    q: 'What do listing statuses mean?',
    a: 'Approved listings are published publicly. Reserved and sold listings may remain visible for context but are marked with their status. Draft, pending and rejected listings are visible only to the seller and administrators.',
  },
  {
    q: 'Why is a listing showing no contact phone number or email?',
    a: 'For published listings, direct seller contact details may be withheld by the platform for privacy. Use the inquiry form on the property detail page to contact the seller through Sridi instead.',
  },
];

const ACCOUNTS_AND_SAFETY = [
  {
    q: 'How do I contact a seller about a property?',
    a: 'Sign in, open the property detail page and send an inquiry with your message. Sridi creates a conversation tied to that property so both parties can continue the discussion in their dashboards.',
  },
  {
    q: 'Can I save properties for later?',
    a: 'Yes. Signed-in users can save properties using the heart button on a property card or the Save property button on the detail page. Saved properties appear in the buyer workspace.',
  },
  {
    q: 'How do I report an inaccurate or suspicious listing?',
    a: 'Sign in, open the listing and select Report listing. Choose a reason such as incorrect price, misleading photos, duplicate listing or suspicious advertisement, and optionally add details. Administrators review submitted reports.',
  },
  {
    q: 'How is my information used?',
    a: 'Account details and platform interactions are used to operate Sridi (authentication, inquiries, saved properties and review tools). Comparison and recently viewed lists are kept locally in your browser. See the Privacy Policy for full details.',
  },
  {
    q: 'Does Sridi handle payments or legal transfers?',
    a: 'No. Sridi is a discovery and demonstration platform only. It does not process payments, hold funds, draft agreements, conduct title searches or provide legal advice.',
  },
];

function FaqGroup({ title, items }: { title: string; items: { q: string; a: string }[] }) {
  return (
    <section className="mt-10">
      <h2 className="font-serif text-2xl font-bold">{title}</h2>
      <div className="mt-4 divide-y rounded-lg border bg-white">
        {items.map(({ q, a }) => (
          <details key={q} className="group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold marker:hidden">
              {q}
              <ChevronDown className="h-4 w-4 shrink-0 text-gold transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-3 pr-6 text-sm leading-relaxed text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export default function FaqPage() {
  return (
    <div className="container max-w-4xl py-12 sm:py-16">
      <Badge variant="warning" className="mb-5">Demonstration platform · TU BCA Academic Project</Badge>
      <h1 className="font-serif text-4xl font-bold sm:text-5xl">Frequently asked questions</h1>
      <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
        Clear answers about how Sridi works, what our review process covers, and the limits of this academic
        demonstration system.
      </p>
      <div className="mt-4 h-[3px] w-16 bg-gold" />

      <FaqGroup title="General" items={GENERAL} />
      <FaqGroup title="Search & listings" items={SEARCH_AND_LISTINGS} />
      <FaqGroup title="Accounts, inquiries & safety" items={ACCOUNTS_AND_SAFETY} />

      <section className="mt-10 flex gap-3 rounded-lg border border-gold/50 bg-secondary/60 p-5">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
        <div>
          <h2 className="text-sm font-semibold text-primary">Remember: approval is not ownership verification</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Administrative approval of a listing does not certify legal ownership or title. Always verify property
            documents independently before any financial commitment.
          </p>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild><Link href="/properties">Browse properties</Link></Button>
        <Button asChild variant="outline"><Link href="/contact">Contact information</Link></Button>
        <Button asChild variant="ghost"><Link href="/terms">Terms & Conditions</Link></Button>
      </div>
    </div>
  );
}
