'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth-context';
import { apiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
type FormValues = z.infer<typeof schema>;

function LoginInner() {
  const { login } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get('next');
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const user = await login(values.email, values.password);
      const destination = next || (user.role === 'ADMIN' ? '/dashboard/admin' : user.role === 'SELLER' ? '/dashboard/seller' : '/dashboard/buyer');
      router.replace(destination);
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (email: string, password: string) => {
    setValue('email', email);
    setValue('password', password);
  };

  return (
    <div className="container flex min-h-[75vh] items-center justify-center py-12">
      <div className="grid w-full max-w-4xl gap-8 lg:grid-cols-2">
        <div className="hidden flex-col justify-center rounded-xl bg-primary p-10 text-primary-foreground lg:flex">
          <div className="font-serif text-3xl font-bold tracking-[0.14em]">SRIDI</div>
          <div className="mt-2 h-[2px] w-12 bg-gold" />
          <p className="mt-6 text-lg font-medium">Welcome back to Nepal&apos;s transparent property marketplace.</p>
          <p className="mt-3 text-sm leading-relaxed text-primary-foreground/75">
            Manage your listings, track inquiries, save favourite properties and communicate directly with buyers or sellers from your Sridi dashboard.
          </p>
          <div className="mt-8 space-y-3 text-sm text-primary-foreground/80">
            <p className="flex items-center gap-2"><Building2 className="h-4 w-4 text-gold" /> Verified listing approval workflow</p>
            <p className="flex items-center gap-2"><Building2 className="h-4 w-4 text-gold" /> Direct buyer–seller communication</p>
            <p className="flex items-center gap-2"><Building2 className="h-4 w-4 text-gold" /> Houses and land across Nepal</p>
          </div>
        </div>

        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-2xl text-primary">Sign in</CardTitle>
            <CardDescription>Enter your credentials to access your Sridi account.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input id="email" type="email" placeholder="you@example.com" autoComplete="email" {...register('email')} />
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link href="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link>
                </div>
                <Input id="password" type="password" placeholder="Enter your password" autoComplete="current-password" {...register('password')} />
                {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                <LogIn className="h-4 w-4" /> {loading ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>

            <div className="mt-6 rounded-md border bg-secondary/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Demo accounts (TU BCA demonstration)</p>
              <div className="mt-3 grid gap-2 text-xs">
                <button type="button" onClick={() => fillDemo('admin@sridi.example', 'Admin@123')} className="rounded border bg-white px-3 py-2 text-left hover:bg-secondary">
                  <span className="font-medium text-primary">Administrator:</span> admin@sridi.example / Admin@123
                </button>
                <button type="button" onClick={() => fillDemo('seller@sridi.example', 'Seller@123')} className="rounded border bg-white px-3 py-2 text-left hover:bg-secondary">
                  <span className="font-medium text-primary">Seller:</span> seller@sridi.example / Seller@123
                </button>
                <button type="button" onClick={() => fillDemo('buyer@sridi.example', 'Buyer@123')} className="rounded border bg-white px-3 py-2 text-left hover:bg-secondary">
                  <span className="font-medium text-primary">Buyer:</span> buyer@sridi.example / Buyer@123
                </button>
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              Don&apos;t have an account? <Link href="/register" className="font-medium text-primary hover:underline">Create one</Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<div className="container py-20 text-center text-muted-foreground">Loading...</div>}><LoginInner /></Suspense>;
}
