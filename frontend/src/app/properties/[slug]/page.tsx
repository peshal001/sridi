'use client';

import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Bath, BedDouble, CalendarDays, Check, ChevronLeft, ChevronRight,
  Eye, Flag, Home, Lock, Mail, MapPin, Maximize2, MessageSquareText, Phone, RotateCcw, Ruler,
  Send, ShieldAlert, Star, UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { recordRecentlyViewed } from '@/lib/compare-context';
import type { ApiResponse, Inquiry, Property } from '@/lib/types';
import {
  areaLabel, formatArea, formatCompactNPR, formatDate, formatNPR,
  imageUrl, statusLabel,
} from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { PropertyCard } from '@/components/property-card';
import { PropertyDetailActions } from '@/components/property-detail-actions';

interface DetailResponse {
  property: Property;
  related: Property[];
  isFavorite: boolean;
}

function SpecRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b py-2.5 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

function BooleanSpec({ label, available }: { label: string; available?: boolean | null }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs">
      {available ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <span className="h-3.5 w-3.5 text-center text-muted-foreground">—</span>}
      <span className={available ? 'font-medium' : 'text-muted-foreground'}>{label}</span>
    </span>
  );
}

function YesNo({ value }: { value?: boolean | null }) {
  return <>{value ? 'Yes' : 'No'}</>;
}

