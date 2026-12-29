'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, ImagePlus, Save, Send } from 'lucide-react';
import { api, apiError, apiFieldErrors } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { toSquareFeet, formatArea } from '@/lib/utils';
import { canonicalDistrict, canonicalProvince, districtOptionsFor, NEPAL_PROVINCES, provinceOfDistrict } from '@/lib/nepal-locations';
import type { Amenity, AreaUnit, Category, Property } from '@/lib/types';

const STEPS = ['Basic details', 'Location', 'Pricing & area', 'Specifications', 'Amenities', 'Photos & review'] as const;
const AREA_UNITS: AreaUnit[] = ['AANA', 'PAISA', 'DAAM', 'ROPANI', 'BIGHA', 'KATTHA', 'DHUR', 'SQFT', 'SQM'];

type FormState = {
  title: string; description: string; categoryId: string;
  province: string; district: string; municipality: string; wardNumber: string; address: string; landmark: string;
  priceNpr: string; negotiable: boolean; areaValue: string; areaUnit: AreaUnit; roadAccess: boolean; roadWidth: string;
  sellerContactName: string; sellerContactPhone: string; sellerContactEmail: string;
  bedrooms: string; bathrooms: string; kitchens: string; livingRooms: string; floors: string; builtUpAreaSqft: string; parkingSpaces: string;
  furnishingStatus: string; waterSupply: boolean; electricity: boolean; drainage: boolean; internet: boolean; gardenOrBalcony: boolean;
  landShape: string; roadType: string; waterAvailability: boolean; electricityAvailability: boolean; landUseCategory: string;
  amenityIds: string[];
};

const initial: FormState = {
  title: '', description: '', categoryId: '',
  province: '', district: '', municipality: '', wardNumber: '', address: '', landmark: '',
  priceNpr: '', negotiable: false, areaValue: '', areaUnit: 'AANA', roadAccess: true, roadWidth: '',
  sellerContactName: '', sellerContactPhone: '', sellerContactEmail: '',
  bedrooms: '', bathrooms: '', kitchens: '', livingRooms: '', floors: '', builtUpAreaSqft: '', parkingSpaces: '0',
  furnishingStatus: 'UNFURNISHED', waterSupply: true, electricity: true, drainage: true, internet: false, gardenOrBalcony: false,
  landShape: '', roadType: 'BLACKTOP', waterAvailability: false, electricityAvailability: false, landUseCategory: 'RESIDENTIAL',
  amenityIds: [],
};

function fromProperty(p: Property): FormState {
  const district = canonicalDistrict(p.district, p.province) || p.district || '';
  const province = canonicalProvince(p.province) || provinceOfDistrict(district) || p.province || '';
  return {
    ...initial,
    title: p.title, description: p.description, categoryId: p.category.id,
    province, district, municipality: p.municipality, wardNumber: p.wardNumber?.toString() ?? '', address: p.address, landmark: p.landmark ?? '',
    priceNpr: String(p.priceNpr), negotiable: p.negotiable, areaValue: String(p.areaValue), areaUnit: p.areaUnit, roadAccess: p.roadAccess, roadWidth: p.roadWidth?.toString() ?? '',
    sellerContactName: p.sellerContactName ?? p.seller.fullName ?? '', sellerContactPhone: p.sellerContactPhone ?? '', sellerContactEmail: p.sellerContactEmail ?? '',
    bedrooms: p.houseDetail?.bedrooms?.toString() ?? '', bathrooms: p.houseDetail?.bathrooms?.toString() ?? '', kitchens: p.houseDetail?.kitchens?.toString() ?? '',
    livingRooms: p.houseDetail?.livingRooms?.toString() ?? '', floors: p.houseDetail?.floors?.toString() ?? '', builtUpAreaSqft: p.houseDetail?.builtUpAreaSqft?.toString() ?? '',
    parkingSpaces: p.houseDetail?.parkingSpaces?.toString() ?? '0', furnishingStatus: p.houseDetail?.furnishingStatus ?? 'UNFURNISHED',
    waterSupply: p.houseDetail?.waterSupply ?? true, electricity: p.houseDetail?.electricity ?? true, drainage: p.houseDetail?.drainage ?? true,
    internet: p.houseDetail?.internet ?? false, gardenOrBalcony: p.houseDetail?.gardenOrBalcony ?? false,
    landShape: p.landDetail?.landShape ?? '', roadType: p.landDetail?.roadType ?? 'BLACKTOP', waterAvailability: p.landDetail?.waterAvailability ?? false,
    electricityAvailability: p.landDetail?.electricityAvailability ?? false, landUseCategory: p.landDetail?.landUseCategory ?? 'RESIDENTIAL',
    amenityIds: p.amenities.map((a) => a.id),
  };
}

