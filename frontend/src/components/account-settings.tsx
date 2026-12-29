'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Panel } from '@/components/dashboard-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { canonicalDistrict, canonicalProvince, districtOptionsFor, NEPAL_PROVINCES, provinceOfDistrict } from '@/lib/nepal-locations';

const profileSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  phone: z.string().optional(),
  province: z.string().optional(),
  district: z.string().optional(),
  municipality: z.string().optional(),
  wardNumber: z.string().optional(),
  address: z.string().optional(),
  bio: z.string().optional(),
});
type ProfileValues = z.infer<typeof profileSchema>;

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
  confirmPassword: z.string().min(1, 'Confirm your new password'),
}).refine((d) => d.newPassword === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });
type PasswordValues = z.infer<typeof passwordSchema>;

export function AccountSettings() {
  const { user, refreshUser, logout } = useAuth();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: '', phone: '', province: '', district: '', municipality: '', wardNumber: '', address: '', bio: '' },
  });
  const passwordForm = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });

  useEffect(() => {
    if (!user) return;
    const savedDistrict = canonicalDistrict(user.profile?.district, user.profile?.province) || user.profile?.district || '';
    const savedProvince = canonicalProvince(user.profile?.province) || provinceOfDistrict(savedDistrict) || '';
    profileForm.reset({
      fullName: user.profile?.fullName ?? user.fullName ?? '',
      phone: user.profile?.phone ?? '',
      province: savedProvince,
      district: savedDistrict,
      municipality: user.profile?.municipality ?? '',
      wardNumber: user.profile?.wardNumber?.toString() ?? '',
      address: user.profile?.address ?? '',
      bio: user.profile?.bio ?? '',
    });
  }, [user, profileForm]);

  const saveProfile = async (values: ProfileValues) => {
    setSavingProfile(true);
    try {
      await api.patch('/auth/profile', {
        ...values,
        wardNumber: values.wardNumber ? Number(values.wardNumber) : null,
        phone: values.phone || null,
        province: values.province || null,
        district: values.district || null,
        municipality: values.municipality || null,
        address: values.address || null,
        bio: values.bio || null,
      });
      await refreshUser();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const selectedProvince = profileForm.watch('province') ?? '';
  const selectedDistrict = profileForm.watch('district') ?? '';
  const profileDistrictOptions = districtOptionsFor(selectedProvince, selectedDistrict);

  const changePassword = async (values: PasswordValues) => {
    setSavingPassword(true);
    try {
      await api.patch('/auth/change-password', { currentPassword: values.currentPassword, newPassword: values.newPassword });
      toast.success('Password changed. Please sign in again.');
      passwordForm.reset();
      await logout();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="Profile information" description="Keep your contact and location details up to date.">
        <form onSubmit={profileForm.handleSubmit(saveProfile)} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" {...profileForm.register('fullName')} />
            {profileForm.formState.errors.fullName && <p className="text-xs text-destructive">{profileForm.formState.errors.fullName.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" {...profileForm.register('phone')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="province">Province</Label>
            <Select
              id="province"
              value={selectedProvince}
              onChange={(e) => {
                const next = e.target.value;
                profileForm.setValue('province', next, { shouldDirty: true });
                if (next !== selectedProvince) {
                  profileForm.setValue('district', '', { shouldDirty: true });
                }
              }}
            >
              <option value="">Select province</option>
              {NEPAL_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="district">District</Label>
            <Select
              id="district"
              value={selectedDistrict}
              disabled={!selectedProvince}
              onChange={(e) => profileForm.setValue('district', e.target.value, { shouldDirty: true })}
            >
              <option value="">{selectedProvince ? `Select district in ${selectedProvince}` : 'Select province first'}</option>
              {profileDistrictOptions.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="municipality">Municipality</Label>
            <Input id="municipality" {...profileForm.register('municipality')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wardNumber">Ward number</Label>
            <Input id="wardNumber" type="number" min={1} {...profileForm.register('wardNumber')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="address">Address</Label>
            <Input id="address" {...profileForm.register('address')} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="bio">Bio (optional)</Label>
            <Textarea id="bio" rows={3} {...profileForm.register('bio')} />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={savingProfile}>{savingProfile ? 'Saving...' : 'Save profile'}</Button>
          </div>
        </form>
      </Panel>

      <Panel title="Security" description="Change your password. You will be signed out after a password change.">
        <form onSubmit={passwordForm.handleSubmit(changePassword)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="currentPassword">Current password</Label>
            <Input id="currentPassword" type="password" {...passwordForm.register('currentPassword')} />
            {passwordForm.formState.errors.currentPassword && <p className="text-xs text-destructive">{passwordForm.formState.errors.currentPassword.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">New password</Label>
            <Input id="newPassword" type="password" {...passwordForm.register('newPassword')} />
            {passwordForm.formState.errors.newPassword && <p className="text-xs text-destructive">{passwordForm.formState.errors.newPassword.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <Input id="confirmPassword" type="password" {...passwordForm.register('confirmPassword')} />
            {passwordForm.formState.errors.confirmPassword && <p className="text-xs text-destructive">{passwordForm.formState.errors.confirmPassword.message}</p>}
          </div>
          <Button type="submit" disabled={savingPassword}>{savingPassword ? 'Updating...' : 'Change password'}</Button>
        </form>
      </Panel>
    </div>
  );
}
