'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight, BadgeCheck, Building2, CheckCircle2, ClipboardCheck, Eye,
  Home, LandPlot, MessageSquareText, Scale, Search, ShieldAlert, ShieldCheck,
  Sparkles, Store, UserRoundPlus,
} from 'lucide-react';
import { api, apiError } from '@/lib/api';
import type { ApiResponse, Category, CategoryType, Property } from '@/lib/types';
import { imageUrl } from '@/lib/utils';
import { districtsForProvince, NEPAL_PROVINCES } from '@/lib/nepal-locations';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { PropertyCard } from '@/components/property-card';
import { PropertyCardSkeleton, Skeleton } from '@/components/ui/skeleton';

const BUDGET_OPTIONS = [
  { value: '', label: 'Any budget' },
  { value: '5000000', label: 'Up to NPR 50 Lakh' },
  { value: '10000000', label: 'Up to NPR 1 Crore' },
  { value: '25000000', label: 'Up to NPR 2.5 Crore' },
  { value: '50000000', label: 'Up to NPR 5 Crore' },
  { value: '100000000', label: 'Up to NPR 10 Crore' },
];

const TYPE_OPTIONS = [
  { value: '', label: 'Any property type' },
  { value: 'HOUSE', label: 'House' },
  { value: 'LAND', label: 'Land' },
  { value: 'APARTMENT', label: 'Apartment' },
  { value: 'COMMERCIAL', label: 'Commercial' },
];

function CategoryIcon({ type, className }: { type: CategoryType; className?: string }) {
  switch (type) {
    case 'HOUSE': return <Home className={className} />;
    case 'LAND': return <LandPlot className={className} />;
    case 'APARTMENT': return <Building2 className={className} />;
    case 'COMMERCIAL': return <Store className={className} />;
    default: return <Home className={className} />;
  }
}