export function PropertyForm() {
  const router = useRouter();
  const search = useSearchParams();
  const editId = search.get('edit');
  const qc = useQueryClient();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(initial);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  const categories = useQuery({ queryKey: ['categories'], queryFn: async () => (await api.get('/categories')).data.data as Category[] });
  const amenities = useQuery({ queryKey: ['amenities'], queryFn: async () => (await api.get('/amenities')).data.data as Amenity[] });
  const existing = useQuery({
    queryKey: ['property-edit', editId],
    queryFn: async () => (await api.get(`/properties/${editId}`)).data.data as { property: Property },
    enabled: !!editId,
  });

  useEffect(() => { if (existing.data?.property) setForm(fromProperty(existing.data.property)); }, [existing.data]);
  useEffect(() => {
    if (editId || !user) return;
    setForm((f) => ({
      ...f,
      sellerContactName: f.sellerContactName || user.profile?.fullName || user.fullName || '',
      sellerContactPhone: f.sellerContactPhone || user.profile?.phone || '',
    }));
  }, [editId, user]);
  useEffect(() => { return () => { previews.forEach((u) => URL.revokeObjectURL(u)); }; }, [previews]);

  const selectedCategory = useMemo(() => categories.data?.find((c) => c.id === form.categoryId), [categories.data, form.categoryId]);
  const isLand = selectedCategory?.type === 'LAND';

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const districtOptions = useMemo(() => districtOptionsFor(form.province, form.district), [form.province, form.district]);

  const onFiles = (list: FileList | null) => {
    const next = Array.from(list ?? []);
    setFiles((prev) => [...prev, ...next]);
    setPreviews((prev) => [...prev, ...next.map((f) => URL.createObjectURL(f))]);
  };
  const moveFile = (index: number, dir: -1 | 1) => {
    setFiles((prev) => { const arr = [...prev]; const j = index + dir; if (j < 0 || j >= arr.length) return arr; [arr[index], arr[j]] = [arr[j], arr[index]]; return arr; });
    setPreviews((prev) => { const arr = [...prev]; const j = index + dir; if (j < 0 || j >= arr.length) return arr; [arr[index], arr[j]] = [arr[j], arr[index]]; return arr; });
  };
  const removeFile = (index: number) => { setFiles((prev) => prev.filter((_, i) => i !== index)); setPreviews((prev) => prev.filter((_, i) => i !== index)); };

  const buildPayload = () => {
    const fd = new FormData();
    const entries: Record<string, string> = {
      title: form.title, description: form.description, categoryId: form.categoryId,
      province: form.province, district: form.district, municipality: form.municipality, address: form.address,
      priceNpr: form.priceNpr, negotiable: String(form.negotiable), areaValue: form.areaValue, areaUnit: form.areaUnit,
      roadAccess: String(form.roadAccess), sellerContactName: form.sellerContactName, sellerContactPhone: form.sellerContactPhone,
    };
    if (form.wardNumber) entries.wardNumber = form.wardNumber;
    if (form.landmark) entries.landmark = form.landmark;
    if (form.roadWidth) entries.roadWidth = form.roadWidth;
    if (form.sellerContactEmail) entries.sellerContactEmail = form.sellerContactEmail;
    Object.entries(entries).forEach(([k, v]) => fd.append(k, v));
    fd.append('amenityIds', JSON.stringify(form.amenityIds));
    if (isLand) {
      fd.append('landDetail', JSON.stringify({
        landShape: form.landShape || undefined, roadType: form.roadType, waterAvailability: form.waterAvailability,
        electricityAvailability: form.electricityAvailability, landUseCategory: form.landUseCategory,
      }));
    } else {
      fd.append('houseDetail', JSON.stringify({
        bedrooms: form.bedrooms ? Number(form.bedrooms) : undefined,
        bathrooms: form.bathrooms ? Number(form.bathrooms) : undefined,
        kitchens: form.kitchens ? Number(form.kitchens) : undefined,
        livingRooms: form.livingRooms ? Number(form.livingRooms) : undefined,
        floors: form.floors ? Number(form.floors) : undefined,
        builtUpAreaSqft: form.builtUpAreaSqft ? Number(form.builtUpAreaSqft) : undefined,
        parkingSpaces: form.parkingSpaces ? Number(form.parkingSpaces) : 0,
        furnishingStatus: form.furnishingStatus,
        waterSupply: form.waterSupply, electricity: form.electricity, drainage: form.drainage, internet: form.internet, gardenOrBalcony: form.gardenOrBalcony,
      }));
    }
    files.forEach((f) => fd.append('images', f));
    return fd;
  };

  const saveMutation = useMutation({
    mutationFn: async (submitAfter: boolean) => {
      const fd = buildPayload();
      const config = { headers: { 'Content-Type': undefined as unknown as string } };
      const res = editId ? await api.patch(`/properties/${editId}`, fd, config) : await api.post('/properties', fd, config);
      const saved = res.data.data as Property;
      if (submitAfter) await api.post(`/properties/${saved.id}/submit`);
      return { saved, submitAfter };
    },
    onSuccess: ({ saved, submitAfter }) => {
      qc.invalidateQueries({ queryKey: ['my-properties'] });
      qc.invalidateQueries({ queryKey: ['seller-stats'] });
      toast.success(submitAfter ? 'Property submitted for admin approval' : 'Property draft saved');
      if (!editId) router.replace(`/dashboard/seller/new?edit=${saved.id}`);
      if (submitAfter) router.push('/dashboard/seller/properties');
    },
    onError: (err) => {
      const fields = apiFieldErrors(err);
      const keys = Object.keys(fields);
      if (keys.length) {
        const first = keys[0];
        toast.error(`${fields[first]} (${first})`);
        if (['title', 'description', 'categoryId'].includes(first)) setStep(0);
        else if (['province', 'district', 'municipality', 'address', 'wardNumber'].includes(first)) setStep(1);
        else if (['priceNpr', 'areaValue', 'areaUnit', 'sellerContactName', 'sellerContactPhone', 'sellerContactEmail'].includes(first)) setStep(2);
      } else {
        toast.error(apiError(err));
      }
    },
  });

  const validateForm = () => {
    if (form.title.trim().length < 5) { toast.error('Title must be at least 5 characters'); setStep(0); return false; }
    if (!form.categoryId) { toast.error('Select a property category'); setStep(0); return false; }
    if (form.description.trim().length < 20) { toast.error('Description must be at least 20 characters'); setStep(0); return false; }
    if (!form.province) { toast.error('Select a province (step 2: Location)'); setStep(1); return false; }
    if (form.district.trim().length < 2) { toast.error('Select a district from the selected province (step 2: Location)'); setStep(1); return false; }
    if (form.municipality.trim().length < 2 || form.address.trim().length < 3) {
      toast.error('Complete municipality and address (step 2: Location)'); setStep(1); return false;
    }
    if (!form.priceNpr || Number(form.priceNpr) <= 0) { toast.error('Enter a valid price in NPR (step 3)'); setStep(2); return false; }
    if (!form.areaValue || Number(form.areaValue) <= 0) { toast.error('Enter a valid land/property area (step 3)'); setStep(2); return false; }
    if (form.sellerContactName.trim().length < 2 || form.sellerContactPhone.trim().length < 6) {
      toast.error('Provide seller contact name and phone (step 3)'); setStep(2); return false;
    }
    return true;
  };

  const saveDraft = () => { if (validateForm()) saveMutation.mutate(false); };
  const submitApproval = () => {
    if (!validateForm()) return;
    if (!editId && files.length === 0) { toast.error('Add at least one photograph before submitting (step 6)'); setStep(5); return; }
    saveMutation.mutate(true);
  };

  const sqftPreview = form.areaValue ? toSquareFeet(Number(form.areaValue), form.areaUnit) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {STEPS.map((s, i) => (
          <button key={s} onClick={() => setStep(i)} className={`rounded-full px-3 py-1.5 text-xs font-medium ${i === step ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}>
            {i + 1}. {s}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{editId ? 'Edit property listing' : 'Create property listing'}</CardTitle>
          <CardDescription>Complete the steps below. You can save as draft and submit for admin approval when ready.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {step === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2"><Label>Property title</Label><Input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Modern family house in Lalitpur" /></div>
              <div className="space-y-1.5"><Label>Category</Label><Select value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}><option value="">Select category</option>{categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}</Select></div>
              <div className="space-y-1.5"><Label>Listing type</Label><div className="rounded-md border bg-secondary/40 px-3 py-2 text-sm text-muted-foreground">{selectedCategory?.type ?? 'Select a category first'}</div></div>
              <div className="space-y-1.5 sm:col-span-2"><Label>Description</Label><Textarea rows={6} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Describe the property, surroundings, access and key selling points." /></div>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="property-province">Province</Label>
                <Select
                  id="property-province"
                  value={form.province}
                  onChange={(e) => {
                    const nextProvince = e.target.value;
                    setForm((f) => ({
                      ...f,
                      province: nextProvince,
                      district: nextProvince === f.province ? f.district : '',
                      municipality: nextProvince === f.province ? f.municipality : '',
                    }));
                  }}
                >
                  <option value="">Select province</option>
                  {NEPAL_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="property-district">District</Label>
                <Select id="property-district" value={form.district} disabled={!form.province} onChange={(e) => set('district', e.target.value)}>
                  <option value="">{form.province ? `Select district in ${form.province}` : 'Select province first'}</option>
                  {districtOptions.map((d) => <option key={d} value={d}>{d}</option>)}
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  {form.province ? `Showing ${districtOptions.length} district${districtOptions.length === 1 ? '' : 's'} in ${form.province}` : 'Choose a province first to see its districts'}
                </p>
              </div>
              <div className="space-y-1.5"><Label>Municipality</Label><Input value={form.municipality} onChange={(e) => set('municipality', e.target.value)} placeholder="e.g. Budhanilkantha Municipality" /></div>
              <div className="space-y-1.5"><Label>Ward number</Label><Input type="number" min={1} value={form.wardNumber} onChange={(e) => set('wardNumber', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Address / area</Label><Input value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Street/area" /></div>
              <div className="space-y-1.5"><Label>Landmark</Label><Input value={form.landmark} onChange={(e) => set('landmark', e.target.value)} placeholder="Nearby landmark" /></div>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Asking price (NPR)</Label><Input type="number" min={0} value={form.priceNpr} onChange={(e) => set('priceNpr', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Negotiable</Label><Select value={String(form.negotiable)} onChange={(e) => set('negotiable', e.target.value === 'true')}><option value="false">No</option><option value="true">Yes</option></Select></div>
              <div className="space-y-1.5"><Label>Area value</Label><Input type="number" min={0} step="any" value={form.areaValue} onChange={(e) => set('areaValue', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Area unit</Label><Select value={form.areaUnit} onChange={(e) => set('areaUnit', e.target.value as AreaUnit)}>{AREA_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</Select></div>
              <div className="space-y-1.5"><Label>Road access</Label><Select value={String(form.roadAccess)} onChange={(e) => set('roadAccess', e.target.value === 'true')}><option value="true">Yes</option><option value="false">No</option></Select></div>
              <div className="space-y-1.5"><Label>Road width (ft)</Label><Input type="number" min={0} value={form.roadWidth} onChange={(e) => set('roadWidth', e.target.value)} /></div>
              <div className="space-y-1.5 sm:col-span-2 rounded-md bg-secondary/40 p-3 text-sm text-muted-foreground">Normalized area preview: <span className="font-medium text-primary">{sqftPreview ? `${formatArea(sqftPreview, 'SQFT')}` : '—'}</span> (used internally for search/filter consistency).</div>
              <div className="space-y-1.5"><Label>Seller contact name</Label><Input value={form.sellerContactName} onChange={(e) => set('sellerContactName', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Seller contact phone</Label><Input value={form.sellerContactPhone} onChange={(e) => set('sellerContactPhone', e.target.value)} /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label>Seller contact email (optional)</Label><Input value={form.sellerContactEmail} onChange={(e) => set('sellerContactEmail', e.target.value)} /></div>
            </div>
          )}

          {step === 3 && !isLand && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Bedrooms</Label><Input type="number" min={0} value={form.bedrooms} onChange={(e) => set('bedrooms', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Bathrooms</Label><Input type="number" min={0} value={form.bathrooms} onChange={(e) => set('bathrooms', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Kitchens</Label><Input type="number" min={0} value={form.kitchens} onChange={(e) => set('kitchens', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Living rooms</Label><Input type="number" min={0} value={form.livingRooms} onChange={(e) => set('livingRooms', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Floors</Label><Input type="number" min={0} value={form.floors} onChange={(e) => set('floors', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Built-up area (sq ft)</Label><Input type="number" min={0} value={form.builtUpAreaSqft} onChange={(e) => set('builtUpAreaSqft', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Parking spaces</Label><Input type="number" min={0} value={form.parkingSpaces} onChange={(e) => set('parkingSpaces', e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Furnishing</Label><Select value={form.furnishingStatus} onChange={(e) => set('furnishingStatus', e.target.value)}><option value="UNFURNISHED">Unfurnished</option><option value="SEMI_FURNISHED">Semi-furnished</option><option value="FURNISHED">Furnished</option></Select></div>
              {([['waterSupply','Water supply'],['electricity','Electricity'],['drainage','Drainage'],['internet','Internet'],['gardenOrBalcony','Garden / balcony']] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} /> {label}</label>
              ))}
            </div>
          )}

          {step === 3 && isLand && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Land shape</Label><Input value={form.landShape} onChange={(e) => set('landShape', e.target.value)} placeholder="e.g. Rectangular" /></div>
              <div className="space-y-1.5"><Label>Road type</Label><Select value={form.roadType} onChange={(e) => set('roadType', e.target.value)}><option value="BLACKTOP">Blacktop</option><option value="GRAVEL">Gravel</option><option value="EARTH">Earth</option><option value="CONCRETE">Concrete</option></Select></div>
              <div className="space-y-1.5"><Label>Land use category</Label><Select value={form.landUseCategory} onChange={(e) => set('landUseCategory', e.target.value)}><option value="RESIDENTIAL">Residential</option><option value="COMMERCIAL">Commercial</option><option value="AGRICULTURAL">Agricultural</option><option value="MIXED_USE">Mixed use</option><option value="INDUSTRIAL">Industrial</option></Select></div>
              <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><input type="checkbox" checked={form.waterAvailability} onChange={(e) => set('waterAvailability', e.target.checked)} /> Water availability</label>
              <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><input type="checkbox" checked={form.electricityAvailability} onChange={(e) => set('electricityAvailability', e.target.checked)} /> Electricity availability</label>
            </div>
          )}

          {step === 4 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {amenities.data?.map((a) => {
                const checked = form.amenityIds.includes(a.id);
                return (
                  <label key={a.id} className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm ${checked ? 'border-primary bg-secondary' : ''}`}>
                    <input type="checkbox" checked={checked} onChange={(e) => set('amenityIds', e.target.checked ? [...form.amenityIds, a.id] : form.amenityIds.filter((id) => id !== a.id))} />
                    {a.name}
                  </label>
                );
              })}
              {!amenities.data?.length && <p className="text-sm text-muted-foreground">No amenities configured yet.</p>}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div className="rounded-md border border-dashed p-6 text-center">
                <ImagePlus className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">Upload property photographs</p>
                <p className="text-xs text-muted-foreground">JPEG/PNG/WebP/AVIF, up to 10 images, 5 MB each.</p>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="mt-4 block w-full text-sm" onChange={(e) => onFiles(e.target.files)} />
              </div>
              {previews.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {previews.map((src, i) => (
                    <div key={src} className="overflow-hidden rounded-md border">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={`Preview ${i + 1}`} className="h-40 w-full object-cover" />
                      <div className="flex items-center justify-between gap-2 p-2 text-xs">
                        <span>{i === 0 ? <Badge variant="gold">Primary</Badge> : `Image ${i + 1}`}</span>
                        <div className="flex gap-1">
                          <Button type="button" size="sm" variant="ghost" onClick={() => moveFile(i, -1)}>↑</Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => moveFile(i, 1)}>↓</Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => removeFile(i)}>Remove</Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {editId && existing.data?.property?.images?.length ? (
                <div className="rounded-md bg-secondary/40 p-4 text-sm text-muted-foreground">
                  Existing images are kept. Newly uploaded images will be added. (Current: {existing.data.property.images.length} image(s))
                </div>
              ) : null}
              <div className="rounded-md border bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-medium">Before submitting for approval</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li>Ensure title, location, price, area and contact details are accurate.</li>
                  <li>Upload clear photographs (at least one required for submission).</li>
                  <li>Administrative approval does not certify legal ownership.</li>
                </ul>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
            <Button type="button" variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}><ArrowLeft className="h-4 w-4" /> Back</Button>
            <div className="flex flex-wrap gap-2">
              {step < STEPS.length - 1 && <Button type="button" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>Next <ArrowRight className="h-4 w-4" /></Button>}
              <Button type="button" variant="secondary" disabled={saveMutation.isPending} onClick={saveDraft}><Save className="h-4 w-4" /> {saveMutation.isPending ? 'Saving...' : 'Save draft'}</Button>
              <Button type="button" disabled={saveMutation.isPending} onClick={submitApproval}><Send className="h-4 w-4" /> Submit for approval</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
