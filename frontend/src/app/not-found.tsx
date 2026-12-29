import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="container flex flex-col items-center justify-center py-24 text-center">
      <p className="font-serif text-sm font-bold tracking-[0.25em] text-primary">SRIDI</p>
      <div className="mx-auto mt-2 h-[2px] w-10 bg-gold" />
      <h1 className="mt-8 font-serif text-4xl font-semibold text-primary sm:text-5xl">Page not found</h1>
      <p className="mt-4 max-w-md text-sm text-muted-foreground">
        The page you are looking for may have been moved, or the listing is no longer publicly available.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild><Link href="/">Back to home</Link></Button>
        <Button asChild variant="outline"><Link href="/properties">Browse properties</Link></Button>
      </div>
    </div>
  );
}
