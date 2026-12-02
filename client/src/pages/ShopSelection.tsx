import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowRight, Store } from 'lucide-react';
import logoImage from '@assets/image_1760164042662.png';
// Full-bleed showroom background with the car on the right (approved design).
import bgImage from '@assets/select-shop-bg.jpg';
import './ShopSelection.css';

interface ShopOption {
  id: string;
  name: string;
  location: string;
}

const shops: ShopOption[] = [
  {
    id: 'beed',
    name: 'Shop A',
    location: 'Beed',
  },
  {
    id: 'ahilyanagar',
    name: 'Shop B',
    location: 'Chhatrapati Sambhaji Nagar',
  },
];

const delay = (seconds: number) => ({ '--ss-delay': `${seconds}s` }) as CSSProperties;

export default function ShopSelection() {
  const [selectedShop, setSelectedShop] = useState<string>('');
  const [, setLocation] = useLocation();

  const handleContinue = () => {
    if (selectedShop) {
      localStorage.setItem('selectedShop', selectedShop);
      setLocation('/select-role');
    }
  };

  const handleCardKeyDown = (e: KeyboardEvent<HTMLDivElement>, shopId: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setSelectedShop(shopId);
    }
  };

  return (
    <div className="ss-root min-h-screen">
      {/* decorative background layers */}
      <div className="ss-bg" aria-hidden="true">
        <div className="ss-bg-inner">
          <img src={bgImage} alt="" decoding="async" />
          <span className="ss-beam ss-beam--halo" />
          <span className="ss-beam ss-beam--l" />
          <span className="ss-beam ss-beam--r" />
        </div>
      </div>
      <span className="ss-gold ss-gold--tl" aria-hidden="true" />
      <span className="ss-gold ss-gold--tl ss-gold--thin" aria-hidden="true" />
      <span className="ss-gold ss-gold--br" aria-hidden="true" />
      <span className="ss-gold ss-gold--br ss-gold--thin" aria-hidden="true" />

      <div className="ss-shell">
        <header className="ss-header">
          <div className="ss-brand">
            <img src={logoImage} alt="Mauli Car World Logo" className="ss-logo" />
            <span className="ss-sep" aria-hidden="true" />
            <h1 className="ss-title" data-testid="text-title">Mauli Car World</h1>
          </div>
          <p className="ss-tagline">Trusted Cars. Better Tomorrow.</p>
        </header>

        <div className="ss-car" aria-hidden="true">
          <div className="ss-car-inner">
            <img src={bgImage} alt="" decoding="async" />
            <span className="ss-beam ss-beam--halo" />
            <span className="ss-beam ss-beam--l" />
            <span className="ss-beam ss-beam--r" />
          </div>
        </div>

        <main className="ss-main">
          <section className="ss-panel" aria-labelledby="ss-heading">
            <h2
              id="ss-heading"
              className="ss-heading ss-reveal"
              style={delay(0.3)}
              data-testid="text-subtitle"
            >
              Select your shop location to continue
            </h2>
            <span className="ss-heading-rule ss-reveal" style={delay(0.4)} aria-hidden="true" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 mb-8">
              {shops.map((shop, index) => {
                const isSelected = selectedShop === shop.id;
                return (
                  <div key={shop.id} className="ss-reveal" style={delay(0.5 + index * 0.1)}>
                    <Card
                      className="ss-shop h-full cursor-pointer"
                      data-selected={isSelected}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedShop(shop.id)}
                      onKeyDown={(e) => handleCardKeyDown(e, shop.id)}
                      data-testid={`card-shop-${shop.id}`}
                    >
                      <CardContent className="flex items-center gap-4 p-5 sm:p-6">
                        <Store className="ss-shop-icon h-9 w-9 shrink-0" strokeWidth={1.75} />
                        <div className="flex-1 min-w-0">
                          <h3
                            className="ss-shop-name font-bold text-xl leading-tight mb-1"
                            data-testid={`text-shop-${shop.id}`}
                          >
                            {shop.name}
                          </h3>
                          <p className="ss-shop-location text-sm" data-testid={`text-location-${shop.id}`}>
                            {shop.location}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-center ss-reveal" style={delay(0.75)}>
              <Button
                onClick={handleContinue}
                disabled={!selectedShop}
                className="ss-continue"
                data-testid="button-continue"
              >
                Continue to Role Selection
                <ArrowRight className="ss-arrow h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex justify-center mt-5 ss-reveal" style={delay(0.85)}>
              <Link href="/home" className="ss-back-link" data-testid="link-back-to-website">
                ← Back to website
              </Link>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
