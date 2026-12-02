import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  Car,
  Clock,
  Facebook,
  Gauge,
  Instagram,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  MessagesSquare,
  Package,
  Phone,
  Search,
  ShieldCheck,
  Smile,
  Sparkles,
  Wrench,
  X,
  Youtube,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { business, formatPhone } from '@/config/business';
import logoImage from '@assets/image_1760164042662.png';
import heroImage from '@assets/select-shop-bg.jpg';
import workshopImage from '@assets/bg_1761112040031.jpg';
import showroomImage from '@assets/auth-bg.jpg';
import './Landing.css';

/* ------------------------------------------------------------------ */
/* Types & data                                                         */
/* ------------------------------------------------------------------ */

/** Shape returned by the existing public feed: GET /api/public/website/products */
interface PublicProduct {
  id: string;
  name: string;
  description: string | null;
  brand?: string;
  model?: string;
  category?: string;
  mrp?: number;
  price?: number;
  images: string[];
  warranty: string | null;
  inStock: boolean;
  fitsModels: string[];
  /** Local-only flag for placeholder products (never sent to / stored on the server). */
  sample?: boolean;
}

interface ProductsResponse {
  items: PublicProduct[];
  pagination: { total: number };
}

/**
 * Shown ONLY when the CRM has not published any products yet. They live in the
 * browser, are clearly labelled "Sample", and carry no prices, so nothing
 * misleading is shown and no real inventory data is touched.
 */
const SAMPLE_PRODUCTS: PublicProduct[] = [
  { id: 's1', name: 'Premium Car Shampoo', category: 'Car Care', description: 'pH-balanced foam wash that lifts dirt without stripping wax.', images: [], warranty: null, inStock: true, fitsModels: [], sample: true },
  { id: 's2', name: 'Microfiber Detailing Kit', category: 'Car Care', description: 'Lint-free cloths for paint, glass and interiors.', images: [], warranty: null, inStock: true, fitsModels: [], sample: true },
  { id: 's3', name: 'LED Headlight Bulbs', category: 'Lighting', description: 'Bright, efficient upgrade for clearer night driving.', images: [], warranty: null, inStock: true, fitsModels: [], sample: true },
  { id: 's4', name: 'Custom-Fit Seat Covers', category: 'Interior', description: 'Durable covers tailored to your car model.', images: [], warranty: null, inStock: true, fitsModels: [], sample: true },
  { id: 's5', name: 'Full HD Dash Camera', category: 'Electronics', description: 'Records every drive with night vision and loop recording.', images: [], warranty: null, inStock: true, fitsModels: [], sample: true },
  { id: 's6', name: '3D Floor Mats', category: 'Interior', description: 'Raised-edge mats that trap water, mud and dust.', images: [], warranty: null, inStock: true, fitsModels: [], sample: true },
];

const SERVICES = [
  { icon: Wrench, title: 'Repairs', text: 'Diagnosis and repair of mechanical, electrical and body issues by experienced technicians.' },
  { icon: Gauge, title: 'Maintenance', text: 'Scheduled maintenance that keeps your car reliable and helps prevent costly breakdowns.' },
  { icon: Car, title: 'Car Servicing', text: 'Complete servicing — oil, filters, brakes, fluids and inspection — done right the first time.' },
  { icon: Sparkles, title: 'Accessories & Fitment', text: 'Quality automobile accessories, with professional installation at our workshop.' },
];

const REASONS = [
  { icon: ShieldCheck, title: 'Quality', text: 'Careful workmanship and quality parts on every job, big or small.' },
  { icon: BadgeCheck, title: 'Reliability', text: 'Work explained up front and delivered as promised.' },
  { icon: Smile, title: 'Customer Satisfaction', text: 'We listen, keep you informed, and stand behind our service.' },
  { icon: MessagesSquare, title: 'Clear Communication', text: 'Straight answers about what your car needs — and what it doesn’t.' },
];

