import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How Sridi handles account information, inquiries and browser-stored preferences in this demonstration system.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="container max-w-4xl py-12 sm:py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Legal · Last updated December 2026</p>
      <h1 className="mt-3 font-serif text-4xl font-bold sm:text-5xl">Privacy Policy</h1>
      <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        This is a TU BCA academic demonstration project. The policy below describes how the demonstration Sridi
        system is designed to handle information; all displayed listings, accounts and contact details are sample data.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-muted-foreground">
        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">1. Scope</h2>
          <p>
            This policy describes the information collected and used by the Sridi Real Estate Management System
            when you browse the public website, create an account, submit a listing or send an inquiry. It applies to
            the demonstration deployment only and does not cover external government portals or third-party websites
            linked from this site.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">2. Information we collect</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li><strong className="text-foreground">Account information:</strong> email address, full name, role (buyer or seller), optional phone number and optional profile details such as province, district, municipality and bio.</li>
            <li><strong className="text-foreground">Listing information:</strong> property title, description, location, price, area and unit, photographs, amenities and house or land details submitted by sellers.</li>
            <li><strong className="text-foreground">Interaction information:</strong> inquiries, conversation messages, favourites, listing reports and administrative review remarks.</li>
            <li><strong className="text-foreground">Technical information:</strong> basic request data such as IP address, browser type and timestamps needed for security, session management and troubleshooting.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">3. Browser-stored preferences</h2>
          <p>
            Sridi stores your comparison list (up to three properties) and recently viewed properties locally in your
            browser&apos;s localStorage. These records stay on your device and are not tied to your account. Authentication
            uses cookies or tokens required to keep you signed in. You can clear locally stored preferences through your
            browser settings at any time.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">4. How information is used</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>To authenticate users and provide role-appropriate dashboards (buyer, seller, administrator).</li>
            <li>To publish, review, search and display property listings.</li>
            <li>To deliver property-specific inquiries and messages between buyers and sellers.</li>
            <li>To review submitted reports and maintain the integrity of the demonstration catalogue.</li>
            <li>To protect the system from abuse, unauthorized access and spam.</li>
          </ul>
          <p>We do not sell personal information or use it for third-party advertising.</p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">5. Sharing of information</h2>
          <p>
            Published property details are visible to visitors. When a buyer sends an inquiry, the seller receives the
            inquiry message and the buyer&apos;s account identifier so they can reply. Direct seller contact fields are
            withheld from public listing responses where applicable. Administrators can access listings, users and
            reports as needed to operate and moderate the demonstration platform.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">6. Retention and security</h2>
          <p>
            Demonstration records may be reset or removed when the academic project environment is rebuilt. Access
            controls, password hashing and input validation are used to protect stored information, but no internet
            service can guarantee absolute security. Do not submit sensitive government identification numbers, bank
            details or payment information to this demonstration platform.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">7. Your choices</h2>
          <p>
            You can update your profile and password from your dashboard settings, remove saved properties, clear your
            browser-stored comparison and recent-view lists, and request deletion of your demonstration account through
            the contact information provided on the{' '}
            <Link href="/contact" className="font-semibold text-primary underline">Contact page</Link>. Note that the
            contact details shown are illustrative for this academic deployment.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">8. Children&apos;s privacy</h2>
          <p>
            Sridi is intended for adult users interested in property information. It is not directed at children, and
            we do not knowingly collect personal information from minors.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-bold text-foreground">9. Changes to this policy</h2>
          <p>
            This policy may be updated as the academic project evolves. The &ldquo;Last updated&rdquo; date at the top of
            this page indicates the most recent revision.
          </p>
        </section>

        <section className="flex gap-3 rounded-lg border border-gold/50 bg-secondary/60 p-5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <p>
            Administrative approval of a listing does not certify legal ownership. Sridi does not verify property
            titles, and nothing in this policy should be read as legal advice or a guarantee about any property.
          </p>
        </section>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/terms" label="Terms & Conditions" />
        <ButtonLink href="/contact" label="Contact information" variant="outline" />
      </div>
    </div>
  );
}

function ButtonLink({ href, label, variant = 'default' }: { href: string; label: string; variant?: 'default' | 'outline' }) {
  return (
    <Link
      href={href}
      className={
        variant === 'outline'
          ? 'inline-flex h-10 items-center justify-center rounded-md border border-input bg-white px-4 text-sm font-medium hover:bg-accent'
          : 'inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90'
      }
    >
      {label}
    </Link>
  );
}