export default function PropertyDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params.slug ?? '');
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [activeImage, setActiveImage] = useState(0);
  const [message, setMessage] = useState('');

  const query = useQuery({
    queryKey: ['property', slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const res = await api.get<ApiResponse<DetailResponse>>(`/properties/${encodeURIComponent(slug)}`);
      return res.data.data;
    },
  });

  const buyerInquiries = useQuery({
    queryKey: ['buyer-inquiries'],
    queryFn: async () => (await api.get('/inquiries?as=buyer')).data.data as Inquiry[],
    enabled: user?.role === 'BUYER',
  });

  const property = query.data?.property;

  useEffect(() => {
    if (property) recordRecentlyViewed(property);
  }, [property]);

  useEffect(() => {
    setActiveImage(0);
    setMessage('');
  }, [slug]);

  const invalidateInquiryData = () => {
    void qc.invalidateQueries({ queryKey: ['buyer-inquiries'] });
    void qc.invalidateQueries({ queryKey: ['conversations'] });
    void qc.invalidateQueries({ queryKey: ['buyer-stats'] });
  };

  const inquiryMutation = useMutation({
    mutationFn: () => api.post('/inquiries', { propertyId: property!.id, message: message.trim() }),
    onSuccess: (res) => {
      const conversationId = res.data?.data?.conversation?.id as string | undefined;
      const isExisting = Boolean(res.data?.data?.isExisting);
      toast.success(res.data.message ?? (isExisting ? 'Message added to your conversation' : 'Inquiry sent to the seller'));
      setMessage('');
      invalidateInquiryData();
      if (conversationId) {
        router.push(`/dashboard/buyer/messages?conversation=${conversationId}`);
      }
    },
    onError: (err) => {
      toast.error(apiError(err));
      invalidateInquiryData();
    },
  });

  const reopenMutation = useMutation({
    mutationFn: async (inq: Inquiry) => (await api.patch(`/inquiries/${inq.id}/status`, { status: 'OPEN' })).data,
    onSuccess: (_res, inq) => {
      toast.success('Conversation reopened');
      invalidateInquiryData();
      if (inq.conversation?.id) {
        router.push(`/dashboard/buyer/messages?conversation=${inq.conversation.id}`);
      }
    },
    onError: (err) => toast.error(apiError(err)),
  });

  if (query.isLoading) {
    return (
      <div className="container space-y-6 py-10">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-[420px] w-full" />
        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  const isNotFound = axios.isAxiosError(query.error) && query.error.response?.status === 404;

  if (query.isError || !property) {
    return (
      <div className="container py-16">
        <EmptyState
          title={isNotFound ? 'Property not found' : 'Unable to load this property'}
          description={
            isNotFound
              ? 'This listing may have been removed, or its demonstration record is no longer available.'
              : apiError(query.error)
          }
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild variant="outline"><Link href="/properties">Browse all properties</Link></Button>
              {!isNotFound && <Button onClick={() => query.refetch()}>Try again</Button>}
            </div>
          }
        />
      </div>
    );
  }

  const images = property.images.length > 0 ? property.images : [{ id: 'placeholder', url: '/images/property-1.jpg', altText: property.title }];
  const current = images[Math.min(activeImage, images.length - 1)];
  const house = property.houseDetail;
  const land = property.landDetail;
  const isOwner = Boolean(user && user.id === property.seller.id);
  const loginPath = `/login?next=${encodeURIComponent(`/properties/${property.slug}`)}`;
  const existingInquiry = user?.role === 'BUYER'
    ? buyerInquiries.data?.find((i) => i.propertyId === property.id)
    : undefined;
  const isThreadClosed = existingInquiry?.status === 'CLOSED';

  const submitInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 5) {
      toast.error('Please write at least 5 characters.');
      return;
    }
    inquiryMutation.mutate();
  };

  return (
    <div className="container py-8 sm:py-10">
      {/* Breadcrumb */}
      <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href="/properties" className="hover:text-primary">Properties</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={`/properties?province=${encodeURIComponent(property.province)}`} className="hover:text-primary">{property.province}</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={`/properties?province=${encodeURIComponent(property.province)}&district=${encodeURIComponent(property.district)}`} className="hover:text-primary">{property.district}</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="truncate font-medium text-foreground">{property.title}</span>
      </nav>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-primary">{property.category.name}</Badge>
          {property.isFeatured && <Badge variant="gold" className="gap-1"><Star className="h-3 w-3 fill-current" /> Featured</Badge>}
          {property.status !== 'APPROVED' && <Badge variant="secondary">{statusLabel(property.status)}</Badge>}
          <Badge variant="warning">Demonstration listing</Badge>
        </div>
        <Link href="/properties" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to catalogue
        </Link>
      </div>

      {/* Gallery */}
      <div className="overflow-hidden rounded-lg border bg-white">
        <div className="relative h-[320px] bg-muted sm:h-[460px]">
          <Image
            src={imageUrl(current.url)}
            alt={current.altText ?? property.title}
            fill
            priority
            sizes="(max-width: 1200px) 100vw, 1100px"
            className="object-cover"
          />
          {images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => setActiveImage((i) => (i - 1 + images.length) % images.length)}
                className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-sm hover:bg-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() => setActiveImage((i) => (i + 1) % images.length)}
                className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-sm hover:bg-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
        {images.length > 1 && (
          <div className="flex gap-3 overflow-x-auto border-t p-3">
            {images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveImage(idx)}
                aria-label={`Show photo ${idx + 1}`}
                aria-pressed={idx === activeImage}
                className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-md border-2 transition ${
                  idx === activeImage ? 'border-gold' : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                <Image src={imageUrl(img.url)} alt={img.altText ?? `${property.title} photo ${idx + 1}`} fill sizes="96px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Header + actions */}
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <div>
            <h1 className="font-serif text-3xl font-bold leading-tight sm:text-4xl">{property.title}</h1>
            <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 shrink-0 text-gold" />
              {property.address}, {property.municipality}, {property.district}, {property.province}
              {property.wardNumber != null ? ` · Ward ${property.wardNumber}` : ''}
            </p>
            {property.landmark && (
              <p className="mt-1 text-xs text-muted-foreground">Landmark: {property.landmark}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-white p-5">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Asking price</p>
              <p className="mt-1 text-2xl font-bold text-primary sm:text-3xl">{formatNPR(property.priceNpr)}</p>
            </div>
            <Badge variant={property.negotiable ? 'success' : 'outline'} className="ml-auto">
              {property.negotiable ? 'Negotiable' : 'Fixed price'}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border bg-white p-4">
              <Maximize2 className="h-4 w-4 text-gold" />
              <p className="mt-2 text-sm font-semibold">{formatArea(property.areaValue, property.areaUnit)}</p>
              <p className="text-xs text-muted-foreground">{Math.round(property.areaSqft).toLocaleString()} sq. ft.</p>
            </div>
            {house?.bedrooms != null && (
              <div className="rounded-lg border bg-white p-4">
                <BedDouble className="h-4 w-4 text-gold" />
                <p className="mt-2 text-sm font-semibold">{house.bedrooms} Bedrooms</p>
                <p className="text-xs text-muted-foreground">{house.bathrooms ?? '—'} Bathrooms</p>
              </div>
            )}
            <div className="rounded-lg border bg-white p-4">
              <Ruler className="h-4 w-4 text-gold" />
              <p className="mt-2 text-sm font-semibold">{property.roadAccess ? 'Road access' : 'No road access'}</p>
              <p className="text-xs text-muted-foreground">{property.roadWidth ? `${property.roadWidth} ft road` : 'Width not specified'}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <Eye className="h-4 w-4 text-gold" />
              <p className="mt-2 text-sm font-semibold">{property.viewCount} views</p>
              <p className="text-xs text-muted-foreground">{formatDate(property.publishedAt ?? property.createdAt)}</p>
            </div>
          </div>

          <PropertyDetailActions property={property} initialFavorite={query.data?.isFavorite ?? false} />

          {/* Description */}
          <Card>
            <CardHeader>
              <CardTitle>Property description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{property.description}</p>
            </CardContent>
          </Card>

          {/* General specs */}
          <Card>
            <CardHeader>
              <CardTitle>General details</CardTitle>
              <CardDescription>Information recorded in this demonstration listing.</CardDescription>
            </CardHeader>
            <CardContent>
              <SpecRow label="Category" value={property.category.name} />
              <SpecRow label="Listing status" value={statusLabel(property.status)} />
              <SpecRow label="Price" value={formatCompactNPR(property.priceNpr)} />
              <SpecRow label="Negotiable" value={<YesNo value={property.negotiable} />} />
              <SpecRow label="Area" value={`${formatArea(property.areaValue, property.areaUnit)} (${Math.round(property.areaSqft).toLocaleString()} sq. ft.)`} />
              <SpecRow label="Province / District" value={`${property.province}, ${property.district}`} />
              <SpecRow label="Municipality" value={property.municipality} />
              <SpecRow label="Ward number" value={property.wardNumber ?? '—'} />
              <SpecRow label="Road access" value={<YesNo value={property.roadAccess} />} />
              <SpecRow label="Road width" value={property.roadWidth ? `${property.roadWidth} ft` : 'Not specified'} />
              <SpecRow label="Published" value={formatDate(property.publishedAt ?? property.createdAt)} />
              <SpecRow label="Views" value={property.viewCount} />
            </CardContent>
          </Card>

          {/* House-specific details */}
          {house && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Home className="h-4 w-4 text-gold" /> House details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <SpecRow label="Bedrooms" value={house.bedrooms ?? '—'} />
                  <SpecRow label="Bathrooms" value={house.bathrooms ?? '—'} />
                  <SpecRow label="Kitchens" value={house.kitchens ?? '—'} />
                  <SpecRow label="Living rooms" value={house.livingRooms ?? '—'} />
                  <SpecRow label="Floors" value={house.floors ?? '—'} />
                  <SpecRow label="Built-up area" value={house.builtUpAreaSqft ? formatArea(house.builtUpAreaSqft, 'SQFT') : '—'} />
                  <SpecRow label="Parking spaces" value={house.parkingSpaces ?? 0} />
                  <SpecRow label="Furnishing" value={house.furnishingStatus ? house.furnishingStatus.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) : 'Not specified'} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <BooleanSpec label="Water supply" available={house.waterSupply} />
                  <BooleanSpec label="Electricity" available={house.electricity} />
                  <BooleanSpec label="Drainage" available={house.drainage} />
                  <BooleanSpec label="Internet" available={house.internet} />
                  <BooleanSpec label="Garden / Balcony" available={house.gardenOrBalcony} />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Land-specific details */}
          {land && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Ruler className="h-4 w-4 text-gold" /> Land details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <SpecRow label="Land shape" value={land.landShape ?? 'Not specified'} />
                  <SpecRow label="Road type" value={land.roadType ?? 'Not specified'} />
                  <SpecRow label="Land use category" value={land.landUseCategory ?? 'Not specified'} />
                  <SpecRow label="Water availability" value={<YesNo value={land.waterAvailability} />} />
                  <SpecRow label="Electricity availability" value={<YesNo value={land.electricityAvailability} />} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <BooleanSpec label="Water available" available={land.waterAvailability} />
                  <BooleanSpec label="Electricity available" available={land.electricityAvailability} />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Amenities */}
          <Card>
            <CardHeader>
              <CardTitle>Amenities</CardTitle>
              <CardDescription>Features listed by the seller for this property.</CardDescription>
            </CardHeader>
            <CardContent>
              {property.amenities.length === 0 ? (
                <p className="text-sm text-muted-foreground">No specific amenities were listed for this property.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {property.amenities.map((a) => (
                    <Badge key={a.id} variant="secondary" className="gap-1.5 py-1">
                      <Check className="h-3.5 w-3.5 text-gold" /> {a.name}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Ownership disclaimer */}
          <div className="flex gap-3 rounded-lg border border-gold/50 bg-secondary/60 p-5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
            <div>
              <h3 className="text-sm font-semibold text-primary">Administrative approval is not legal ownership verification</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                This listing has been reviewed for content completeness by a Sridi administrator. That approval does
                not certify legal ownership, title deeds, boundaries, or the absence of disputes. Verify all documents
                independently before making any payment. See our <Link href="/terms" className="font-semibold text-primary underline">Terms & Conditions</Link>.
              </p>
            </div>
          </div>
        </div>

        {/* Sidebar: seller + inquiry */}
        <aside className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><UserRound className="h-4 w-4 text-gold" /> Seller profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-12 overflow-hidden rounded-full bg-secondary">
                  {property.seller.avatarUrl ? (
                    <Image src={imageUrl(property.seller.avatarUrl)} alt={property.seller.fullName} fill sizes="48px" className="object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-serif text-lg font-bold text-primary">
                      {property.seller.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <p className="font-semibold">{property.seller.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    Member since {formatDate(property.seller.memberSince)}
                    {property.seller.district ? ` · ${property.seller.district}` : ''}
                  </p>
                </div>
              </div>
              {property.seller.bio && <p className="text-sm text-muted-foreground">{property.seller.bio}</p>}

              {(property.sellerContactPhone || property.sellerContactEmail || property.sellerContactName) && (
                <div className="space-y-2 border-t pt-3 text-sm">
                  {property.sellerContactName && <p className="flex items-center gap-2"><UserRound className="h-4 w-4 text-gold" /> {property.sellerContactName}</p>}
                  {property.sellerContactPhone && (
                    <a href={`tel:${property.sellerContactPhone}`} className="flex items-center gap-2 text-primary hover:underline">
                      <Phone className="h-4 w-4 text-gold" /> {property.sellerContactPhone}
                    </a>
                  )}
                  {property.sellerContactEmail && (
                    <a href={`mailto:${property.sellerContactEmail}`} className="flex items-center gap-2 text-primary hover:underline">
                      <Mail className="h-4 w-4 text-gold" /> {property.sellerContactEmail}
                    </a>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><MessageSquareText className="h-4 w-4 text-gold" /> Contact seller</CardTitle>
              <CardDescription>Send a direct, property-specific inquiry through Sridi.</CardDescription>
            </CardHeader>
            <CardContent>
              {isOwner ? (
                <div className="space-y-3 rounded-md border bg-secondary/60 p-4 text-sm text-muted-foreground">
                  <p>This is your listing. Buyers can contact you from their buyer account — manage their messages from your inbox.</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button asChild size="sm"><Link href="/dashboard/seller/messages">Open messages</Link></Button>
                    <Button asChild size="sm" variant="outline"><Link href="/dashboard/seller/inquiries">View inquiries</Link></Button>
                  </div>
                </div>
              ) : !user ? (
                <div className="space-y-4">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Sign in with a buyer account to send an inquiry to the seller and continue the conversation in your dashboard.
                  </p>
                  <Button asChild className="w-full"><Link href={loginPath}>Sign in to inquire</Link></Button>
                  <p className="text-center text-xs text-muted-foreground">
                    New here? <Link href="/register?role=BUYER" className="font-semibold text-primary underline">Register as a buyer</Link>
                  </p>
                </div>
              ) : user.role !== 'BUYER' ? (
                <div className="space-y-3 rounded-md border bg-secondary/60 p-4 text-sm text-muted-foreground">
                  <p>Only buyer accounts can send property inquiries. You are signed in as a {user.role === 'ADMIN' ? 'administrator' : 'seller'}.</p>
                  {property.sellerContactPhone && (
                    <a href={`tel:${property.sellerContactPhone}`} className="inline-flex items-center gap-2 font-medium text-primary hover:underline">
                      <Phone className="h-4 w-4" /> Call seller at {property.sellerContactPhone}
                    </a>
                  )}
                </div>
              ) : buyerInquiries.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : (
                <div className="space-y-4">
                  {existingInquiry && (
                    isThreadClosed ? (
                      <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                        <p className="flex items-center gap-2 font-semibold"><Lock className="h-4 w-4" /> Conversation closed</p>
                        <p>You closed your conversation about this property. Reopen it to send new messages to the seller.</p>
                        <Button
                          className="w-full"
                          onClick={() => reopenMutation.mutate(existingInquiry)}
                          disabled={reopenMutation.isPending}
                        >
                          <RotateCcw className="h-4 w-4" /> {reopenMutation.isPending ? 'Reopening…' : 'Reopen conversation'}
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold">Existing conversation</p>
                          <Badge variant={existingInquiry.status === 'RESPONDED' ? 'success' : 'warning'}>{statusLabel(existingInquiry.status)}</Badge>
                        </div>
                        <p className="text-emerald-900/80">You already have a thread with this seller. Continue it in your inbox or send a follow-up below.</p>
                        <Button asChild className="w-full">
                          <Link href={`/dashboard/buyer/messages${existingInquiry.conversation?.id ? `?conversation=${existingInquiry.conversation.id}` : ''}`}>
                            Continue conversation
                          </Link>
                        </Button>
                      </div>
                    )
                  )}

                  {!isThreadClosed && (
                    <form onSubmit={submitInquiry} className="space-y-4">
                      <div>
                        <Label htmlFor="inquiry-message" className="mb-1.5 block">
                          {existingInquiry ? 'Follow-up message' : 'Your message'}
                        </Label>
                        <Textarea
                          id="inquiry-message"
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          maxLength={2000}
                          required
                          minLength={5}
                          placeholder={existingInquiry ? 'Add another question or update for the seller...' : 'Introduce yourself and ask about availability, documents or a site visit...'}
                        />
                        <p className="mt-1 text-right text-xs text-muted-foreground">{message.length}/2000</p>
                      </div>
                      <Button type="submit" className="w-full" disabled={inquiryMutation.isPending}>
                        <Send className="h-4 w-4" /> {inquiryMutation.isPending ? 'Sending…' : existingInquiry ? 'Send follow-up' : 'Send inquiry'}
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        Please do not share sensitive personal or payment details. Sridi does not mediate payments.
                      </p>
                    </form>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-gold/40">
            <CardContent className="flex gap-3 pt-6">
              <Flag className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Notice something inaccurate about this demonstration listing? Use <strong>Report listing</strong> above
                to flag it for administrator review.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Related properties */}
      {(query.data?.related ?? []).length > 0 && (
        <section className="mt-14 border-t pt-10">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Keep exploring</p>
              <h2 className="mt-1 font-serif text-2xl font-bold">Related properties</h2>
            </div>
            <Link href="/properties" className="text-sm font-medium text-primary hover:underline">View all →</Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {query.data?.related.map((item) => <PropertyCard key={item.id} property={item} />)}
          </div>
        </section>
      )}

      <div className="mt-10 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> Listed {formatDate(property.publishedAt ?? property.createdAt)}</span>
        <span className="inline-flex items-center gap-1.5"><BedDouble className="h-3.5 w-3.5" /> Area unit: {areaLabel(property.areaUnit)}</span>
        <span>Demonstration data · TU BCA academic project</span>
      </div>
    </div>
  );
}
