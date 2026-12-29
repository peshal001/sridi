'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { Panel } from '@/components/dashboard-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

const KNOWN_FIELDS: { key: string; label: string; multiline?: boolean; placeholder?: string }[] = [
  { key: 'siteName', label: 'Site name', placeholder: 'Sridi Real Estate Management System' },
  { key: 'contactEmail', label: 'Contact email', placeholder: 'info@sridi.example' },
  { key: 'contactPhone', label: 'Contact phone', placeholder: '+977-9800000000' },
  { key: 'officeAddress', label: 'Office address', placeholder: 'Lalitpur, Nepal' },
  {
    key: 'disclaimer',
    label: 'Platform disclaimer',
    multiline: true,
    placeholder: 'Sridi is a property discovery platform. Administrative listing approval does not verify legal ownership...',
  },
];

export function AdminSettingsPanel() {
  const qc = useQueryClient();
  const settings = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await api.get('/admin/settings')).data.data as Record<string, unknown>,
  });

  const [values, setValues] = useState<Record<string, string>>({});
  const [extraRows, setExtraRows] = useState<{ id: string; key: string; value: string }[]>([]);

  useEffect(() => {
    if (!settings.data) return;
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(settings.data)) {
      normalized[k] = typeof v === 'string' ? v : JSON.stringify(v);
    }
    setValues(normalized);
    setExtraRows(
      Object.keys(normalized)
        .filter((k) => !KNOWN_FIELDS.some((f) => f.key === k))
        .map((k) => ({ id: k, key: k, value: normalized[k] })),
    );
  }, [settings.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, string> = { ...values };
      for (const row of extraRows) {
        if (row.key.trim()) payload[row.key.trim()] = row.value;
      }
      return (await api.patch('/admin/settings', { settings: payload })).data;
    },
    onSuccess: () => {
      toast.success('Platform settings saved');
      qc.invalidateQueries({ queryKey: ['admin-settings'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  if (settings.isLoading) {
    return <Panel title="Platform settings"><Skeleton className="h-72 w-full" /></Panel>;
  }

  return (
    <Panel
      title="Platform settings"
      description="Configure public contact details and the legal disclaimer stored in the database."
      action={<Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>{saveMutation.isPending ? 'Saving...' : 'Save settings'}</Button>}
    >
      <div className="grid gap-5 md:grid-cols-2">
        {KNOWN_FIELDS.map((field) => (
          <div key={field.key} className={`space-y-1.5 ${field.multiline ? 'md:col-span-2' : ''}`}>
            <Label htmlFor={`setting-${field.key}`}>{field.label}</Label>
            {field.multiline ? (
              <Textarea
                id={`setting-${field.key}`}
                rows={4}
                value={values[field.key] ?? ''}
                placeholder={field.placeholder}
                onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
              />
            ) : (
              <Input
                id={`setting-${field.key}`}
                value={values[field.key] ?? ''}
                placeholder={field.placeholder}
                onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
              />
            )}
            <p className="text-xs text-muted-foreground">Key: <code>{field.key}</code></p>
          </div>
        ))}
      </div>

      <div className="mt-8 border-t pt-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-primary">Additional configuration keys</h3>
            <p className="text-xs text-muted-foreground">Custom key/value settings stored in the platform settings table.</p>
          </div>
          <Button
            variant="outline" size="sm"
            onClick={() => setExtraRows((rows) => [...rows, { id: `new-${Date.now()}-${rows.length}`, key: '', value: '' }])}
          >
            <Plus className="h-3.5 w-3.5" /> Add key
          </Button>
        </div>
        {extraRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No extra keys configured.</p>
        ) : (
          <div className="space-y-3">
            {extraRows.map((row) => (
              <div key={row.id} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={row.key}
                  placeholder="Setting key"
                  onChange={(e) => setExtraRows((rows) => rows.map((r) => (r.id === row.id ? { ...r, key: e.target.value } : r)))}
                />
                <Input
                  value={row.value}
                  placeholder="Value"
                  onChange={(e) => setExtraRows((rows) => rows.map((r) => (r.id === row.id ? { ...r, value: e.target.value } : r)))}
                />
                <Button
                  type="button" variant="ghost"
                  onClick={() => setExtraRows((rows) => rows.filter((r) => r.id !== row.id))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}
