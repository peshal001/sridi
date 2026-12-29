'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { Panel } from '@/components/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import type { Amenity, Category, CategoryType } from '@/lib/types';

const CATEGORY_TYPES: CategoryType[] = ['HOUSE', 'LAND', 'APARTMENT', 'COMMERCIAL'];

interface CategoryFormState {
  name: string;
  type: CategoryType;
  description: string;
  icon: string;
  sortOrder: string;
  isActive: boolean;
}

const emptyCategory: CategoryFormState = {
  name: '', type: 'HOUSE', description: '', icon: '', sortOrder: '0', isActive: true,
};

export function CategoriesPanel() {
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryFormState>(emptyCategory);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categories = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await api.get('/categories?all=true')).data.data as Category[],
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-categories'] });
    qc.invalidateQueries({ queryKey: ['categories'] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        description: form.description.trim(),
        icon: form.icon.trim(),
        sortOrder: Number(form.sortOrder || 0),
        isActive: form.isActive,
      };
      if (editingId) return (await api.patch(`/admin/categories/${editingId}`, payload)).data;
      return (await api.post('/admin/categories', payload)).data;
    },
    onSuccess: () => {
      toast.success(editingId ? 'Category updated' : 'Category created');
      setEditingId(null);
      setForm(emptyCategory);
      invalidate();
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/admin/categories/${id}`)).data,
    onSuccess: () => {
      toast.success('Category deleted');
      setConfirmDeleteId(null);
      if (editingId === confirmDeleteId) {
        setEditingId(null);
        setForm(emptyCategory);
      }
      invalidate();
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const startEdit = (c: Category) => {
    setEditingId(c.id);
    setForm({
      name: c.name,
      type: c.type,
      description: c.description ?? '',
      icon: c.icon ?? '',
      sortOrder: String(c.sortOrder ?? 0),
      isActive: c.isActive !== false,
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Panel title={editingId ? 'Edit category' : 'New category'} description="Categories group listings on search and filter pages.">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (form.name.trim().length < 2) { toast.error('Category name must be at least 2 characters'); return; }
            saveMutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">Name</Label>
            <Input id="cat-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Residential House" maxLength={80} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-type">Type</Label>
            <Select id="cat-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as CategoryType })}>
              {CATEGORY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-desc">Description (optional)</Label>
            <Textarea id="cat-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cat-icon">Icon name</Label>
              <Input id="cat-icon" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} placeholder="home" maxLength={60} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-sort">Sort order</Label>
              <Input id="cat-sort" type="number" min={0} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="h-4 w-4 accent-emerald-800" />
            Active (visible for new listings)
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={saveMutation.isPending}>
              <Plus className="h-4 w-4" /> {editingId ? 'Save changes' : 'Create category'}
            </Button>
            {editingId && (
              <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(emptyCategory); }}>Cancel</Button>
            )}
          </div>
        </form>
      </Panel>

      <Panel title="All categories" description={`${categories.data?.length ?? 0} categories configured.`}>
        {categories.isLoading ? (
          <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2.5 pr-3">Category</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Order</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {categories.data?.map((c) => (
                  <tr key={c.id} className={editingId === c.id ? 'bg-secondary/50' : ''}>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-primary">{c.name}</p>
                      <p className="text-xs text-muted-foreground">/{c.slug}{c.description ? ` · ${c.description}` : ''}</p>
                    </td>
                    <td className="py-3 pr-3"><Badge variant="outline">{c.type}</Badge></td>
                    <td className="py-3 pr-3">{c.sortOrder ?? 0}</td>
                    <td className="py-3 pr-3">{c.isActive !== false ? <Badge variant="success">Active</Badge> : <Badge variant="secondary">Inactive</Badge>}</td>
                    <td className="py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="ghost" onClick={() => startEdit(c)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                        {confirmDeleteId === c.id ? (
                          <>
                            <Button size="sm" variant="destructive" onClick={() => deleteMutation.mutate(c.id)} disabled={deleteMutation.isPending}>Confirm</Button>
                            <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>Cancel</Button>
                          </>
                        ) : (
                          <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmDeleteId(c.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 text-xs text-muted-foreground">Categories linked to any listings (including archived ones) cannot be deleted; deactivate them instead.</p>
          </div>
        )}
      </Panel>
    </div>
  );
}

export function AmenitiesPanel() {
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const amenities = useQuery({
    queryKey: ['admin-amenities'],
    queryFn: async () => (await api.get('/amenities?all=true')).data.data as Amenity[],
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-amenities'] });
    qc.invalidateQueries({ queryKey: ['amenities'] });
  };

  const resetForm = () => { setEditingId(null); setName(''); setDescription(''); setIsActive(true); };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = { name: name.trim(), description: description.trim(), isActive };
      if (editingId) return (await api.patch(`/admin/amenities/${editingId}`, payload)).data;
      return (await api.post('/admin/amenities', payload)).data;
    },
    onSuccess: () => {
      toast.success(editingId ? 'Amenity updated' : 'Amenity created');
      resetForm();
      invalidate();
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/admin/amenities/${id}`)).data,
    onSuccess: () => { toast.success('Amenity deleted'); setConfirmDeleteId(null); invalidate(); },
    onError: (err) => toast.error(apiError(err)),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Panel title={editingId ? 'Edit amenity' : 'New amenity'} description="Amenities appear as selectable features on property forms.">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim().length < 2) { toast.error('Amenity name must be at least 2 characters'); return; }
            saveMutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="am-name">Name</Label>
            <Input id="am-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Solar Water Heater" maxLength={80} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="am-desc">Description (optional)</Label>
            <Textarea id="am-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={255} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-emerald-800" />
            Active
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={saveMutation.isPending}>{editingId ? 'Save changes' : 'Add amenity'}</Button>
            {editingId && <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>}
          </div>
        </form>
      </Panel>

      <Panel title="All amenities" description={`${amenities.data?.length ?? 0} amenities available.`}>
        {amenities.isLoading ? (
          <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {amenities.data?.map((a) => (
              <div key={a.id} className={`rounded-md border p-4 ${editingId === a.id ? 'border-primary bg-secondary/40' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-primary">{a.name}</p>
                  {a.isActive !== false ? <Badge variant="success">Active</Badge> : <Badge variant="secondary">Off</Badge>}
                </div>
                {a.description && <p className="mt-1 text-xs text-muted-foreground">{a.description}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    size="sm" variant="outline"
                    onClick={() => { setEditingId(a.id); setName(a.name); setDescription(a.description ?? ''); setIsActive(a.isActive !== false); }}
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </Button>
                  {confirmDeleteId === a.id ? (
                    <>
                      <Button size="sm" variant="destructive" onClick={() => deleteMutation.mutate(a.id)} disabled={deleteMutation.isPending}>Delete</Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>No</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmDeleteId(a.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
