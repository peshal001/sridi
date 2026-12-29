import Link from 'next/link';
import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';

export function SiteFooter() {
  return (
    <footer className="border-t bg-primary text-primary-foreground">
      <div className="container grid gap-10 py-14 md:grid-cols-4">
        <div>
          <div className="font-serif text-2xl font-bold tracking-[0.18em]">SRIDI</div>
          <div className="mt-1 h-[2px] w-10 bg-gold" />
          <p className="mt-4 text-sm leading-relaxed text-primary-foreground/75">
            A transparent property marketplace for Nepal. Discover houses and land directly from sellers, without unnecessary broker dependency.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-gold">Explore</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-primary-foreground/80">
            <li><Link href="/properties" className="hover:text-white">All Properties</Link></li>
            <li><Link href="/houses" className="hover:text-white">Houses for Sale</Link></li>
            <li><Link href="/lands" className="hover:text-white">Land & Plots</Link></li>
            <li><Link href="/search" className="hover:text-white">Advanced Search</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-gold">Company</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-primary-foreground/80">
            <li><Link href="/about" className="hover:text-white">About Sridi</Link></li>
            <li><Link href="/faq" className="hover:text-white">Frequently Asked Questions</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
            <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-white">Terms & Conditions</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-gold">Contact</h4>
          <ul className="mt-4 space-y-3 text-sm text-primary-foreground/80">
            <li className="flex items-center gap-2.5"><MapPin className="h-4 w-4 text-gold" /> Lalitpur, Nepal</li>
            <li className="flex items-center gap-2.5"><Phone className="h-4 w-4 text-gold" /> +977-9800000000</li>
            <li className="flex items-center gap-2.5"><Mail className="h-4 w-4 text-gold" /> info@sridi.example</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container flex flex-col gap-3 py-5 text-xs text-primary-foreground/65 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Sridi Real Estate Management System. TU BCA Academic Project — demonstration data.</p>
          <p className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-gold" /> Listing approval is not legal ownership verification.</p>
        </div>
      </div>
    </footer>
  );
}
