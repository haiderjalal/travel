# Product, UX, Integrations and Operations Documentation

## 1. Personas

-   Explorer: discovers destinations and saves places.
-   Trip storyteller: records journeys, photos and memories.
-   Organizer: creates activities and manages attendees.
-   Traveller seeking a companion: finds compatible travel partners
    safely.
-   Provider: travel agent, guide, jeep owner, restaurant or
    local-service owner.
-   Moderator/admin: verifies listings, handles reports and maintains
    platform quality.

## 2. Primary journeys

### Discover a destination

Search by city/region/category → view destination page → inspect
attractions, map, weather, advisories and services → save or add to
trip.

### Create a travel journal

Create trip → add dated entries → choose locations on map/search →
upload photos → write story → reorder entries → preview route map →
choose visibility → publish/share.

### Find a travel partner

Create opt-in travel post → choose route/date range/transport and group
preferences → receive requests → review profile → accept or decline →
use in-app messaging only after mutual consent (future phase).

### Book a provider

Open provider profile → view services, reviews and available slots →
request slot → provider confirms → status and notifications update. Do
not label a slot booked before confirmation.

### Create/join activity

Organizer creates activity with location, dates, capacity and cost →
users request/join → organizer manages roster and cancellation.

## 3. Differentiating features to consider

Prioritize only after core flows work: 1. **Safar Passport:** digital
collection of visited regions/landmarks, achievement badges and progress
map. 2. **Offline Trip Pack:** download itinerary, emergency details,
maps/notes and saved contacts for weak-connectivity areas. 3. **Route
Readiness Score:** transparent checklist based on forecast, daylight,
fuel/charging availability and verified advisories. Never call it a
safety guarantee. 4. **Local Voice Guide:** short Urdu/English audio
stories for attractions, with licensed/verified source material. 5.
**Community Verified Updates:** recent road, weather and facility
reports with timestamp, confidence and moderator verification. 6. **Trip
Cost Splitter:** shared expenses for groups. 7. **Accessibility and
family filters:** surface verified facilities, difficulty, child/family
suitability and accessibility. 8. **Responsible Travel:** local business
discovery, waste guidance and protected-area etiquette. 9. **AI
itinerary assistant:** builds draft itineraries from user preferences
and platform records; user approves before saving. 10.
**Photo-to-journal helper:** user-selected photos can be grouped into a
draft timeline; never infer exact location/date without metadata and
user confirmation.

## 4. AI assistant boundaries

Allowed: - Suggest itineraries from approved destination records. -
Summarize public reviews with links to source reviews. - Explain route
options and forecast fields. - Help users draft journal stories, packing
lists and forum posts. - Search internal public listings using approved
tools.

Not allowed: - Invent availability, prices, opening hours, road status
or emergency contacts. - Publish content, send messages, create bookings
or charge money without explicit confirmation. - Access private trips,
messages or profile data without authorization. - Execute arbitrary SQL
or arbitrary external URLs. - Present generated safety advice as
official instructions.

Every answer that depends on external facts should show source and
freshness. Include a "report incorrect information" path.

## 5. Competitor/product reference review

This is a feature benchmark, not an endorsement or instruction to copy.
Product features and pricing change; re-check official pages before
making commercial decisions.

  -----------------------------------------------------------------------
  Product                 Useful patterns to      Pricing observation
                          study                   
  ----------------------- ----------------------- -----------------------
  Wanderlog               Map-based itinerary,    Free tier plus optional
                          collaborative planning, Pro subscription; exact
                          route optimization,     current price varies by
                          expense tracking,       platform/region
                          offline access, travel  
                          guides                  

  Tripadvisor             Destination discovery,  App is free to join/use
                          reviews, nearby         for core discovery;
                          recommendations,        booking prices and
                          booking experiences, AI partner offers vary
                          summaries, traveler     
                          community               

  Rome2Rio                Multimodal route        Consumer app presents
                          comparison, transport   free route discovery;
                          operators, fare/time    booking links/operator
                          estimates, journey maps prices vary

  Bookme (Pakistan)       Flights, buses, hotels, Public site emphasizes
                          car rentals, events,    booking products and
                          tours, support and      deals; supplier
                          local payment methods   fares/fees vary; obtain
                                                  partner terms for
                                                  integration
  -----------------------------------------------------------------------

Official references: - Wanderlog:
https://wanderlog.com/docs/getting-started - Wanderlog app listing:
https://apps.apple.com/us/app/wanderlog-travel-planner/id1476732439 -
Tripadvisor app listing:
https://apps.apple.com/us/app/tripadvisor-plan-book-trips/id284876795 -
Rome2Rio app listing:
https://play.google.com/store/apps/details?id=com.rome2rio.www.rome2rio -
Bookme: https://bookme.pk/ - Bookme bookings: https://bookme.pk/bookings

Do not crawl/scrape behind logins or copy proprietary text, designs,
imagery, reviews or data. Use public pages for high-level feature
research only. Record date checked and source URL for future pricing
research.

