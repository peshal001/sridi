import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, ClipboardCheck, MessageSquareText, Scale, ShieldAlert, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'About Sridi',
  description: 'Learn about the Sridi Real Estate Management System, a TU BCA academic demonstration project for property discovery in Nepal.',
};

export default function AboutPage() {
  return (
    <div className="container max-w-4xl py-12 sm:py-16">
      <Badge variant="warning" className="mb-5">TU BCA Academic Project · Demonstration Platform</Badge>
      <h1 className="font-serif text-4xl font-bold sm:text-5xl">About Sridi</h1>
      <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
        Sridi is a Real Estate Management System built as a final-year BCA demonstration project. It provides a
        structured, transparent way for people to explore houses, apartments, commercial spaces and land across Nepal,
        and for sellers to publish listings directly.
      </p>
      <div className="mt-4 h-[3px] w-16 bg-gold" />

      <section className="mt-12 space-y-4">
        <h2 className="font-serif text-2xl font-bold">Our purpose</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Property discovery in Nepal often depends on informal broker networks and incomplete information. Sridi
          demonstrates how a web platform can make the first stages of a property search more organized: listings are
          described in a consistent format, reviewed by an administrator for completeness, and searchable by location,
          price, area and property-specific features. Buyers can then contact sellers directly through an in-platform
          inquiry rather than relying on an intermediary.
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          The platform is an academic prototype. All property records, user accounts, photographs, prices and contact
          details displayed in the public catalogue are demonstration data. They are not offers to sell real property.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-2xl font-bold">What the platform demonstrates</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {[
            { icon: ClipboardCheck, title: 'Listing review workflow', text: 'Sellers submit drafts for administrator approval before a listing becomes visible in the public catalogue.' },
            { icon: BadgeCheck, title: 'Structured property data', text: 'Location, NPR pricing, local area units converted to square feet, road access, amenities and house or land details.' },
            { icon: MessageSquareText, title: 'Direct inquiries', text: 'Buyer inquiries open a conversation with the seller, kept alongside the property record.' },
            { icon: Scale, title: 'Comparison & shortlists', text: 'Favourites, recent views and side-by-side comparison of up to three properties.' },
          ].map(({ icon: Icon, title, text }) => (
            <Card key={title}>
              <CardHeader className="pb-3">
                <Icon className="h-5 w-5 text-gold" />
                <CardTitle className="text-base">{title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-12 space-y-4">
        <h2 className="font-serif text-2xl font-bold">Our principles</h2>
        <ul className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <li className="flex gap-3"><Target className="mt-0.5 h-4 w-4 shrink-0 text-gold" /><span><strong className="text-foreground">Clarity over persuasion:</strong> show the facts of a listing plainly, including its status and limitations.</span></li>
          <li className="flex gap-3"><Target className="mt-0.5 h-4 w-4 shrink-0 text-gold" /><span><strong className="text-foreground">Direct communication:</strong> connect buyers and sellers without hiding contact behind unnecessary gatekeeping.</span></li>
          <li className="flex gap-3"><Target className="mt-0.5 h-4 w-4 shrink-0 text-gold" /><span><strong className="text-foreground">Honest boundaries:</strong> be explicit about what administrative review does and does not verify.</span></li>
          <li className="flex gap-3"><Target className="mt-0.5 h-4 w-4 shrink-0 text-gold" /><span><strong className="text-foreground">User accountability:</strong> provide reporting tools so the community can flag inaccurate demonstration listings.</span></li>
        </ul>
      </section>

      <section className="mt-12 space-y-4 rounded-lg border border-gold/50 bg-secondary/60 p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-primary">
          <ShieldAlert className="h-5 w-5 text-gold" /> Scope and legal notice
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Sridi is not a licensed real-estate brokerage, notary, land registry or legal advisor. Administrative
          approval of a listing means only that the submitted content passed a review of completeness and basic
          suitability. <strong>It does not certify legal ownership, title validity, boundary accuracy, land-use
          compliance, tax clearance or freedom from disputes.</strong> Buyers must carry out independent legal and
          official verification before any transaction.
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          The office address, telephone number and email shown on this website are demonstration contact details for
          the academic project.
        </p>
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Button asChild><Link href="/properties">Explore properties <ArrowRight className="h-4 w-4" /></Link></Button>
        <Button asChild variant="outline"><Link href="/contact">Contact information</Link></Button>
        <Button asChild variant="ghost"><Link href="/faq">Frequently asked questions</Link></Button>
      </div>
    </div>
  );
}
