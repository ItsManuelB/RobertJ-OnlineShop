import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { ROUTES } from "@/constants/routes";
import { getPlatformSettings } from "@/lib/supabase/queries";

const TRUST_BADGES = ["Verified Sellers", "Buyer Protected", "Secure Payments"];

/**
 * The single site-wide footer — mounted by every route group's layout.
 * Every link here goes to a real destination. Sections that had no real
 * destination yet (Sellers/dashboard pages, Sale, legal pages) were cut
 * rather than pointed at a placeholder — see ARCHITECTURE.md Technical Debt
 * Register for what's tracked to add back once those pages exist.
 */
/**
 * Admin-editable contact details. The email link is left out until a real
 * address is saved in Admin › Settings, so nobody writes to a placeholder.
 */
async function loadSupportContact() {
  try {
    const settings = await getPlatformSettings();
    if (settings) {
      return {
        email: settings.supportEmail.endsWith(".example") ? null : settings.supportEmail,
        phone: settings.supportPhone,
        address: settings.businessAddress,
        hours: settings.businessHours,
      };
    }
  } catch {
    // fall through: the footer still shows, without contact details
  }
  return { email: null, phone: null, address: null, hours: null };
}

export async function SiteFooter() {
  const support = await loadSupportContact();
  return (
    <footer className="bg-rj-black pb-8 pt-16 text-rj-white">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="mb-10 grid grid-cols-1 gap-10 border-b border-rj-gray-800 pb-12 md:grid-cols-3">
          {/* Brand column */}
          <div>
            <div className="mb-4 flex items-baseline gap-0.5">
              <span className="font-serif text-2xl">RobertJ</span>
              <span className="ml-1.5 text-[9px] font-bold uppercase tracking-[0.22em] text-rj-red">
                Shop
              </span>
            </div>
            <p className="mb-7 max-w-xs text-[13px] leading-relaxed text-rj-gray-600">
              A centralized multi-shop clothing marketplace for modern Filipino
              shoppers. Verified sellers, quality products, one seamless
              experience.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {TRUST_BADGES.map((badge) => (
                <div
                  key={badge}
                  className="flex items-center gap-1.5 rounded-full bg-rj-gray-800 px-3 py-1.5"
                >
                  <ShieldCheck className="h-2.5 w-2.5 text-rj-green" aria-hidden="true" />
                  <span className="text-[10px] text-rj-gray-600">{badge}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Shop */}
          <nav aria-label="Shop">
            <h4 className="mb-5 text-[10px] font-bold uppercase tracking-[0.25em] text-rj-gray-600">
              Shop
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  href={`${ROUTES.products}?sort=newest`}
                  className="text-[13px] text-rj-gray-400 transition-colors hover:text-rj-white"
                >
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link
                  href={ROUTES.categories}
                  className="text-[13px] text-rj-gray-400 transition-colors hover:text-rj-white"
                >
                  All Categories
                </Link>
              </li>
              <li>
                <Link
                  href={`${ROUTES.products}?onSale=true`}
                  className="text-[13px] text-rj-gray-400 transition-colors hover:text-rj-white"
                >
                  On Sale
                </Link>
              </li>
              <li>
                <Link
                  href={ROUTES.products}
                  className="text-[13px] text-rj-gray-400 transition-colors hover:text-rj-white"
                >
                  Browse All Products
                </Link>
              </li>
            </ul>
          </nav>

          {/* Help */}
          <nav aria-label="Help">
            <h4 className="mb-5 text-[10px] font-bold uppercase tracking-[0.25em] text-rj-gray-600">
              Help
            </h4>
            <ul className="space-y-3">
              {support.email ? (
                <li>
                  <a
                    href={`mailto:${support.email}`}
                    className="text-[13px] text-rj-gray-400 transition-colors hover:text-rj-white"
                  >
                    Contact Support
                  </a>
                </li>
              ) : null}
              {support.phone ? (
                <li>
                  <a
                    href={`tel:${support.phone.replace(/[^+\d]/g, "")}`}
                    className="text-[13px] text-rj-gray-400 transition-colors hover:text-rj-white"
                  >
                    {support.phone}
                  </a>
                </li>
              ) : null}
              {support.hours ? (
                <li className="text-[13px] text-rj-gray-400">{support.hours}</li>
              ) : null}
              {support.address ? (
                <li className="text-[13px] text-rj-gray-400">{support.address}</li>
              ) : null}
              <li>
                <Link
                  href={ROUTES.orders}
                  className="text-[13px] text-rj-gray-400 transition-colors hover:text-rj-white"
                >
                  Track an Order
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        {/* Bottom bar */}
        <p className="text-center text-[11px] text-rj-gray-600 md:text-left">
          © {new Date().getFullYear()} RobertJ Shop. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
