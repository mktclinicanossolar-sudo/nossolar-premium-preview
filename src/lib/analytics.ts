type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

// Public IDs verified against the existing clinic website and Ads conversation.
export const ADS_ID = "AW-18412323017";
export const WHATSAPP_CONVERSION = "AW-18412323017/-11YCPHb9_kcEMmB18tE";

// Commercial contact numbers. Recruitment uses another number and must not
// generate a sales lead.
const LEAD_WHATSAPP = "/5519988930792";
const LEAD_PHONES = ["+5519988930792", "+5519971175001"];

// The tag runs on the clinic's official domain (where the Ads campaign sends
// visitors) or when VITE_ENABLE_ADS=true. The vercel.app preview and local
// development never record leads.
function adsEnabled() {
  if (import.meta.env.VITE_ENABLE_ADS === "true") return true;
  const host = window.location.hostname.replace(/^www\./, "");
  return host === "clinicanossolar.com.br";
}

function leadChannel(link: HTMLAnchorElement): string | null {
  const href = link.getAttribute("href") || "";
  if (href.startsWith("tel:")) {
    return LEAD_PHONES.includes(href.slice(4)) ? "telefone" : null;
  }
  if (href.startsWith("https://wa.me/")) {
    return new URL(href).pathname === LEAD_WHATSAPP ? "whatsapp" : null;
  }
  return null;
}

export function initializeAds() {
  if (!adsEnabled()) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", ADS_ID, { allow_ad_personalization_signals: false });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ADS_ID}`;
  document.head.appendChild(script);
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest<HTMLAnchorElement>(
      'a[href^="https://wa.me/"], a[href^="tel:"]',
    );
    if (!link) return;
    const channel = leadChannel(link);
    if (!channel) return;
    const location =
      link.closest("section[id]")?.id ||
      (link.closest("header")
        ? "header"
        : link.classList.contains("floating-whatsapp")
          ? "floating"
          : "content");
    window.gtag?.("event", "conversion", {
      send_to: WHATSAPP_CONVERSION,
      cta_location: location,
      contact_channel: channel,
      transport_type: "beacon",
    });
    // No WhatsApp message, clinical information or visitor identifiers are sent.
  });
}
