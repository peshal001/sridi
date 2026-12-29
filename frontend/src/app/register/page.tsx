'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth-context';
import { apiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

const schema = z.object({
  fullName: z.string().min(2, 'Full name is required').max(120),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().max(30).optional(),
  role: z.enum(['BUYER', 'SELLER']),
  password: z.string().min(8, 'Password must be at least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });
type FormValues = z.infer<typeof schema>;

function RegisterInner() {
  const { register: registerUser } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const defaultRole = search.get('role') === 'SELLER' ? 'SELLER' : 'BUYER';
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { role: defaultRole },
  });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const user = await registerUser({
        email: values.email,
        password: values.password,
        fullName: values.fullName,
        role: values.role,
        phone: values.phone || undefined,
      });
      router.replace(user.role === 'SELLER' ? '/dashboard/seller' : '/dashboard/buyer');
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container flex min-h-[75vh] items-center justify-center py-12">
      <Card className="w-full max-w-2xl border-0 shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl text-primary">Create your Sridi account</CardTitle>
          <CardDescription>Register as a buyer to discover properties, or as a seller to list houses and land across Nepal.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" placeholder="Your full name" {...register('fullName')} />
              {errors.fullName && <p className="text-xs text-destructive">{errors.fullName.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email address</Label>
              <Input id="email" type="email" placeholder="you@example.com" {...register('email')} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone number (optional)</Label>
              <Input id="phone" placeholder="+977-98XXXXXXXX" {...register('phone')} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="role">I want to</Label>
              <Select id="role" {...register('role')}>
                <option value="BUYER">Buy / browse properties (Buyer)</option>
                <option value="SELLER">List and sell properties (Seller)</option>
              </Select>
              {errors.role && <p className="text-xs text-destructive">{errors.role.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="Minimum 8 characters" {...register('password')} />
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <Input id="confirmPassword" type="password" placeholder="Re-enter password" {...register('confirmPassword')} />
              {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>}
            </div>
            <div className="sm:col-span-2">
              <p className="mb-4 text-xs text-muted-foreground">
                By registering, you agree to Sridi&apos;s <Link href="/terms" className="text-primary underline">Terms</Link> and <Link href="/privacy-policy" className="text-primary underline">Privacy Policy</Link>. Administrative listing approval does not certify legal ownership.
              </p>
              <Button type="submit" className="w-full" disabled={loading}>
                <UserPlus className="h-4 w-4" /> {loading ? 'Creating account...' : 'Create account'}
              </Button>
            </div>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account? <Link href="/login" className="font-medium text-primary hover:underline">Sign in</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return <Suspense fallback={<div className="container py-20 text-center text-muted-foreground">Loading...</div>}><RegisterInner /></Suspense>;
}
