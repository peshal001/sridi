'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const schema = z.object({ email: z.string().email('Enter a valid email address') });
type FormValues = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [loading, setLoading] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', values);
      setSent(true);
      const url = res.data?.data?.devResetUrl;
      if (url) setDevResetUrl(url);
      toast.success(res.data?.message ?? 'If an account exists, a reset link was created.');
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container flex min-h-[70vh] items-center justify-center py-12">
      <Card className="w-full max-w-md border-0 shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl text-primary">Reset your password</CardTitle>
          <CardDescription>Enter your account email and we&apos;ll generate a secure reset link.</CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">If an account exists for that email, a password reset link has been created.</p>
              {devResetUrl && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm">
                  <p className="font-medium text-amber-900">Development mode reset link</p>
                  <p className="mt-1 text-amber-800">Email delivery is not configured. Use this local link:</p>
                  <Link href={devResetUrl.replace(/^.*(?=\/reset-password)/, '')} className="mt-2 block break-all font-medium text-primary underline">
                    Open reset page
                  </Link>
                </div>
              )}
              <Button asChild variant="outline" className="w-full"><Link href="/login">Back to sign in</Link></Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input id="email" type="email" placeholder="you@example.com" {...register('email')} />
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>
              <Button type="submit" className="w-full" disabled={loading}>{loading ? 'Creating reset link...' : 'Send reset link'}</Button>
              <p className="text-center text-sm"><Link href="/login" className="text-primary hover:underline">Back to sign in</Link></p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
