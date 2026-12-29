import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Info, Mail, MapPin, MessageSquareText, Phone, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Contact information and guidance for the Sridi Real Estate Management System demonstration project.',
};

export default function ContactPage() {
  return (
    <div className="container max-w-4xl py-12 sm:py-16">
      <Badge variant="warning" className="mb-5">Demonstration contact details</Badge>
      <h1 className="font-serif text-4xl font-bold sm:text-5xl">Contact Sridi</h1>
      <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
        Sridi is a TU BCA academic project. The details below are illustrative office contact details for the
        demonstration system and are not a live customer-support desk.
      </p>
      <div className="mt-4 h-[3px] w-16 bg-gold" />

      <section className="mt-10 grid gap-5 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <MapPin className="h-5 w-5 text-gold" />
            <CardTitle className="text-base">Demonstration office</CardTitle>
          </CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">Lalitpur, Nepal</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <Phone className="h-5 w-5 text-gold" />
            <CardTitle className="text-base">Telephone</CardTitle>
          </CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">+977-9800000000</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <Mail className="h-5 w-5 text-gold" />
            <CardTitle className="text-base">Email</CardTitle>
          </CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">info@sridi.example</p></CardContent>
        </Card>
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="font-serif text-2xl font-bold">How to reach a seller</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          For questions about a specific property, use the inquiry form on that property&apos;s detail page. You need a
          registered buyer account to send an inquiry; the message is delivered to the seller&apos;s dashboard and you can
          continue the conversation there. Sridi does not forward external contact-form submissions to a live inbox in
          this demonstration build.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Button asChild><Link href="/login?next=%2Fproperties">Sign in to send an inquiry <ArrowRight className="h-4 w-4" /></Link></Button>
          <Button asChild variant="outline"><Link href="/properties">Browse properties</Link></Button>
        </div>
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="font-serif text-2xl font-bold">Reporting a listing</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          If a demonstration listing contains incorrect pricing, misleading photographs, duplicate entries or
          inappropriate content, open the listing and select <strong>Report listing</strong>. Signed-in users can submit
          a reason and optional details for administrator review.
        </p>
      </section>

      <section className="mt-10 rounded-lg border border-gold/50 bg-secondary/60 p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-primary">
          <ShieldAlert className="h-5 w-5 text-gold" /> Important legal disclaimer
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Administrative approval of a listing on Sridi is a content review only. It <strong>does not verify legal
          ownership, land title, boundaries, encumbrances or the legal right to sell</strong>. Do not rely on anything
          published on this demonstration website as proof of ownership. Verify documents with the relevant government
          authorities and consult a qualified legal professional before any payment or agreement.
        </p>
      </section>

      <Card className="mt-10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Info className="h-4 w-4 text-gold" /> Academic project notice</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">
            This website was developed as part of a Bachelor of Computer Application (BCA) program at Tribhuvan
            University. Listings, sellers, testimonials and contact details are demonstration content created to
            showcase the system&apos;s features. For details on how data is handled, read our{' '}
            <Link href="/privacy-policy" className="font-semibold text-primary underline">Privacy Policy</Link> and{' '}
            <Link href="/terms" className="font-semibold text-primary underline">Terms & Conditions</Link>, or review the{' '}
            <Link href="/faq" className="font-semibold text-primary underline">FAQ</Link>.
          </p>
        </CardContent>
      </Card>

      <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
        <MessageSquareText className="h-4 w-4 text-gold" />
        <span>Prefer self-service? <Link href="/faq" className="font-semibold text-primary hover:underline">See frequently asked questions</Link>.</span>
      </div>
    </div>
  );
}