const NAV = [
  { href: '#home', label: 'Home' },
  { href: '#about', label: 'About' },
  { href: '#services', label: 'Services' },
  { href: '#products', label: 'Products' },
  { href: '#contact', label: 'Contact' },
];

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/* ------------------------------------------------------------------ */
/* Hooks                                                                */
/* ------------------------------------------------------------------ */

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Adds `.is-visible` to `.lp-reveal` elements as they scroll into view. */
function useScrollReveal(deps: unknown[]) {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.lp-root .lp-reveal:not(.is-visible)'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'omit' });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export default function Landing() {
  const { toast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // product catalogue state
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const debouncedSearch = useDebounced(search.trim(), 300);
  const [activeProduct, setActiveProduct] = useState<PublicProduct | null>(null);

  // enquiry form state
  const [form, setForm] = useState({ name: '', phone: '', vehicle: '', interest: '', message: '' });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    document.title = `${business.name} — Car Service, Repairs & Accessories`;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* ---- Existing public product APIs (read-only) ---- */
  const categoriesQuery = useQuery({
    queryKey: ['public-website-categories'],
    queryFn: () => fetchJson<{ categories: string[] }>('/api/public/website/categories'),
    staleTime: 5 * 60_000,
  });

  const productsQuery = useQuery({
    queryKey: ['public-website-products', debouncedSearch, category],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '24' });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (category) params.set('category', category);
      return fetchJson<ProductsResponse>(`/api/public/website/products?${params}`);
    },
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const liveCategories = categoriesQuery.data?.categories ?? [];
  // Sample mode: the CRM has no published products at all (no categories exist).
  const sampleMode = categoriesQuery.isSuccess && liveCategories.length === 0;

  const categories = useMemo(
    () => (sampleMode ? Array.from(new Set(SAMPLE_PRODUCTS.map((p) => p.category!))) : liveCategories),
    [sampleMode, liveCategories],
  );

  const products: PublicProduct[] = useMemo(() => {
    if (!sampleMode) return productsQuery.data?.items ?? [];
    const q = debouncedSearch.toLowerCase();
    return SAMPLE_PRODUCTS.filter(
      (p) => (!category || p.category === category) && (!q || p.name.toLowerCase().includes(q)),
    );
  }, [sampleMode, productsQuery.data, debouncedSearch, category]);

  const loadingProducts = !sampleMode && (categoriesQuery.isLoading || productsQuery.isLoading);
  const productsError = !sampleMode && (productsQuery.isError || categoriesQuery.isError);

  useScrollReveal([products.length, sampleMode]);

  /* ---- Enquiry ---- */
  const enquiryChannel = business.whatsapp ? 'whatsapp' : business.email ? 'email' : null;

  const enquireAbout = (product: PublicProduct) => {
    setActiveProduct(null);
    setForm((f) => ({ ...f, interest: 'Product enquiry', message: `I'd like to know more about: ${product.name}` }));
    requestAnimationFrame(() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }));
  };

  const submitEnquiry = (e: FormEvent) => {
    e.preventDefault();
    const phoneDigits = form.phone.replace(/\D/g, '');
    if (!form.name.trim() || phoneDigits.length < 10 || !form.message.trim()) {
      toast({ title: 'Please complete the form', description: 'Name, a valid phone number and your message are required.', variant: 'destructive' });
      return;
    }
    const lines = [
      `New enquiry via ${business.name} website`,
      `Name: ${form.name.trim()}`,
      `Phone: ${form.phone.trim()}`,
      form.vehicle.trim() && `Vehicle: ${form.vehicle.trim()}`,
      form.interest && `Interested in: ${form.interest}`,
      '',
      form.message.trim(),
    ].filter((l): l is string => typeof l === 'string');
    const text = lines.join('\n');

    if (enquiryChannel === 'whatsapp') {
      window.open(`https://wa.me/${business.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    } else if (enquiryChannel === 'email') {
      window.location.href = `mailto:${business.email}?subject=${encodeURIComponent(`Website enquiry — ${form.name.trim()}`)}&body=${encodeURIComponent(text)}`;
    } else {
      toast({ title: 'Online enquiries are not available yet', description: 'Please visit one of our shops — we’d be glad to help.' });
      return;
    }
    toast({ title: 'Almost done', description: enquiryChannel === 'whatsapp' ? 'Send the prepared message in WhatsApp to reach us.' : 'Send the prepared email to reach us.' });
    setForm({ name: '', phone: '', vehicle: '', interest: '', message: '' });
  };

  const closeMenu = () => setMenuOpen(false);
  const hasContact = business.phone || business.whatsapp || business.email || business.hours;
  const socials = [
    { key: 'facebook', url: business.social.facebook, Icon: Facebook, label: 'Facebook' },
    { key: 'instagram', url: business.social.instagram, Icon: Instagram, label: 'Instagram' },
    { key: 'youtube', url: business.social.youtube, Icon: Youtube, label: 'YouTube' },
    { key: 'x', url: business.social.x, Icon: X, label: 'X' },
  ].filter((s) => !!s.url);

  return (
    <div className="lp-root">
      {/* ============================ NAVBAR ============================ */}
      <header className={`lp-nav ${scrolled || menuOpen ? 'is-solid' : ''}`}>
        <div className="lp-container lp-nav-inner">
          <a href="#home" className="lp-brand" onClick={closeMenu}>
            <img src={logoImage} alt={`${business.name} logo`} className="lp-brand-logo" />
            <span className="lp-brand-name">{business.name}</span>
          </a>

          <nav className="lp-nav-links" aria-label="Main">
            {NAV.map((n) => (
              <a key={n.href} href={n.href}>{n.label}</a>
            ))}
          </nav>

          <div className="lp-nav-actions">
            <Link href="/select-shop" className="lp-btn lp-btn-primary lp-btn-sm" data-testid="link-crm-login">
              Login
            </Link>
            <button
              type="button"
              className="lp-menu-toggle"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        <nav className={`lp-mobile-menu ${menuOpen ? 'is-open' : ''}`} aria-label="Mobile">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={closeMenu}>{n.label}</a>
          ))}
        </nav>
      </header>

      <main>
        {/* ============================ HERO ============================ */}
        <section id="home" className="lp-hero">
          <img src={heroImage} alt="" className="lp-hero-img" aria-hidden="true" />
          <div className="lp-hero-shade" aria-hidden="true" />
          <div className="lp-container lp-hero-content">
            <p className="lp-eyebrow lp-anim" style={{ animationDelay: '0.1s' }}>{business.tagline}</p>
            <h1 className="lp-hero-title lp-anim" style={{ animationDelay: '0.2s' }}>
              Expert car care &amp; <span className="lp-gold">genuine accessories</span>
            </h1>
            <p className="lp-hero-text lp-anim" style={{ animationDelay: '0.3s' }}>{business.intro}</p>
            <div className="lp-hero-ctas lp-anim" style={{ animationDelay: '0.4s' }}>
              <a href="#contact" className="lp-btn lp-btn-primary">
                Book a Service <ArrowRight className="h-4 w-4" />
              </a>
              <a href="#products" className="lp-btn lp-btn-ghost">Browse Products</a>
            </div>
            <ul className="lp-hero-locations lp-anim" style={{ animationDelay: '0.5s' }}>
              {business.locations.map((l) => (
                <li key={l.city}><MapPin className="h-4 w-4" /> {l.city}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* ============================ ABOUT ============================ */}
        <section id="about" className="lp-section">
          <div className="lp-container lp-about">
            <div className="lp-about-media lp-reveal">
              <img src={workshopImage} alt={`Car on a service lift at the ${business.name} workshop`} loading="lazy" />
            </div>
            <div className="lp-about-copy lp-reveal">
              <p className="lp-eyebrow">About us</p>
              <h2 className="lp-h2">Your neighbourhood garage &amp; accessories store</h2>
              {business.about.map((p, i) => (
                <p key={i} className="lp-muted">{p}</p>
              ))}
              <div className="lp-locations">
                {business.locations.map((l) => (
                  <div key={l.city} className="lp-location-card">
                    <MapPin className="h-5 w-5 lp-gold" />
                    <div>
                      <p className="lp-location-name">{l.name} — {l.city}</p>
                      {l.address && <p className="lp-muted lp-small">{l.address}</p>}
                      {l.mapUrl && (
                        <a href={l.mapUrl} target="_blank" rel="noopener noreferrer" className="lp-link lp-small">Get directions</a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ============================ SERVICES ============================ */}
        <section id="services" className="lp-section lp-section-alt">
          <div className="lp-container">
            <div className="lp-section-head lp-reveal">
              <p className="lp-eyebrow">What we do</p>
              <h2 className="lp-h2">Services</h2>
              <p className="lp-muted">Everything your car needs, under one roof.</p>
            </div>
            <div className="lp-grid lp-grid-4">
              {SERVICES.map(({ icon: Icon, title, text }, i) => (
                <article key={title} className="lp-card lp-service lp-reveal" style={{ transitionDelay: `${i * 80}ms` }}>
                  <span className="lp-icon-badge"><Icon className="h-6 w-6" /></span>
                  <h3 className="lp-h3">{title}</h3>
                  <p className="lp-muted">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ============================ PRODUCTS ============================ */}
        <section id="products" className="lp-section">
          <div className="lp-container">
            <div className="lp-section-head lp-reveal">
              <p className="lp-eyebrow">Shop accessories</p>
              <h2 className="lp-h2">Products</h2>
              <p className="lp-muted">Browse our range of automobile accessories and car-care products.</p>
            </div>

            <div className="lp-catalog-tools lp-reveal">
              <label className="lp-search">
                <Search className="h-4 w-4" aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Search products or brands…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search products"
                  data-testid="input-product-search"
                />
              </label>
              <div className="lp-chips" role="group" aria-label="Filter by category">
                <button type="button" className={`lp-chip ${!category ? 'is-active' : ''}`} onClick={() => setCategory('')}>
                  All
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`lp-chip ${category === c ? 'is-active' : ''}`}
                    onClick={() => setCategory(c === category ? '' : c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {sampleMode && (
              <p className="lp-sample-note" data-testid="text-sample-note">
                <Package className="h-4 w-4" /> Our online catalogue is coming soon — these are sample items. Visit or contact us for current stock and prices.
              </p>
            )}

            {productsError ? (
              <div className="lp-empty">We couldn’t load products right now. Please try again shortly.</div>
            ) : loadingProducts ? (
              <div className="lp-grid lp-grid-products">
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="lp-card lp-product lp-skeleton" />)}
              </div>
            ) : products.length === 0 ? (
              <div className="lp-empty">No products match your search.</div>
            ) : (
              <div className="lp-grid lp-grid-products" data-testid="grid-products">
                {products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="lp-card lp-product lp-reveal"
                    onClick={() => setActiveProduct(p)}
                    data-testid={`card-product-${p.id}`}
                  >
                    <div className="lp-product-media">
                      {p.images[0] ? (
                        <img src={p.images[0]} alt={p.name} loading="lazy" />
                      ) : (
                        <Package className="lp-product-placeholder" aria-hidden="true" />
                      )}
                      {p.sample && <span className="lp-tag">Sample</span>}
                      {!p.sample && !p.inStock && <span className="lp-tag lp-tag-muted">Out of stock</span>}
                    </div>
                    <div className="lp-product-body">
                      {p.category && <p className="lp-product-cat">{p.category}</p>}
                      <h3 className="lp-product-name">{p.name}</h3>
                      {p.description && <p className="lp-muted lp-small lp-clamp">{p.description}</p>}
                      <div className="lp-product-foot">
                        <ProductPrice product={p} />
                        <span className="lp-link lp-small">Details <ArrowRight className="h-3.5 w-3.5" /></span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ============================ WHY US ============================ */}
        <section className="lp-section lp-why" style={{ backgroundImage: `url("${showroomImage}")` }}>
          <div className="lp-container">
            <div className="lp-section-head lp-reveal">
              <p className="lp-eyebrow">Why choose us</p>
              <h2 className="lp-h2">Care you can count on</h2>
            </div>
            <div className="lp-grid lp-grid-4">
              {REASONS.map(({ icon: Icon, title, text }, i) => (
                <article key={title} className="lp-card lp-glass lp-reveal" style={{ transitionDelay: `${i * 80}ms` }}>
                  <span className="lp-icon-badge"><Icon className="h-6 w-6" /></span>
                  <h3 className="lp-h3">{title}</h3>
                  <p className="lp-muted">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ============================ CONTACT ============================ */}
        <section id="contact" className="lp-section">
          <div className="lp-container lp-contact">
            <div className="lp-contact-info lp-reveal">
              <p className="lp-eyebrow">Get in touch</p>
              <h2 className="lp-h2">Contact us</h2>
              <p className="lp-muted">Book a service, ask about a product, or get an estimate.</p>

              <ul className="lp-contact-list">
                {business.phone && (
                  <li>
                    <Phone className="h-5 w-5 lp-gold" />
                    <a href={`tel:+${business.phone.replace(/\D/g, '')}`}>{formatPhone(business.phone)}</a>
                  </li>
                )}
                {business.whatsapp && (
                  <li>
                    <MessageCircle className="h-5 w-5 lp-gold" />
                    <a href={`https://wa.me/${business.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">
                      WhatsApp {formatPhone(business.whatsapp)}
                    </a>
                  </li>
                )}
                {business.email && (
                  <li>
                    <Mail className="h-5 w-5 lp-gold" />
                    <a href={`mailto:${business.email}`}>{business.email}</a>
                  </li>
                )}
                {business.hours && (
                  <li><Clock className="h-5 w-5 lp-gold" /> <span>{business.hours}</span></li>
                )}
                {business.locations.map((l) => (
                  <li key={l.city}>
                    <MapPin className="h-5 w-5 lp-gold" />
                    <span>
                      {l.name} — {l.address ? `${l.address}` : l.city}
                      {l.phone && <> · <a href={`tel:+${l.phone.replace(/\D/g, '')}`}>{formatPhone(l.phone)}</a></>}
                    </span>
                  </li>
                ))}
              </ul>
              {!hasContact && (
                <p className="lp-muted lp-small">Visit either of our shops and our team will be happy to help.</p>
              )}
            </div>

            <form ref={formRef} className="lp-card lp-glass lp-form lp-reveal" onSubmit={submitEnquiry} noValidate data-testid="form-enquiry">
              <h3 className="lp-h3">Send an enquiry</h3>
              <div className="lp-form-row">
                <div className="lp-field">
                  <Label htmlFor="enq-name">Name *</Label>
                  <Input id="enq-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" required />
                </div>
                <div className="lp-field">
                  <Label htmlFor="enq-phone">Phone *</Label>
                  <Input id="enq-phone" type="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" required />
                </div>
              </div>
              <div className="lp-form-row">
                <div className="lp-field">
                  <Label htmlFor="enq-vehicle">Vehicle (optional)</Label>
                  <Input id="enq-vehicle" placeholder="e.g. Maruti Swift 2019" value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })} />
                </div>
                <div className="lp-field">
                  <Label htmlFor="enq-interest">Interested in</Label>
                  <select
                    id="enq-interest"
                    className="lp-select"
                    value={form.interest}
                    onChange={(e) => setForm({ ...form, interest: e.target.value })}
                  >
                    <option value="">Select…</option>
                    {SERVICES.map((s) => <option key={s.title} value={s.title}>{s.title}</option>)}
                    <option value="Product enquiry">Product enquiry</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div className="lp-field">
                <Label htmlFor="enq-message">Message *</Label>
                <Textarea id="enq-message" rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
              </div>
              <button type="submit" className="lp-btn lp-btn-primary lp-btn-block" data-testid="button-send-enquiry">
                {enquiryChannel === 'email' ? <Mail className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
                {enquiryChannel === 'email' ? 'Send via Email' : 'Send via WhatsApp'}
              </button>
              <p className="lp-muted lp-small lp-center">We only use your details to respond to this enquiry.</p>
            </form>
          </div>
        </section>
      </main>

      {/* ============================ FOOTER ============================ */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-grid">
          <div>
            <div className="lp-brand">
              <img src={logoImage} alt="" className="lp-brand-logo" />
              <span className="lp-brand-name">{business.name}</span>
            </div>
            <p className="lp-muted lp-small lp-footer-tag">{business.tagline}</p>
            {socials.length > 0 && (
              <div className="lp-socials">
                {socials.map(({ key, url, Icon, label }) => (
                  <a key={key} href={url} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon className="h-5 w-5" /></a>
                ))}
              </div>
            )}
          </div>
          <div>
            <p className="lp-footer-title">Quick links</p>
            <ul className="lp-footer-links">
              {NAV.map((n) => <li key={n.href}><a href={n.href}>{n.label}</a></li>)}
            </ul>
          </div>
          <div>
            <p className="lp-footer-title">Our shops</p>
            <ul className="lp-footer-links">
              {business.locations.map((l) => <li key={l.city}>{l.name} — {l.city}</li>)}
            </ul>
          </div>
          <div>
            <p className="lp-footer-title">Contact</p>
            <ul className="lp-footer-links">
              {business.phone && <li><a href={`tel:+${business.phone.replace(/\D/g, '')}`}>{formatPhone(business.phone)}</a></li>}
              {business.email && <li><a href={`mailto:${business.email}`}>{business.email}</a></li>}
              {business.hours && <li>{business.hours}</li>}
              <li><a href="#contact">Send an enquiry</a></li>
              <li><Link href="/select-shop">Staff login</Link></li>
            </ul>
          </div>
        </div>
        <div className="lp-container lp-footer-bottom">
          © {new Date().getFullYear()} {business.name}. All rights reserved.
        </div>
      </footer>

      {/* ============================ PRODUCT DETAILS ============================ */}
      <Dialog open={!!activeProduct} onOpenChange={(o) => !o && setActiveProduct(null)}>
        <DialogContent className="lp-dialog max-w-2xl border-white/15 bg-[#0b1630] text-white">
          {activeProduct && (
            <>
              <DialogHeader>
                <DialogTitle className="text-white text-xl">{activeProduct.name}</DialogTitle>
                <DialogDescription className="text-white/60">
                  {[activeProduct.brand, activeProduct.model, activeProduct.category].filter(Boolean).join(' · ') || 'Automobile accessory'}
                </DialogDescription>
              </DialogHeader>
              <div className="lp-dialog-body">
                <div className="lp-dialog-media">
                  {activeProduct.images[0] ? (
                    <img src={activeProduct.images[0]} alt={activeProduct.name} />
                  ) : (
                    <Package className="lp-product-placeholder" aria-hidden="true" />
                  )}
                </div>
                <div className="lp-dialog-info">
                  <ProductPrice product={activeProduct} large />
                  {activeProduct.description && <p className="lp-muted">{activeProduct.description}</p>}
                  <dl className="lp-specs">
                    {!activeProduct.sample && (
                      <><dt>Availability</dt><dd>{activeProduct.inStock ? 'In stock' : 'Out of stock'}</dd></>
                    )}
                    {activeProduct.warranty && <><dt>Warranty</dt><dd>{activeProduct.warranty}</dd></>}
                    {activeProduct.fitsModels.length > 0 && (
                      <><dt>Fits</dt><dd>{activeProduct.fitsModels.join(', ')}</dd></>
                    )}
                  </dl>
                  {activeProduct.sample && <p className="lp-muted lp-small">Sample item — ask us about availability and pricing.</p>}
                  <button type="button" className="lp-btn lp-btn-primary" onClick={() => enquireAbout(activeProduct)}>
                    Enquire about this product <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProductPrice({ product, large }: { product: PublicProduct; large?: boolean }) {
  if (product.sample || product.price == null) {
    return <span className={`lp-price ${large ? 'lp-price-lg' : ''}`}>Price on request</span>;
  }
  const showMrp = product.mrp != null && product.mrp > product.price;
  return (
    <span className={`lp-price ${large ? 'lp-price-lg' : ''}`}>
      {inr.format(product.price)}
      {showMrp && <s className="lp-mrp">{inr.format(product.mrp!)}</s>}
    </span>
  );
}
