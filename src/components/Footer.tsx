import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-[#0d0d0d] text-white border-t border-[#222]">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-10 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div>
          <div className="font-brand text-2xl font-extrabold tracking-tight">
            JMG STORE
          </div>
          <p className="text-[10px] tracking-[0.24em] uppercase text-[#999] mt-1 mb-4">
            MEN&apos;S CLOTHING
          </p>
          <p className="text-xs text-[#a3a3a3] leading-relaxed max-w-xs">
            Contemporary men&apos;s tees, hoodies, utility cargos, denim, and outerwear crafted from heavyweight cotton and tailored fabrics.
          </p>
        </div>

        <div>
          <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase mb-4 text-white">
            SHOP COLLECTIONS
          </h3>
          <ul className="space-y-2.5 text-xs text-[#a3a3a3]">
            <li>
              <Link href="/?category=tees#catalog" className="hover:text-white">
                Heavyweight Tees
              </Link>
            </li>
            <li>
              <Link href="/?category=hoodies#catalog" className="hover:text-white">
                Hoodies &amp; Crewnecks
              </Link>
            </li>
            <li>
              <Link href="/?category=bottoms#catalog" className="hover:text-white">
                Cargos, Chinos &amp; Denim
              </Link>
            </li>
            <li>
              <Link href="/?category=outerwear#catalog" className="hover:text-white">
                Jackets &amp; Overshirts
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase mb-4 text-white">
            CUSTOMER SERVICE
          </h3>
          <ul className="space-y-2.5 text-xs text-[#a3a3a3]">
            <li>
              <Link href="/#runway" className="hover:text-white">
                Lookbook Runway
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:text-white">
                Customer Account &amp; Drop Alerts
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className="hover:text-white">
                Saved Wishlist
              </Link>
            </li>
            <li>
              <Link href="/checkout" className="hover:text-white">
                Shopping Bag &amp; Checkout
              </Link>
            </li>
            <li>
              <Link href="/#contact" className="hover:text-white">
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-[11px] font-bold tracking-[0.18em] uppercase mb-4 text-white">
            CONTACT
          </h3>
          <ul className="space-y-2.5 text-xs text-[#a3a3a3]">
            <li>
              <a
                href="mailto:anavkhera77@gmail.com"
                className="hover:text-white break-all"
              >
                anavkhera77@gmail.com
              </a>
            </li>
            <li>
              <a href="tel:+919855433760" className="hover:text-white">
                +91 9855433760
              </a>
            </li>
            <li className="text-[#888]">Mon – Sat: 10:00 AM – 8:00 PM</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#222] px-5 sm:px-10 py-5 max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#7a7a7a] gap-2">
        <p>© {new Date().getFullYear()} JMG STORE. ALL RIGHTS RESERVED.</p>
        <p>anavkhera77@gmail.com &nbsp;•&nbsp; +91 9855433760</p>
      </div>
    </footer>
  );
}
