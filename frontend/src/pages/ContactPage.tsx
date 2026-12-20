import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MessageCircle,
  PackageSearch,
  Phone,
  Send,
  Truck,
} from 'lucide-react';
import { toast } from '@/components/common/ToastViewport';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PAYMENT_CONFIG } from '@/config/payment';
import {
  ApiError,
  fetchLayout,
  fetchPageContent,
  safeUrl,
  submitContactMessage,
} from '@/lib/api';
import type { ContactPageContent, ContactReason } from '@/types/api';

const CONTACT_REASONS: ReadonlyArray<ContactReason> = [
  'Order Inquiry',
  'Bulk / Gift Order',
  'Fragrance Recommendation',
  'Return / Exchange',
  'Other',
];

const DEFAULT_CONTACT_DATA: ContactPageContent = {
  phone: PAYMENT_CONFIG.supportPhone,
  whatsapp: PAYMENT_CONFIG.supportWhatsapp,
  instagram: 'scentice.shop',
  email: 'support@scentice.pk',
  address: 'Latifabad, Hyderabad, Pakistan',
  timings: 'Mon – Sat, 11:00 AM – 09:00 PM',
};

function readContactString(
  source: Record<string, unknown>,
  key: keyof ContactPageContent,
  fallback: string
): string {
  const val = source[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

function mergeContactRecord(
  source: Record<string, unknown>,
  base: ContactPageContent
): ContactPageContent {
  return {
    phone: readContactString(source, 'phone', base.phone),
    whatsapp: readContactString(source, 'whatsapp', base.whatsapp),
    instagram: readContactString(source, 'instagram', base.instagram),
    email: readContactString(source, 'email', base.email),
    address: readContactString(source, 'address', base.address),
    timings: readContactString(source, 'timings', base.timings),
  };
}

export function ContactPage() {
  const [contact, setContact] = useState<ContactPageContent>(DEFAULT_CONTACT_DATA);

  // Customer Message Form state
  const [name, setName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [reason, setReason] = useState<ContactReason>('Order Inquiry');
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    document.title = 'Contact Us | SCENTICE';
    let active = true;

    async function hydrateContact() {
      try {
        const page = await fetchPageContent('contact');
        if (!active || !page?.content_json) return;

        const parsed: unknown = JSON.parse(page.content_json);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          setContact(
            mergeContactRecord(parsed as Record<string, unknown>, DEFAULT_CONTACT_DATA)
          );
          return;
        }
      } catch {
        // Fallback to /api/layout?route=/contact
      }

      try {
        const layout = await fetchLayout('/contact');
        if (!active) return;

        const contactComp = layout.components?.find(
          (comp) => comp.name.toUpperCase() === 'CONTACT'
        );
        if (contactComp?.content) {
          setContact(mergeContactRecord(contactComp.content, DEFAULT_CONTACT_DATA));
        }
      } catch {
        // Retain config-backed Scentice defaults
      }
    }

    void hydrateContact();
    return () => {
      active = false;
    };
  }, []);

  const telHref =
    safeUrl(`tel:${contact.phone.replace(/\s+/g, '')}`, {
      allowTel: true,
      fallback: '#',
    }) || '#';

  const whatsappDigits = contact.whatsapp.replace(/[^0-9]/g, '') || '923161744253';
  const whatsappHref =
    safeUrl(`https://wa.me/${whatsappDigits}`, { fallback: '#' }) || '#';

  const mailHref =
    safeUrl(`mailto:${contact.email.trim()}`, {
      allowMailto: true,
      fallback: '#',
    }) || '#';

  const cleanInstagramHandle = contact.instagram.replace(/^@+/, '').trim();
  const instagramHref =
    safeUrl(`https://instagram.com/${cleanInstagramHandle}`, { fallback: '#' }) ||
    '#';

  const dispatchLabel = /nationwide/i.test(contact.address)
    ? contact.address
    : `${contact.address} • Nationwide Delivery`;

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = name.trim();
    const trimmedContact = contactInfo.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      errors.name = 'Please enter your full name (2–100 characters).';
    }
    if (trimmedContact.length < 5 || trimmedContact.length > 150) {
      errors.contact_info = 'Please provide a valid phone number or email address.';
    }
    if (trimmedMessage.length < 10 || trimmedMessage.length > 1000) {
      errors.message = 'Your message must be between 10 and 1000 characters.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setSubmitError(null);
    if (!validateForm()) {
      toast.error('Please review the highlighted fields before sending.');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitContactMessage({
        name: name.trim(),
        contact_info: contactInfo.trim(),
        reason,
        message: message.trim(),
      });
      setSubmittedSuccess(true);
      setName('');
      setContactInfo('');
      setReason('Order Inquiry');
      setMessage('');
      setFieldErrors({});
      toast.success('Message received! Our concierge will respond shortly.');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to send your message right now. Please try WhatsApp instead.';
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="surface-ivory min-h-[75vh] bg-ivory-bg text-ivory-ink">
      <div className="mx-auto max-w-container px-5 pb-14 pt-20 md:px-8 lg:px-20 lg:pb-20 lg:pt-28">
        {/* Header */}
        <div className="max-w-2xl scroll-mt-24">
          <p className="eyebrow-label text-gold-ink">Client Concierge</p>
          <h1 className="section-heading mt-3 text-ivory-ink">
            Reach Scentice
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ivory-muted sm:text-base">
            Speak directly with our fragrance advisors for personalized scent
            recommendations, bulk or gift orders, or nationwide dispatch updates
            across Pakistan.
          </p>
        </div>

        {/* 4 Direct Concierge Cards */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <a
            href={telHref}
            className="group flex flex-col justify-between rounded-2xl border border-ivory-border bg-ivory-elevated p-6 transition-colors hover:border-gold-accent"
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow-label text-gold-ink">Telephone</span>
              <Phone
                className="h-4 w-4 text-ivory-muted transition-colors group-hover:text-gold-ink"
                aria-hidden="true"
              />
            </div>
            <div className="mt-6">
              <p className="font-mono text-base font-semibold text-ivory-ink">
                {contact.phone}
              </p>
              <p className="mt-1 text-xs text-ivory-muted">
                Direct concierge &amp; order desk
              </p>
            </div>
          </a>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between rounded-2xl border border-ivory-border bg-ivory-elevated p-6 transition-colors hover:border-gold-accent"
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow-label text-gold-ink">WhatsApp</span>
              <MessageCircle
                className="h-4 w-4 text-ivory-muted transition-colors group-hover:text-gold-ink"
                aria-hidden="true"
              />
            </div>
            <div className="mt-6">
              <p className="font-serif text-xl font-medium text-ivory-ink">
                Instant Chat
              </p>
              <p className="mt-1 text-xs text-ivory-muted">
                Scent consultation &amp; tracking help
              </p>
            </div>
          </a>

          <a
            href={mailHref}
            className="group flex flex-col justify-between rounded-2xl border border-ivory-border bg-ivory-elevated p-6 transition-colors hover:border-gold-accent"
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow-label text-gold-ink">Email</span>
              <Mail
                className="h-4 w-4 text-ivory-muted transition-colors group-hover:text-gold-ink"
                aria-hidden="true"
              />
            </div>
            <div className="mt-6">
              <p className="truncate text-sm font-semibold text-ivory-ink">
                {contact.email}
              </p>
              <p className="mt-1 text-xs text-ivory-muted">
                Client care &amp; private events
              </p>
            </div>
          </a>

          <a
            href={instagramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between rounded-2xl border border-ivory-border bg-ivory-elevated p-6 transition-colors hover:border-gold-accent"
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow-label text-gold-ink">Instagram</span>
              <ArrowUpRight
                className="h-4 w-4 text-ivory-muted transition-colors group-hover:text-gold-ink"
                aria-hidden="true"
              />
            </div>
            <div className="mt-6">
              <p className="font-mono text-sm font-semibold text-ivory-ink">
                @{cleanInstagramHandle}
              </p>
              <p className="mt-1 text-xs text-ivory-muted">
                Releases &amp; atelier dispatches
              </p>
            </div>
          </a>
        </div>

        {/* Two-Column Luxury Layout: Message Form (Ivory) + Direct Concierge (Obsidian) */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left Column: Send Us a Message */}
          <div className="rounded-2xl border border-ivory-border bg-ivory-elevated p-6 sm:p-8 lg:col-span-7">
            <div className="border-b border-ivory-border pb-4">
              <p className="eyebrow-label text-gold-ink">Atelier Correspondence</p>
              <h2 className="mt-1.5 font-serif text-2xl font-normal text-ivory-ink sm:text-3xl">
                Send Us a Message
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ivory-muted">
                Leave your inquiry below and a Scentice advisor will get back to
                you via phone, WhatsApp, or email.
              </p>
            </div>

            {submittedSuccess ? (
              <div
                role="status"
                className="mt-6 rounded-xl border border-emerald-700/30 bg-emerald-50/70 p-6 text-center sm:p-8"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-700/25 bg-white">
                  <CheckCircle2
                    className="h-6 w-6 text-emerald-700"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-4 font-serif text-2xl text-ivory-ink">
                  Message Received
                </h3>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-ivory-muted">
                  Thank you for writing to Scentice. Our concierge team reviews
                  inquiries during operating hours ({contact.timings}) and will
                  reach out promptly.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedSuccess(false)}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl border border-ivory-ink bg-ivory-ink px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-bg transition-colors hover:bg-gold-ink hover:border-gold-ink"
                >
                  <span>Send Another Message</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
                {submitError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-red-700/35 bg-red-50 p-3.5 text-xs text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-form-name"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                    >
                      Full Name <span className="text-red-700">*</span>
                    </label>
                    <Input
                      id="contact-form-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      autoComplete="name"
                      placeholder="Your full name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (fieldErrors.name) {
                          setFieldErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.name;
                            return copy;
                          });
                        }
                      }}
                      className="border-ivory-border bg-ivory-bg text-ivory-ink placeholder:text-ivory-muted/70"
                    />
                    {fieldErrors.name ? (
                      <p className="mt-1.5 text-xs text-red-700">{fieldErrors.name}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-form-info"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                    >
                      Phone or Email <span className="text-red-700">*</span>
                    </label>
                    <Input
                      id="contact-form-info"
                      type="text"
                      required
                      minLength={5}
                      maxLength={150}
                      placeholder="03XX-XXXXXXX or email"
                      value={contactInfo}
                      onChange={(e) => {
                        setContactInfo(e.target.value);
                        if (fieldErrors.contact_info) {
                          setFieldErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.contact_info;
                            return copy;
                          });
                        }
                      }}
                      className="border-ivory-border bg-ivory-bg text-ivory-ink placeholder:text-ivory-muted/70"
                    />
                    {fieldErrors.contact_info ? (
                      <p className="mt-1.5 text-xs text-red-700">
                        {fieldErrors.contact_info}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-form-reason"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                  >
                    Reason for Contact
                  </label>
                  <Select
                    value={reason}
                    onValueChange={(val) => setReason(val as ContactReason)}
                  >
                    <SelectTrigger
                      id="contact-form-reason"
                      className="border-ivory-border bg-ivory-bg text-ivory-ink"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                      {CONTACT_REASONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="contact-form-message"
                      className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
                    >
                      Your Message <span className="text-red-700">*</span>
                    </label>
                    <span className="font-mono text-[10px] tabular-nums text-ivory-muted">
                      {message.trim().length}/1000
                    </span>
                  </div>
                  <textarea
                    id="contact-form-message"
                    required
                    minLength={10}
                    maxLength={1000}
                    rows={5}
                    placeholder="Tell us about your order, gift inquiry, or the scent profile you are looking for..."
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (fieldErrors.message) {
                        setFieldErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.message;
                          return copy;
                        });
                      }
                    }}
                    className="flex w-full rounded-lg border border-ivory-border bg-ivory-bg px-3.5 py-2.5 text-sm text-ivory-ink placeholder:text-ivory-muted/70 focus:border-gold-ink focus:outline-none focus:ring-1 focus:ring-gold-ink"
                  />
                  {fieldErrors.message ? (
                    <p className="mt-1.5 text-xs text-red-700">{fieldErrors.message}</p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-ivory-ink px-6 text-xs font-semibold uppercase tracking-[0.2em] text-ivory-bg transition-colors hover:bg-gold-ink disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Sending Message...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Send Message</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Right Column: Direct Concierge (Obsidian Editorial Contrast) */}
          <aside className="surface-obsidian flex flex-col justify-between rounded-2xl border border-gold-primary/30 bg-obsidian-surface p-6 text-obsidian-text sm:p-8 lg:col-span-5">
            <div className="space-y-6">
              <div>
                <p className="eyebrow-label text-gold-primary">Direct Concierge</p>
                <h2 className="mt-2 font-serif text-2xl font-normal text-obsidian-text sm:text-3xl">
                  Speak With Our Advisors
                </h2>
                <p className="mt-2.5 text-xs leading-relaxed text-obsidian-muted sm:text-sm">
                  For immediate order confirmation, online payment details, or
                  one-on-one fragrance pairing recommendations, reach us directly
                  on WhatsApp.
                </p>
              </div>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-xl bg-gold-primary px-6 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-bg transition-colors hover:bg-gold-hover"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>

              <div className="space-y-5 border-t border-white/10 pt-6">
                <div className="flex items-start gap-3">
                  <Clock
                    className="mt-0.5 h-4 w-4 shrink-0 text-gold-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-primary">
                      Support Hours
                    </p>
                    <p className="mt-1 text-sm text-obsidian-text">
                      {contact.timings}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Truck
                    className="mt-0.5 h-4 w-4 shrink-0 text-gold-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-primary">
                      Dispatch
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-obsidian-text">
                      {dispatchLabel}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 space-y-3 border-t border-white/10 pt-6">
              <Link
                to="/track-order"
                className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-obsidian-card px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
              >
                <span className="flex items-center gap-2">
                  <PackageSearch
                    className="h-4 w-4 text-gold-primary"
                    aria-hidden="true"
                  />
                  <span>Verify Order Status</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>

              <Link
                to="/policies"
                className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-obsidian-bg px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
              >
                <span>Shipping &amp; Exchange Policies</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default ContactPage;