## 6. API and provider register

  -----------------------------------------------------------------------
  Capability              Initial option          Notes / production
                                                  decision
  ----------------------- ----------------------- -----------------------
  Weather                 Open-Meteo              No-key development
                                                  access; free hosted
                                                  tier is non-commercial
                                                  and quota-limited.
                                                  Commercial subscription
                                                  or self-hosting
                                                  decision required.
                                                  Attribution required.

  Road routing            OSRM                    Open-source routing
                                                  engine; self-host for
                                                  predictable capacity or
                                                  use a provider with
                                                  suitable terms.

  Alternative routing     openrouteservice        Check API plan, rate
                                                  limits and attribution
                                                  before use.

  Maps rendering          MapLibre GL JS          Rendering library, not
                                                  a tile-data provider.
                                                  Select licensed tiles
                                                  or self-host.

  Base map data           OpenStreetMap           Data attribution
                                                  required; public tile
                                                  servers are not an
                                                  unlimited production
                                                  service.

  Geocoding               Nominatim or            Public Nominatim has
                          commercial/open         usage policy; do not
                          provider                use as bulk/high-volume
                                                  geocoder. Consider
                                                  self-hosting or a
                                                  contracted service.

  Flights                 Licensed flight         No dependable universal
                          search/booking partner  free flight API
                                                  assumed. Use supplier
                                                  integration or outbound
                                                  links; clearly show
                                                  freshness.

  AI                      Provider adapter        Keep vendor swappable;
                                                  budgets, privacy review
                                                  and human confirmation
                                                  required.

  Email/SMS               Contracted              Verify Pakistan
                          transactional provider  delivery, sender
                                                  registration, cost and
                                                  data handling.
  -----------------------------------------------------------------------

### Weather API integration example

Server-side only:

``` ts
const url = new URL("https://api.open-meteo.com/v1/forecast");
url.search = new URLSearchParams({
  latitude: String(latitude),
  longitude: String(longitude),
  current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
  hourly: "temperature_2m,precipitation_probability,weather_code",
  daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
  timezone: "auto",
}).toString();

const response = await fetch(url, {
  signal: AbortSignal.timeout(5000),
  next: { revalidate: 1800 },
});
if (!response.ok) throw new Error("Weather provider unavailable");
const weather = await response.json();
```

Production code should use an adapter, schema-validate the response,
cache by rounded coordinate/grid cell, handle provider errors and
display attribution. Confirm the current commercial terms before
monetization.

## 7. Design direction and branding

### Concept A: Northern Escape

Personality: calm, premium, cinematic, trustworthy. Palette: - Pine
`#123B35` - Glacier `#4FA99A` - Mist `#EAF2EF` - Sand `#DCC9A5` - Ink
`#172321` - Amber `#E5A84B` Typography direction: expressive display
face paired with highly readable sans-serif. Use licensed fonts and test
Urdu font rendering. Best for: editorial destination storytelling and
journal-led brand.

### Concept B: Safar Pop

Personality: energetic, youthful, social, adventurous. Palette: -
Midnight `#14213D` - Orange `#FCA311` - Sky `#70C1E8` - Cloud
`#F6F8FB` - Slate `#334155` - Emerald `#2A9D8F` Typography direction:
bold modern sans-serif with friendly Urdu pairing. Best for: activities,
community and social discovery.

### Theme tokens

Define semantic tokens, not hard-coded colors in components: -
`--background`, `--surface`, `--surface-raised` - `--text`,
`--text-muted` - `--primary`, `--primary-foreground` - `--accent`,
`--border`, `--focus` - `--success`, `--warning`, `--danger` Create
separate light/dark values. Verify WCAG AA contrast.

### Motion direction

Hero may use a layered mountain scene with very subtle clouds, birds and
distant vehicle movement. Destination cards can crossfade to a
location-specific image/illustration on focus/hover/scroll.
Requirements: - static image fallback - lazy-load animation -
reduced-motion mode - no autoplay audio - avoid large video backgrounds
on mobile/data-saver - no scroll-jacking - no animation that blocks
navigation/content

## 8. Bilingual and accessibility requirements

-   Locale routes such as `/en/...` and `/ur/...`.
-   Set `lang` and `dir` correctly at document level.
-   Use logical CSS properties (`margin-inline-start`) rather than
    left/right.
-   Mirror directional icons only when meaning changes.
-   Keep maps north-up unless user changes orientation.
-   Test mixed Urdu/English numbers, phone numbers and currency.
-   Ensure forms, dialogs, menus and map controls are keyboard
    accessible.
-   Provide text alternatives for meaningful images.
-   Provide captions/labels for map pins and route summaries.

## 9. Admin panel

Roles: admin, moderator, provider, user. Admin capabilities: -
destination/attraction content approval - provider verification and
suspension - activity and forum moderation - report queues and appeals -
review abuse detection - emergency/helpline source verification -
local-place verification and stale-data review - analytics: signups,
active users, searches, booking requests, report response time - feature
flags and provider integration health All admin actions must be
authorized server-side and audited.

## 10. Operational runbooks

### Provider outage

-   Stop retry storms with circuit breaker.
-   Serve cached data with "last updated" label.
-   Show graceful fallback and provider status.
-   Alert operations if outage persists.

### Suspected account compromise

-   Revoke sessions/tokens.
-   Preserve audit evidence.
-   Force password reset or auth recovery where appropriate.
-   Review admin actions and sensitive data access.
-   Notify affected users per policy/law.

### Data restore

-   Document backup/PITR configuration.
-   Test restore to staging regularly.
-   Verify RLS, storage access and application health after restore.

### Content moderation

-   Receive report → triage severity → hide/limit content if necessary →
    investigate → action → notify parties → appeal path.
-   Preserve minimal audit evidence and respect retention rules.

## 11. Release checklist

-   [ ] RLS enabled and negative tests pass for every exposed table.
-   [ ] Admin privilege cannot be self-assigned.
-   [ ] Private media is inaccessible without authorization.
-   [ ] Rate limits use shared storage.
-   [ ] Idempotency tested under duplicate requests.
-   [ ] External API timeout, caching and outage behavior tested.
-   [ ] Provider licensing and attribution reviewed.
-   [ ] Urdu RTL and dark mode reviewed.
-   [ ] Keyboard/screen-reader/reduced-motion checks pass.
-   [ ] Mobile and desktop responsive checks pass.
-   [ ] Load test and database performance review completed.
-   [ ] Backups and restore tested.
-   [ ] Privacy policy, terms, consent and data deletion flows reviewed.
