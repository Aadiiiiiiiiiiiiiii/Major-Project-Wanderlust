# Wanderlust — Design System

## Product context
Wanderlust is a stay-booking marketplace (India-first, prices in INR ₹, 18% GST shown on request). Independent hosts list homes, cabins, villas and city apartments; guests browse, filter, read reviews and leave ratings. Hosts manage their listings and account in a settings area.

**Jobs to be done**
- Guest: scan many stays fast, narrow by destination / price / category / rating, judge a stay from photo, price, rating and location in one glance, then read details and reviews.
- Host: publish and edit a listing with a clear form; see all own listings in one place.
- Account owner: change photo, email and password securely; understand security state (weak-password warning, lockout policy).

**Key pages**
1. Explore (`/listings`) — page header with count, filter bar (destination, min/max price, sort), category chips, 24-card grid, pagination.
2. Listing detail (`/listings/:id`) — breadcrumb, title + rating + location, hero photo, host row, About + facts list, Reviews (average, 5→1 distribution bars, write-review form, review list), sticky price card with GST breakdown, owner-only "Manage listing" panel.
3. Account settings (`/profile`) — page header, left settings nav (Profile, Password & security, My listings with count), two-column sections (label + description left, form panel right), listings table.
4. Create/edit listing, auth cards (login, sign-up, reset), legal pages, error page.

## Current visual system (ground truth for reproduction)
- Font: **IBM Plex Sans** 400/500/600/700; base 15px, headings semibold with tight tracking; tabular figures for prices.
- Colors: canvas #F7F8FA, surface #FFFFFF, subtle #F2F4F7, line #E4E7EC, line-strong #D0D5DD, ink #101828, ink-2 #344054, ink-3 #667085, ink-4 #98A2B3, brand teal #0E5E6F (hover #0B4B59, tint #EBF4F6), danger #D92D20, success #067647, warning #B54708.
- Radius: controls 8px, cards 12px, chips fully rounded. Shadows: very soft (0 1px 2px rgba(16,24,40,.05)); menus/dialogs larger.
- Components: buttons h-40px (primary teal fill white text; secondary white with line-strong border; tertiary text-only; danger), inputs h-40px with 1px line-strong border and teal focus ring, white panels with 1px line border + 12px radius, pill chips (active = ink fill white text), badges, toggle switch, settings tabs (active = subtle bg).
- Icons: **Lucide** line icons, 1.75 stroke, 16px in controls.
- Layout: page container max-width 1280px, horizontal padding 16/24/32px (mobile/tablet/desktop); sticky 64px white navbar with bottom border; 4-column footer.
- Motion: 120–150ms ease-out, no bouncy or decorative animation.
- Brand mark: teal rounded square with a white compass needle, plus "Wanderlust" wordmark. Always use the supplied logo asset.

## Known layout problems to solve (from the audit)
- Content containers vary per page (1280 / 1152 / 1024 / 672px), so page content does not align with the navbar logo. **Every page must share one 1280px container and left edge.**
- Detail page: large empty areas beside short content; price card floats alone in a tall right column.
- Settings: left nav column is mostly empty below three items; form panels stretch very wide for two inputs.
- Explore on mobile: the filter form fills the first screen before any listing; should collapse behind a "Filters" button.
- Settings tabs wrap onto two lines on mobile.
- Generous but inconsistent vertical rhythm (96px before footer everywhere, mixed 32/40/64px section gaps). Use one rhythm: 24px inside panels, 32px between groups, 48px between page sections.

## Direction for this round
The owner wants the product to look **professional / enterprise-grade** and has asked to **explore a new visual style** in the variations (reproductions must stay faithful to the current system above). Whatever the style, keep:
- a product-first layout (no marketing hero), dense but calm information design;
- one accent color used only for primary actions and links;
- one sans-serif UI family (a display face for page titles is allowed if it is used consistently);
- real Lucide icons, real logo, INR pricing with tabular figures;
- WCAG AA contrast, visible focus states, 44px touch targets on mobile.
