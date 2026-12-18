import { Mail, MapPin, Phone } from "lucide-react";

export function ContactSection() {
  return (
    <section
      id="contact"
      className="border-t border-[#e4e4e4] bg-[#fafafa] py-16 sm:py-20"
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-3">
          <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#66625c]">
            CUSTOMER SUPPORT
          </span>
          <h2 className="text-2xl sm:text-3xl font-normal tracking-[-0.02em] text-[#151413]">
            Contact JMG Store
          </h2>
          <p className="text-sm text-[#66625c] leading-relaxed max-w-md">
            Questions about sizing, orders, or availability? Reach us directly by phone or email and we will assist you promptly.
          </p>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <a
            href="mailto:anavkhera77@gmail.com"
            className="bg-white border border-[#e4e4e4] hover:border-[#151413] p-6 transition-colors flex items-start gap-4"
          >
            <div className="w-10 h-10 bg-[#f5f5f5] grid place-items-center shrink-0 text-[#151413]">
              <Mail size={18} strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                Email Us
              </div>
              <div className="text-sm font-semibold text-[#151413] mt-1 break-all">
                anavkhera77@gmail.com
              </div>
              <div className="text-xs text-[#66625c] mt-1">
                Order inquiries &amp; support
              </div>
            </div>
          </a>

          <a
            href="tel:+919855433760"
            className="bg-white border border-[#e4e4e4] hover:border-[#151413] p-6 transition-colors flex items-start gap-4"
          >
            <div className="w-10 h-10 bg-[#f5f5f5] grid place-items-center shrink-0 text-[#151413]">
              <Phone size={18} strokeWidth={1.6} />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66625c]">
                Call / WhatsApp
              </div>
              <div className="text-sm font-semibold text-[#151413] mt-1 tabular-nums">
                +91 9855433760
              </div>
              <div className="text-xs text-[#66625c] mt-1">
                Mon – Sat, 10:00 AM – 8:00 PM
              </div>
            </div>
          </a>

          <div className="sm:col-span-2 bg-white border border-[#e4e4e4] p-5 flex items-center gap-4 text-xs text-[#66625c]">
            <MapPin size={16} className="shrink-0 text-[#151413]" />
            <span>
              <strong className="text-[#151413]">JMG Store Menswear</strong> — Direct shipping across India with order confirmation sent immediately to your email.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