export default function HomePage() {
  const router = useRouter();
  const [location, setLocation] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [type, setType] = useState('');
  const [maxBudget, setMaxBudget] = useState('');

  const featuredQuery = useQuery({
    queryKey: ['properties', 'featured'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Property[]>>('/properties/featured');
      return res.data.data;
    },
  });

  const recentQuery = useQuery({
    queryKey: ['properties', 'recent'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Property[]>>('/properties/recent');
      return res.data.data;
    },
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Category[]>>('/categories');
      return res.data.data;
    },
  });

  const buildHeroParams = () => {
    const params = new URLSearchParams();
    if (location.trim()) params.set('q', location.trim());
    if (province) params.set('province', province);
    if (province && district) params.set('district', district);
    if (type) params.set('type', type);
    if (maxBudget) params.set('maxPrice', maxBudget);
    return params.toString();
  };

  const onHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const query = buildHeroParams();
    router.push(query ? `/properties?${query}` : '/properties');
  };

  const advancedSearchHref = (() => {
    const query = buildHeroParams();
    return query ? `/search?${query}` : '/search';
  })();

  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-primary text-white">
        <Image
          src={imageUrl('/images/hero.jpg')}
          alt="Homes and landscapes across Nepal"
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-primary/80" />
        <div className="container grid gap-10 py-20 md:py-28 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <Badge variant="gold" className="mb-6 px-3 py-1 text-[11px] uppercase tracking-[0.16em]">
              Demonstration Platform · TU BCA Academic Project
            </Badge>
            <h1 className="max-w-2xl font-serif text-4xl font-bold leading-[1.12] sm:text-5xl lg:text-[3.4rem]">
              Property in Nepal, made clear and direct.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
              Explore houses, apartments, commercial spaces and land listed by sellers across Nepal.
              Compare options, ask questions directly and make informed decisions — without broker pressure.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild variant="gold" size="lg">
                <Link href="/properties">Explore listings <ArrowRight className="h-4 w-4" /></Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white">
                <Link href="/register?role=SELLER">List your property</Link>
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-white/15 bg-white p-5 text-foreground shadow-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-primary">Find a property</h2>
              <span className="h-[2px] w-8 bg-gold" />
            </div>
            <form onSubmit={onHeroSearch} className="mt-5 space-y-4">
              <div>
                <label htmlFor="hero-location" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Keyword / area / landmark (optional)
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="hero-location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Budhanilkantha, Durbar Square, Pokhara..."
                    className="flex h-10 w-full rounded-md border border-input bg-white pl-9 pr-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="hero-province" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Province
                  </label>
                  <Select
                    id="hero-province"
                    value={province}
                    onChange={(e) => {
                      setProvince(e.target.value);
                      setDistrict('');
                    }}
                  >
                    <option value="">All provinces</option>
                    {NEPAL_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </Select>
                </div>
                <div>
                  <label htmlFor="hero-district" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    District
                  </label>
                  <Select
                    id="hero-district"
                    value={district}
                    disabled={!province}
                    onChange={(e) => setDistrict(e.target.value)}
                  >
                    <option value="">{province ? `All districts in ${province}` : 'Select province first'}</option>
                    {districtsForProvince(province).map((d) => <option key={d} value={d}>{d}</option>)}
                  </Select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="hero-type" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Property type
                  </label>
                  <select
                    id="hero-type"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="hero-budget" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Maximum budget
                  </label>
                  <select
                    id="hero-budget"
                    value={maxBudget}
                    onChange={(e) => setMaxBudget(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {BUDGET_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>
              <Button type="submit" size="lg" className="w-full">
                <Search className="h-4 w-4" /> Search properties
              </Button>
              <div className="text-center text-xs text-muted-foreground">
                Need more criteria?{' '}
                <Link href={advancedSearchHref} className="font-semibold text-primary underline underline-offset-4">Use advanced search</Link>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Trust highlights */}
      <section className="border-b bg-white">
        <div className="container grid gap-6 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: ShieldCheck, title: 'Reviewed listings', text: 'Every submitted listing passes an administrative review before publication.' },
            { icon: MessageSquareText, title: 'Direct communication', text: 'Message sellers through in-platform inquiries tied to each property.' },
            { icon: Scale, title: 'Side-by-side compare', text: 'Save up to three properties and compare price, area and details.' },
            { icon: BadgeCheck, title: 'Clear pricing in NPR', text: 'Prices, local area units and square-footage shown transparently.' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary text-primary">
                <Icon className="h-5 w-5 text-gold" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured properties */}
      <section className="section-container">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Handpicked</p>
            <h2 className="mt-2 font-serif text-3xl font-bold">Featured properties</h2>
            <p className="mt-2 text-sm text-muted-foreground">Demonstration listings selected for visibility on the platform.</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/properties?featured=true">View all featured <ArrowRight className="h-3.5 w-3.5" /></Link>
          </Button>
        </div>
        {featuredQuery.isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <PropertyCardSkeleton key={i} />)}
          </div>
        ) : featuredQuery.isError ? (
          <EmptyState title="Could not load featured properties" description={apiError(featuredQuery.error)}
            action={<Button variant="outline" onClick={() => featuredQuery.refetch()}>Try again</Button>} />
        ) : (featuredQuery.data ?? []).length === 0 ? (
          <EmptyState title="No featured properties yet"
            description="Featured demonstration listings will appear here once approved by an administrator."
            action={<Button asChild variant="outline"><Link href="/properties">Browse all properties</Link></Button>} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredQuery.data?.map((property) => <PropertyCard key={property.id} property={property} />)}
          </div>
        )}
      </section>

      {/* Browse by category */}
      <section className="border-y bg-white">
        <div className="section-container">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Explore</p>
            <h2 className="mt-2 font-serif text-3xl font-bold">Browse by category</h2>
            <p className="mt-2 text-sm text-muted-foreground">Choose a category to open a filtered property catalogue.</p>
          </div>
          {categoriesQuery.isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}
            </div>
          ) : (categoriesQuery.data ?? []).length === 0 ? (
            <EmptyState title="Categories are not available right now"
              description={categoriesQuery.isError ? apiError(categoriesQuery.error) : 'You can still browse the complete property catalogue.'}
              action={<Button asChild variant="outline"><Link href="/properties">Browse all properties</Link></Button>} />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {categoriesQuery.data?.map((category) => (
                <Link
                  key={category.id}
                  href={`/properties?type=${category.type}&category=${category.slug}`}
                  className="group rounded-lg border bg-background p-6 transition-all hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-md bg-primary text-white">
                    <CategoryIcon type={category.type} className="h-5 w-5 text-gold" />
                  </div>
                  <h3 className="mt-5 text-lg font-semibold group-hover:text-primary">{category.name}</h3>
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                    {category.description ?? `Explore ${category.name.toLowerCase()} listings across Nepal.`}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-gold">
                    View listings <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recently added */}
      <section className="section-container">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">New on Sridi</p>
            <h2 className="mt-2 font-serif text-3xl font-bold">Recently added</h2>
            <p className="mt-2 text-sm text-muted-foreground">The newest published demonstration listings on the platform.</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/properties?sort=newest">See all recent <ArrowRight className="h-3.5 w-3.5" /></Link>
          </Button>
        </div>
        {recentQuery.isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <PropertyCardSkeleton key={i} />)}
          </div>
        ) : recentQuery.isError ? (
          <EmptyState title="Could not load recent properties" description={apiError(recentQuery.error)}
            action={<Button variant="outline" onClick={() => recentQuery.refetch()}>Try again</Button>} />
        ) : (recentQuery.data ?? []).length === 0 ? (
          <EmptyState title="No recently added properties"
            description="Published listings will appear here as soon as sellers submit and administrators approve them."
            action={<Button asChild variant="outline"><Link href="/properties">Browse properties</Link></Button>} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {recentQuery.data?.map((property) => <PropertyCard key={property.id} property={property} />)}
          </div>
        )}
      </section>

      {/* How Sridi works */}
      <section className="border-y bg-white">
        <div className="section-container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Simple process</p>
            <h2 className="mt-2 font-serif text-3xl font-bold">How Sridi works</h2>
            <p className="mt-3 text-sm text-muted-foreground">A straightforward path from discovery to direct conversation.</p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01', icon: UserRoundPlus, title: 'Create your account',
                text: 'Register as a buyer to save properties and send inquiries, or as a seller to publish your own listing.',
                link: { href: '/register', label: 'Create an account' },
              },
              {
                step: '02', icon: ClipboardCheck, title: 'Browse, filter and compare',
                text: 'Search by district, price, area and property features. Save favourites and compare up to three listings side by side.',
                link: { href: '/search', label: 'Open advanced search' },
              },
              {
                step: '03', icon: MessageSquareText, title: 'Inquire directly',
                text: 'Send a property-specific inquiry to the seller and continue the conversation in your dashboard.',
                link: { href: '/properties', label: 'Explore properties' },
              },
            ].map(({ step, icon: Icon, title, text, link }) => (
              <Card key={step} className="relative overflow-hidden">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-md bg-secondary text-primary">
                      <Icon className="h-5 w-5 text-gold" />
                    </div>
                    <span className="font-serif text-3xl font-bold text-primary/15">{step}</span>
                  </div>
                  <CardTitle className="mt-4 text-xl">{title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <CardDescription className="text-sm leading-relaxed">{text}</CardDescription>
                  <Link href={link.href} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                    {link.label} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Why choose Sridi */}
      <section className="section-container">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Why Sridi</p>
            <h2 className="mt-2 font-serif text-3xl font-bold">Built for transparency, from first search to first message.</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Sridi is a demonstration real-estate management system developed as a TU BCA academic project.
              It brings structured listing review, clear information and direct buyer–seller messaging into one place.
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link href="/about">Learn more about Sridi <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: ShieldCheck, title: 'Structured review', text: 'Administrators check submitted listings for completeness before they are shown publicly.' },
              { icon: Eye, title: 'Full listing details', text: 'Location, area in local units and sq. ft., road access, amenities and photographs in one view.' },
              { icon: Sparkles, title: 'Favourites & compare', text: 'Shortlist properties and compare key attributes without losing track of your options.' },
              { icon: Scale, title: 'Clear responsibilities', text: 'We state plainly that administrative review does not verify legal ownership or title.' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-lg border bg-white p-5">
                <Icon className="h-5 w-5 text-gold" />
                <h3 className="mt-3 text-base font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Listing CTA */}
      <section className="brand-surface text-white">
        <div className="container flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center">
          <div>
            <div className="h-[2px] w-10 bg-gold" />
            <h2 className="mt-4 font-serif text-3xl font-bold">Have a property to list?</h2>
            <p className="mt-2 max-w-xl text-sm text-white/80">
              Register as a seller, add photographs and details, and submit your listing for administrative review.
              All current listings are demonstration data for this academic project.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="gold" size="lg">
              <Link href="/register?role=SELLER">Register as a seller <ArrowRight className="h-4 w-4" /></Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white">
              <Link href="/faq">Read seller FAQ</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Demonstration testimonials */}
      <section className="section-container">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="warning" className="mb-3">Demonstration testimonials — illustrative content only</Badge>
            <h2 className="font-serif text-3xl font-bold">What users might experience</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              The quotes below are fictional examples created to illustrate the intended user experience of this
              TU BCA demonstration project. They are not real customer reviews or endorsements.
            </p>
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              quote: 'Filtering by district and budget helped me shortlist plots in Lalitpur without calling multiple brokers.',
              name: 'Anish Karki (DEMO)', role: 'Illustrative buyer persona',
            },
            {
              quote: 'Comparing three houses side by side made it much easier to judge the price per square foot.',
              name: 'Priya Thapa (DEMO)', role: 'Illustrative buyer persona',
            },
            {
              quote: 'Submitting a listing for review and then messaging interested buyers kept everything in one place.',
              name: 'Ramesh Shrestha (DEMO)', role: 'Illustrative seller persona',
            },
          ].map(({ quote, name, role }) => (
            <Card key={name} className="flex flex-col justify-between">
              <CardContent className="pt-6">
                <p className="text-sm italic leading-relaxed text-foreground/85">“{quote}”</p>
              </CardContent>
              <CardFooter className="border-t pt-4">
                <div>
                  <p className="text-sm font-semibold">{name}</p>
                  <p className="text-xs text-muted-foreground">{role}</p>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ preview */}
      <section className="border-t bg-white">
        <div className="section-container">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Good to know</p>
              <h2 className="mt-2 font-serif text-3xl font-bold">Frequently asked questions</h2>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/faq">View all questions <ArrowRight className="h-3.5 w-3.5" /></Link>
            </Button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {[
              {
                q: 'Are the properties on Sridi real listings?',
                a: 'No. All properties, sellers and contact details shown here are demonstration data created for a TU BCA academic project.',
              },
              {
                q: 'Does administrator approval confirm legal ownership?',
                a: 'No. Administrative approval only checks published listing information. It does not certify ownership, title, or the absence of disputes.',
              },
              {
                q: 'How do I contact a seller about a property?',
                a: 'Sign in with a buyer account and use the inquiry form on the property detail page to message the seller directly.',
              },
              {
                q: 'Can I compare different properties?',
                a: 'Yes. You can add up to three properties to your comparison list from any property detail page.',
              },
            ].map(({ q, a }) => (
              <div key={q} className="rounded-lg border p-5">
                <h3 className="flex items-start gap-2 text-sm font-semibold">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {q}
                </h3>
                <p className="mt-2 pl-6 text-sm leading-relaxed text-muted-foreground">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Ownership disclaimer banner */}
      <section className="border-t border-gold/40 bg-secondary/60">
        <div className="container py-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-start">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-white text-gold shadow-sm">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-primary">Important ownership disclaimer</h2>
              <p className="mt-1.5 max-w-4xl text-sm leading-relaxed text-muted-foreground">
                Administrative approval of a listing on Sridi is a content review only. It <strong>does not certify
                legal ownership, land title, boundary accuracy, encumbrance-free status, or freedom from disputes</strong>.
                Before making any payment or commitment, buyers must independently verify ownership documents
                (such as lalpurja and char killa), revenue records, and legal status with the relevant government
                offices and qualified legal counsel. All content on this website is demonstration data for a
                TU BCA academic project.
              </p>
              <Link href="/terms" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                Read the full terms and conditions <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
