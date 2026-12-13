import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import type { Map as MapboxMap, Marker as MapboxMarker, Popup as MapboxPopup } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import recipes from 'virtual:sjt-recipes';
import { recipePath } from '../content/recipe-schema';
import { productPath, products } from '../content/shop-catalog';

export type SpotType = 'Smoothie' | 'Juice' | 'Tea';
type SpotFilter = SpotType | 'All';
type Position = { lat: number; lon: number };
// Opening hours as Mapbox sends them: day 0 is Sunday, times are 24-hour "HHMM" in the
// shop's local time. (Checked against Mapbox's own open-now filter, Dec 2026.)
type Period = { open: { day: number; time: string }; close?: { day: number; time: string } };
type MapboxFeature = {
  id?: string;
  geometry?: { coordinates?: [number, number] };
  properties?: {
    mapbox_id?: string;
    name?: string;
    name_preferred?: string;
    full_address?: string;
    address?: string;
    distance?: number;
    poi_category_ids?: string[];
    metadata?: { website?: string; phone?: string; open_hours?: { periods?: Period[] } };
  };
};
type Spot = {
  id: string;
  name: string;
  type: SpotType;
  lat: number;
  lon: number;
  distance: number;
  address: string;
  website?: string;
  phone?: string;
  periods?: Period[];
};
type SearchPayload = { features?: MapboxFeature[] };
type PlaceSource = 'approximate' | 'precise' | 'typed';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim() || '';
const SHOP_PREVIEW = import.meta.env.VITE_SJT_COMMERCE_PREVIEW === 'true';
const TYPES: SpotType[] = ['Smoothie', 'Juice', 'Tea'];
const TYPE_LABEL: Record<SpotType, string> = { Smoothie: 'Smoothie shop', Juice: 'Juice bar', Tea: 'Tea room' };

// Distances show in miles where people use miles (the US and its territories) and in
// kilometres everywhere else. The country comes from the location being searched.
type DistanceUnit = 'km' | 'mi';
const MILE_COUNTRIES = ['US', 'PR', 'GU', 'VI', 'AS', 'MP'];
const RADIUS_OPTIONS: Record<DistanceUnit, { meters: number; label: string }[]> = {
  km: [{ meters: 2000, label: '2 km' }, { meters: 5000, label: '5 km' }, { meters: 10000, label: '10 km' }],
  mi: [{ meters: 1609, label: '1 mi' }, { meters: 4828, label: '3 mi' }, { meters: 8047, label: '5 mi' }],
};
const unitForCountry = (code?: string): DistanceUnit | undefined => code ? (MILE_COUNTRIES.includes(code.toUpperCase()) ? 'mi' : 'km') : undefined;
// Before a location is known, guess from the browser's region setting.
const guessedUnit = (): DistanceUnit => /-(US|PR|GU|VI|AS|MP)\b/i.test(navigator.language || '') ? 'mi' : 'km';
type CountryContext = { context?: { country?: { country_code?: string } } };

// Where results come from: Mapbox's place types (most accurate) plus a text search, which
// also finds places that aren't tagged with a type. Each result is then sorted into a drink
// type by its tags and name, and anything that isn't clearly a smoothie, juice or tea place
// (a coffee chain that also sells tea, say) is left out.
const SOURCES: { category?: string; text?: string }[] = [
  { category: 'juice_bar' }, { category: 'teahouse' }, { category: 'bubble_tea' },
  { text: 'smoothie' }, { text: 'juice bar' }, { text: 'tea shop' },
];

function classify(feature: MapboxFeature): SpotType | null {
  const name = (feature.properties?.name_preferred || feature.properties?.name || '').toLowerCase();
  const tags = feature.properties?.poi_category_ids || [];
  const teaName = /\btea\b|teas\b|chai|matcha|boba|teahouse|tea room/.test(name);
  if (/smoothie|açaí|acai|smoothies/.test(name)) return 'Smoothie';
  if (tags.includes('juice_bar') || /juice|juicery|cold.?press/.test(name)) return 'Juice';
  if (tags.includes('teahouse') || tags.includes('bubble_tea') || teaName) {
    const coffee = tags.includes('coffee_shop') || tags.includes('coffee');
    return coffee && !teaName ? null : 'Tea';
  }
  return null;
}

function distanceMeters(from: Position, to: Position) {
  const radians = (value: number) => value * Math.PI / 180;
  const earthRadius = 6371000;
  const latDelta = radians(to.lat - from.lat);
  const lonDelta = radians(to.lon - from.lon);
  const value = Math.sin(latDelta / 2) ** 2 + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lonDelta / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function formatDistance(meters: number, unit: DistanceUnit) {
  if (unit === 'mi') {
    const miles = meters / 1609.344;
    return miles < 0.1 ? `${Math.round(meters * 3.28084 / 10) * 10} ft` : `${miles.toFixed(1)} mi`;
  }
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

// ---------------------------------------------------------------- opening hours

const DAY = 1440;
const WEEK = 7 * DAY;
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(2, 4));

// Each opening as minutes from Sunday 00:00, so evenings past midnight work.
function openings(periods: Period[]) {
  return periods.flatMap((period) => {
    if (!/^\d{4}$/.test(period.open?.time || '')) return [];
    const start = period.open.day * DAY + minutesOf(period.open.time);
    if (!period.close) return [[start, start + WEEK]]; // no closing time: open all the time
    let end = period.close.day * DAY + minutesOf(period.close.time);
    if (end <= start) end += WEEK;
    return [[start, end]];
  });
}

function clock(minutes: number) {
  const date = new Date(2026, 0, 4, Math.floor(minutes / 60) % 24, minutes % 60);
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', ...(minutes % 60 ? { minute: '2-digit' } : {}) }).format(date).replace(/\s?([AP])M/i, (_, half: string) => ` ${half.toLowerCase()}m`);
}

const nowMinutes = (now: Date) => now.getDay() * DAY + now.getHours() * 60 + now.getMinutes();

export function openState(periods: Period[] | undefined, now = new Date()): { open: boolean; text: string } | undefined {
  if (!periods?.length) return undefined;
  const list = openings(periods);
  if (!list.length) return undefined;
  const at = nowMinutes(now);
  const current = list.find(([start, end]) => (at >= start && at < end) || (at + WEEK >= start && at + WEEK < end));
  if (current) {
    if (current[1] - current[0] >= WEEK) return { open: true, text: 'Open 24 hours' };
    const end = current[1] % DAY;
    return { open: true, text: `Open · closes ${clock(end)}` };
  }
  const next = list.map(([start]) => (start > at ? start : start + WEEK)).sort((a, b) => a - b)[0];
  const daysAhead = Math.floor(next / DAY) - Math.floor(at / DAY);
  const when = daysAhead === 0 ? '' : daysAhead === 1 ? 'tomorrow ' : `${DAY_NAMES[Math.floor(next / DAY) % 7].slice(0, 3)} `;
  return { open: false, text: `Closed · opens ${when}${clock(next % DAY)}` };
}

function dayHours(periods: Period[], day: number) {
  const list = openings(periods).filter(([start]) => Math.floor(start / DAY) === day);
  if (!list.length) return 'Closed';
  if (list.some(([start, end]) => end - start >= WEEK)) return 'Open 24 hours';
  return list.map(([start, end]) => `${clock(start % DAY)} – ${clock(end % DAY)}`).join(', ');
}

// Hours are in the shop's local time, but "now" is the visitor's clock. When they look at a
// place in another time zone, open/closed would be wrong, so it isn't shown. The time zone is
// estimated from the longitude: close enough to tell New York from Los Angeles or London.
function sameTimeZone(origin: Position) {
  const visitorHours = -new Date().getTimezoneOffset() / 60;
  return Math.abs(origin.lon / 15 - visitorHours) <= 1.5;
}

// ---------------------------------------------------------------- links

function mapsLinks(filter: SpotFilter, label: string, position?: Position | null) {
  const query = filter === 'All' ? 'smoothie juice tea shops' : filter === 'Smoothie' ? 'smoothie shops' : filter === 'Juice' ? 'juice bars' : 'tea shops';
  const near = label || (position ? `${position.lat.toFixed(3)},${position.lon.toFixed(3)}` : 'me');
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${query} near ${near}`)}`,
    apple: `https://maps.apple.com/?q=${encodeURIComponent(query)}${position ? `&ll=${position.lat},${position.lon}` : ''}`,
  };
}

// The page address for a search, so it can be bookmarked or shared. Only a typed place name
// goes in it, never the visitor's own location.
function shareableUrl(filter: SpotFilter, openOnly: boolean, near: string) {
  const params = new URLSearchParams();
  if (near) params.set('near', near);
  if (filter !== 'All') params.set('type', filter.toLowerCase());
  if (openOnly) params.set('open', '1');
  const query = params.toString();
  return `${window.location.pathname}${query ? `?${query}` : ''}`;
}

function readUrl() {
  const params = new URLSearchParams(window.location.search);
  const type = TYPES.find((item) => item.toLowerCase() === (params.get('type') || '').toLowerCase());
  return { near: (params.get('near') || '').slice(0, 80), filter: (type || 'All') as SpotFilter, openOnly: params.get('open') === '1' };
}

// Products from the SJT shop that suit each drink type (shown only with the shop preview on).
const SHOP_PICKS: Record<SpotType, string[]> = {
  Smoothie: ['smoothie-set', 'cup', 'chia'],
  Juice: ['plastic-cup', 'insulated-cup'],
  Tea: ['infused-tea', 'mug'],
};

// ---------------------------------------------------------------- map

function MapView({ token, position, radius, spots, selectedId, focus, onSelect, onMapError }: {
  token: string;
  position: Position;
  radius: number;
  spots: Spot[];
  selectedId: string | null;
  focus: number; // goes up when the visitor picks a place from the list: the map moves to it
  onSelect: (id: string) => void;
  onMapError: (message: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRefs = useRef<Map<string, MapboxMarker>>(new Map());
  const popupRef = useRef<MapboxPopup | null>(null);
  const libraryRef = useRef<typeof import('mapbox-gl').default | null>(null);
  const [ready, setReady] = useState(false);
  const zoomFor = (meters: number) => meters <= 2000 ? 14 : meters <= 5000 ? 13 : 11;

  useEffect(() => {
    let disposed = false;
    let map: MapboxMap | null = null;
    void import('mapbox-gl').then(({ default: mapboxgl }) => {
      if (disposed || !containerRef.current) return;
      libraryRef.current = mapboxgl;
      mapboxgl.accessToken = token;
      map = new mapboxgl.Map({ container: containerRef.current, style: 'mapbox://styles/mapbox/standard', center: [position.lon, position.lat], zoom: zoomFor(radius), attributionControl: true });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
      mapRef.current = map;
      map.on('load', () => { if (!disposed) { setReady(true); onMapError(''); } });
      map.on('error', () => {
        if (!map?.isStyleLoaded()) onMapError('The map couldn’t load. The list of places still works, or open the search in another maps app.');
      });
    }).catch(() => undefined);
    return () => {
      disposed = true;
      markerRefs.current.forEach((marker) => marker.remove());
      markerRefs.current.clear();
      popupRef.current?.remove();
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
    // The map is made once; position and radius changes move it (below).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onMapError, token]);

  useEffect(() => {
    if (ready) mapRef.current?.easeTo({ center: [position.lon, position.lat], zoom: zoomFor(radius), duration: 250 });
  }, [position, radius, ready]);

  // One pin per place. Selecting only restyles pins, so the map doesn't flicker.
  useEffect(() => {
    const mapboxgl = libraryRef.current;
    if (!ready || !mapRef.current || !mapboxgl) return;
    markerRefs.current.forEach((marker) => marker.remove());
    markerRefs.current.clear();
    for (const spot of spots) {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = `mapbox-spot-marker ${spot.type.toLowerCase()}`;
      element.setAttribute('aria-label', `${spot.name}, ${TYPE_LABEL[spot.type].toLowerCase()}`);
      element.title = spot.name;
      element.addEventListener('click', (event) => { event.stopPropagation(); onSelect(spot.id); });
      markerRefs.current.set(spot.id, new mapboxgl.Marker({ element, anchor: 'bottom' }).setLngLat([spot.lon, spot.lat]).addTo(mapRef.current));
    }
  }, [onSelect, ready, spots]);

  // Highlight the chosen place and label it.
  useEffect(() => {
    const mapboxgl = libraryRef.current;
    if (!ready || !mapRef.current || !mapboxgl) return;
    markerRefs.current.forEach((marker, id) => marker.getElement().classList.toggle('selected', id === selectedId));
    popupRef.current?.remove();
    const spot = spots.find((item) => item.id === selectedId);
    if (!spot) return;
    const label = document.createElement('span');
    label.textContent = spot.name;
    popupRef.current = new mapboxgl.Popup({ closeButton: false, closeOnClick: false, offset: 30, className: 'spot-popup' }).setLngLat([spot.lon, spot.lat]).setDOMContent(label).addTo(mapRef.current);
  }, [ready, selectedId, spots]);

  // Picked from the list: bring it into view.
  useEffect(() => {
    const spot = spots.find((item) => item.id === selectedId);
    if (!focus || !ready || !spot || !mapRef.current) return;
    mapRef.current.easeTo({ center: [spot.lon, spot.lat], zoom: Math.max(mapRef.current.getZoom(), 14), duration: 450 });
    // Only when the visitor picks again, not when results change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, ready]);

  return <div ref={containerRef} className="nearby-map" aria-label="Map of nearby smoothie, juice and tea places" />;
}

// ---------------------------------------------------------------- page

export default function NearbySpotsMapbox({ onNavigate }: { onNavigate?: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  const initial = useMemo(readUrl, []);
  const [position, setPosition] = useState<Position | null>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [filter, setFilter] = useState<SpotFilter>(initial.filter);
  const [openOnly, setOpenOnly] = useState(initial.openOnly);
  const [unit, setUnit] = useState<DistanceUnit>(guessedUnit);
  const [radius, setRadius] = useState(() => RADIUS_OPTIONS[guessedUnit()][1].meters);
  const autoLocated = useRef(false);
  const preciseFound = useRef(false);
  const typedPlace = useRef(false); // a typed town wins over a location answer that comes later
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mapError, setMapError] = useState('');
  const [searched, setSearched] = useState(false);
  const [placeQuery, setPlaceQuery] = useState(initial.near);
  const [placeLabel, setPlaceLabel] = useState('');
  const [source, setSource] = useState<PlaceSource | null>(null);
  const [sharedNear, setSharedNear] = useState(initial.near);
  const [shareState, setShareState] = useState('');
  const [now, setNow] = useState(() => new Date());
  const searchController = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Keep open/closed current while the page is open.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Keep the address in step with the search, for bookmarking and sharing.
  useEffect(() => {
    const next = shareableUrl(filter, openOnly, source === 'typed' ? sharedNear : '');
    if (next !== `${window.location.pathname}${window.location.search}`) history.replaceState(history.state, '', next);
  }, [filter, openOnly, sharedNear, source]);

  // Switch units for a new country, keeping the same small/medium/large radius choice.
  function applyUnit(next: DistanceUnit | undefined) {
    if (!next || next === unit) return radius;
    const slot = Math.max(0, RADIUS_OPTIONS[unit].findIndex((option) => option.meters === radius));
    const nextRadius = RADIUS_OPTIONS[next][slot].meters;
    setUnit(next);
    setRadius(nextRadius);
    return nextRadius;
  }

  // Name and country of a location, so results read "near Brixton" and use the right unit.
  async function describeLocation(origin: Position) {
    try {
      const params = new URLSearchParams({ longitude: String(origin.lon), latitude: String(origin.lat), types: 'neighborhood,locality,place', limit: '1', language: 'en', access_token: MAPBOX_TOKEN });
      const response = await fetch(`https://api.mapbox.com/search/geocode/v6/reverse?${params}`);
      if (!response.ok) return {};
      const payload = await response.json() as { features?: { properties?: CountryContext & { name?: string; place_formatted?: string } }[] };
      const place = payload.features?.[0]?.properties;
      return { label: place?.name ? [place.name, place.place_formatted?.split(',')[0]].filter((part, index, all) => part && all.indexOf(part) === index).join(', ') : undefined, unit: unitForCountry(place?.context?.country?.country_code) };
    } catch {
      return {};
    }
  }

  async function searchNearby(origin: Position, searchRadius = radius) {
    if (!MAPBOX_TOKEN) {
      setPosition(origin);
      setSearched(true);
      setSpots([]);
      setError('The map isn’t set up on this site yet. You can still search in Google or Apple Maps below.');
      return;
    }
    setLoading(true);
    setError('');
    setSearched(true);
    searchController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);
    const latSpan = searchRadius / 111000;
    const lonSpan = latSpan / Math.max(0.2, Math.cos(origin.lat * Math.PI / 180));
    const bbox = [origin.lon - lonSpan, origin.lat - latSpan, origin.lon + lonSpan, origin.lat + latSpan].map((value) => value.toFixed(5)).join(',');
    try {
      const results = await Promise.all(SOURCES.map(async ({ category, text }) => {
        const params = new URLSearchParams({ proximity: `${origin.lon},${origin.lat}`, bbox, language: 'en', access_token: MAPBOX_TOKEN });
        let url: string;
        if (category) {
          params.set('limit', '25');
          url = `https://api.mapbox.com/search/searchbox/v1/category/${category}?${params}`;
        } else {
          params.set('q', text!);
          params.set('limit', '10');
          params.set('types', 'poi');
          url = `https://api.mapbox.com/search/searchbox/v1/forward?${params}`;
        }
        const response = await fetch(url, { signal: controller.signal });
        if (response.status === 401 || response.status === 403) throw new Error('token');
        if (!response.ok) return [];
        return ((await response.json() as SearchPayload).features || []);
      }));
      const unique = new Map<string, Spot>();
      for (const feature of results.flat()) {
        const coordinates = feature.geometry?.coordinates;
        const properties = feature.properties;
        const type = classify(feature);
        if (!coordinates || !properties || !type) continue;
        const [lon, lat] = coordinates;
        const distance = distanceMeters(origin, { lat, lon });
        const id = properties.mapbox_id || feature.id || `${lat},${lon}`;
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || distance > searchRadius || unique.has(id)) continue;
        unique.set(id, {
          id, type, lat, lon, distance,
          name: properties.name_preferred || properties.name || TYPE_LABEL[type],
          address: properties.full_address || properties.address || '',
          website: /^https?:\/\//.test(properties.metadata?.website || '') ? properties.metadata!.website : undefined,
          phone: properties.metadata?.phone,
          periods: properties.metadata?.open_hours?.periods,
        });
      }
      // The same shop is sometimes listed twice (as a juice bar and as a tea room, say): keep
      // the first when the names match and they're within 100 m of each other.
      const simple = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const next = [...unique.values()].sort((left, right) => left.distance - right.distance).filter((spot, index, all) => !all.slice(0, index).some((other) => {
        const [a, b] = [simple(spot.name), simple(other.name)];
        return a && b && (a.startsWith(b) || b.startsWith(a)) && distanceMeters(spot, other) < 100;
      }));
      setPosition(origin);
      setSpots(next);
      setSelectedId(next[0]?.id || null);
      listRef.current?.scrollTo({ top: 0 });
    } catch (requestError) {
      if (searchController.current !== controller) return;
      setPosition(origin);
      setSpots([]);
      setError(requestError instanceof Error && requestError.name === 'AbortError'
        ? 'The search took too long. Try again, or use another maps app below.'
        : requestError instanceof Error && requestError.message === 'token'
          ? 'The map service refused this site’s key. Check the Mapbox token’s allowed web addresses.'
          : 'Nearby places couldn’t be loaded. Try again, or use another maps app below.');
    } finally {
      window.clearTimeout(timeoutId);
      if (searchController.current === controller) {
        searchController.current = null;
        setLoading(false);
      }
    }
  }

  function useMyLocation(quiet = false) {
    if (!MAPBOX_TOKEN) {
      setError('The map isn’t set up on this site yet. You can still search in Google or Apple Maps below.');
      return;
    }
    if (!navigator.geolocation) {
      setError('This browser can’t share your location. Search a town or postcode instead.');
      return;
    }
    setLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(async (result) => {
      if (quiet && typedPlace.current) { setLoading(false); return; }
      preciseFound.current = true;
      const origin = { lat: result.coords.latitude, lon: result.coords.longitude };
      const found = await describeLocation(origin);
      setPlaceLabel(found.label ? `you, in ${found.label}` : 'you');
      setSource('precise');
      void searchNearby(origin, applyUnit(found.unit));
    }, (locationError) => {
      setLoading(false);
      // When the page asked on its own and the approximate map is already showing, say nothing.
      if (quiet) return;
      setError(locationError.code === locationError.PERMISSION_DENIED
        ? 'Location is turned off for this site. Search a town or postcode instead, or allow location in your browser settings.'
        : 'We couldn’t find your location. Try again, or search a town or postcode.');
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  // For readers who don't share their location: look up a typed town, city or postcode.
  async function findPlace(query: string) {
    if (!query) return;
    if (!MAPBOX_TOKEN) {
      setError('The map isn’t set up on this site yet. You can still search in Google or Apple Maps below.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ q: query, limit: '1', types: 'postcode,place,locality,neighborhood,district', language: 'en', access_token: MAPBOX_TOKEN });
      const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`);
      if (!response.ok) throw new Error('Place search isn’t working right now. Try again, or use another maps app below.');
      const payload = await response.json() as { features?: { geometry?: { coordinates?: [number, number] }; properties?: CountryContext & { full_address?: string; name?: string } }[] };
      const place = payload.features?.[0];
      const coordinates = place?.geometry?.coordinates;
      if (!coordinates) {
        setLoading(false);
        setError(`We couldn’t find “${query}”. Try a town, city or postcode.`);
        return;
      }
      preciseFound.current = true; // a typed place wins over the automatic location
      typedPlace.current = true;
      setPlaceLabel(place.properties?.full_address || place.properties?.name || query);
      setSource('typed');
      setSharedNear(query);
      await searchNearby({ lat: coordinates[1], lon: coordinates[0] }, applyUnit(unitForCountry(place.properties?.context?.country?.country_code)));
    } catch (placeError) {
      setLoading(false);
      setError(placeError instanceof Error ? placeError.message : 'Place search failed. Try again, or use another maps app below.');
    }
  }

  function searchPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void findPlace(placeQuery.trim());
  }

  // Without the reader's location, Mapbox can still place them roughly from their internet
  // address (as any map service sees it). Used to show the map straight away.
  async function showApproximateArea() {
    try {
      const params = new URLSearchParams({ q: 'smoothie juice tea', proximity: 'ip', types: 'poi', limit: '10', language: 'en', access_token: MAPBOX_TOKEN });
      const response = await fetch(`https://api.mapbox.com/search/searchbox/v1/forward?${params}`);
      if (!response.ok || preciseFound.current) return;
      const payload = await response.json() as SearchPayload;
      const points = (payload.features || []).map((feature) => feature.geometry?.coordinates).filter((point): point is [number, number] => Array.isArray(point));
      if (!points.length || preciseFound.current) return;
      const middle = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
      const origin = { lon: middle(points.map((point) => point[0])), lat: middle(points.map((point) => point[1])) };
      const found = await describeLocation(origin);
      if (preciseFound.current) return;
      setPlaceLabel(found.label ? `your area (around ${found.label})` : 'your area');
      setSource('approximate');
      await searchNearby(origin, applyUnit(found.unit));
    } catch {
      // No approximate area: the town or postcode search still works.
    }
  }

  // Open with a shared search if the address has one; otherwise show the approximate area
  // straight away, then, if the reader allows it (the browser asks first), right around them.
  useEffect(() => {
    if (autoLocated.current || !MAPBOX_TOKEN) return;
    autoLocated.current = true;
    if (initial.near) { void findPlace(initial.near); return; }
    void showApproximateArea();
    if (!navigator.geolocation) return;
    const start = () => useMyLocation(true);
    if (!navigator.permissions?.query) { start(); return; }
    navigator.permissions.query({ name: 'geolocation' }).then((status) => {
      if (status.state !== 'denied') start();
    }).catch(start);
    // Runs once on open; the functions read the current settings when they're called.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showOpenState = position ? sameTimeZone(position) : true;
  const statusOf = useCallback((spot: Spot) => showOpenState ? openState(spot.periods, now) : undefined, [now, showOpenState]);
  // Filters work on the results already found, so they're instant.
  const shown = spots.filter((spot) => (filter === 'All' || spot.type === filter) && (!openOnly || statusOf(spot)?.open));
  const selected = shown.find((spot) => spot.id === selectedId) || shown[0];
  const counts = Object.fromEntries(TYPES.map((type) => [type, spots.filter((spot) => spot.type === type).length])) as Record<SpotType, number>;
  const links = mapsLinks(filter, source === 'typed' ? placeLabel : '', position);
  const pickType: SpotType = selected?.type || (filter === 'All' ? 'Smoothie' : filter);
  const homeRecipes = recipes.filter((recipe) => !recipe.draft && recipe.type === pickType).slice(0, 3);
  const shopPicks = SHOP_PREVIEW ? SHOP_PICKS[pickType].map((id) => products.find((item) => item.id === id)).filter((item): item is (typeof products)[number] => Boolean(item?.details)) : [];

  const choose = useCallback((id: string, fromList: boolean) => {
    setSelectedId(id);
    if (fromList) { setFocus((value) => value + 1); return; }
    // Picked on the map: scroll the list (not the page) to it.
    window.setTimeout(() => {
      const list = listRef.current;
      const card = list?.querySelector<HTMLElement>(`[data-spot="${CSS.escape(id)}"]`);
      if (list && card) list.scrollTo({ top: list.scrollTop + card.getBoundingClientRect().top - list.getBoundingClientRect().top - 8 });
    }, 0);
  }, []);
  const chooseFromMap = useCallback((id: string) => choose(id, false), [choose]);

  async function share() {
    const url = `${window.location.origin}${shareableUrl(filter, openOnly, source === 'typed' ? sharedNear : '')}`;
    const title = `${filter === 'All' ? 'Smoothie, juice and tea places' : `${TYPE_LABEL[filter]}s`}${source === 'typed' ? ` near ${sharedNear}` : ' nearby'} · SJT`;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      setShareState('Link copied');
    } catch (problem) {
      if ((problem as Error).name !== 'AbortError') setShareState('Couldn’t copy the link');
    }
    window.setTimeout(() => setShareState(''), 2500);
  }

  const today = now.getDay();

  return <section className="nearby-section" id="nearby">
    <div className="nearby-heading">
      <div>
        <h1><span className="section-kicker">SMOOTHIE BARS, JUICE BARS & TEA SHOPS NEAR YOU</span>Find a good sip nearby.</h1>
        <p>Smoothie shops, juice bars and tea rooms around you, with today’s hours.</p>
      </div>
      <div className="nearby-actions">
        <label className="radius-select">DISTANCE<select value={radius} onChange={(event) => { const next = Number(event.target.value); setRadius(next); if (position) void searchNearby(position, next); }}>{RADIUS_OPTIONS[unit].map((option) => <option key={option.meters} value={option.meters}>Within {option.label}</option>)}</select></label>
        <button className="location-button" onClick={() => useMyLocation()} disabled={loading}>{loading ? 'Searching…' : source === 'precise' ? 'Update my location' : 'Use my location'} <span>⌖</span></button>
      </div>
    </div>
    <form className="place-search" onSubmit={searchPlace} role="search">
      <label htmlFor="place-search-input">Or search a town, city or postcode</label>
      <div><input id="place-search-input" value={placeQuery} onChange={(event) => setPlaceQuery(event.target.value)} placeholder="e.g. Brixton, SW1A 1AA, Lagos" autoComplete="address-level2" enterKeyHint="search" /><button type="submit" disabled={loading || !placeQuery.trim()}>Search</button></div>
    </form>
    {placeLabel && position && !error && <p className="place-search-current" role="status">Showing places near <strong>{placeLabel}</strong>.</p>}

    <div className="nearby-toolbar">
      <div className="spot-type-filters" role="group" aria-label="Show places by drink">
        {(['All', ...TYPES] as SpotFilter[]).map((item) => <button key={item} className={filter === item ? 'active' : ''} aria-pressed={filter === item} onClick={() => setFilter(item)}>
          {item === 'All' ? 'Everything' : item === 'Tea' ? 'Tea' : `${item}s`}{searched && item !== 'All' ? <small>{counts[item]}</small> : null}
        </button>)}
      </div>
      <label className="open-filter" title={showOpenState ? undefined : 'Open now can’t be worked out for a place in another time zone'}><input type="checkbox" checked={openOnly} disabled={!showOpenState} onChange={(event) => setOpenOnly(event.target.checked)} />Open now</label>
      <span className="nearby-count">{shown.length} {shown.length === 1 ? 'PLACE' : 'PLACES'}</span>
      <button type="button" className="nearby-share" onClick={share} disabled={!searched}>{shareState || 'Share this search'}</button>
    </div>

    {error && <div className="nearby-message" role="status"><p>{error}</p><div className="maps-fallback-links"><a href={links.google} target="_blank" rel="noreferrer">Search Google Maps ↗</a><a href={links.apple} target="_blank" rel="noreferrer">Search Apple Maps ↗</a></div></div>}
    {searched && !loading && !error && !shown.length && <div className="nearby-message"><p>{openOnly && spots.length ? 'Nothing open right now within this distance. Untick “Open now” to see everything, or search a little further.' : 'No places found within this distance. Try a larger distance, or another maps app.'}</p><div className="maps-fallback-links"><a href={links.google} target="_blank" rel="noreferrer">Try Google Maps ↗</a><a href={links.apple} target="_blank" rel="noreferrer">Try Apple Maps ↗</a></div></div>}

    <div className="nearby-layout">
      <div className="nearby-map-area">
        {position && MAPBOX_TOKEN
          ? <><MapView token={MAPBOX_TOKEN} position={position} radius={radius} spots={shown} selectedId={selected?.id || null} focus={focus} onSelect={chooseFromMap} onMapError={setMapError} />{mapError && <div className="map-failure" role="status"><p>{mapError}</p><div className="map-empty-fallbacks"><a href={links.google} target="_blank" rel="noreferrer">Google Maps ↗</a><a href={links.apple} target="_blank" rel="noreferrer">Apple Maps ↗</a></div></div>}</>
          : <div className="map-empty"><span className="map-crosshair">⌖</span><strong>{MAPBOX_TOKEN ? (loading ? 'Finding places near you…' : 'Your neighborhood, on the map.') : 'Choose a map to explore.'}</strong><p>{MAPBOX_TOKEN ? 'Share your location, or search a town or postcode above. A location is sent to Mapbox only to search.' : 'The map isn’t set up on this site yet. Search directly in another maps app.'}</p><button className="location-button" onClick={() => useMyLocation()} disabled={loading}>{loading ? 'Searching…' : 'Use my location'} <span>⌖</span></button><div className="map-empty-fallbacks"><a href={links.google} target="_blank" rel="noreferrer">Google Maps ↗</a><a href={links.apple} target="_blank" rel="noreferrer">Apple Maps ↗</a></div></div>}
      </div>

      <div className="spot-results">
        {selected && (() => {
          const status = statusOf(selected);
          return <article className="spot-detail" aria-live="polite">
            <p className="section-kicker">{TYPE_LABEL[selected.type].toUpperCase()} · {formatDistance(selected.distance, unit)}</p>
            <h3>{selected.name}</h3>
            {status && <p className={`spot-status ${status.open ? 'is-open' : 'is-closed'}`}>{status.text}</p>}
            <dl className="spot-detail-grid">
              {selected.periods?.length ? <div><dt>Today</dt><dd>{dayHours(selected.periods, today)}</dd></div> : <div><dt>Hours</dt><dd>Not listed. Check with the shop.</dd></div>}
              {selected.address && <div><dt>Address</dt><dd>{selected.address}</dd></div>}
            </dl>
            {selected.periods?.length ? <details className="spot-week"><summary>All opening hours</summary><ul>{[1, 2, 3, 4, 5, 6, 0].map((day) => <li key={day} className={day === today ? 'today' : ''}><span>{DAY_NAMES[day]}</span><span>{dayHours(selected.periods!, day)}</span></li>)}</ul>{!showOpenState && <small>Times are the shop’s local time.</small>}</details> : null}
            <div className="spot-links">
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lon}&travelmode=walking`} target="_blank" rel="noreferrer">Directions ↗</a>
              <a href={`https://maps.apple.com/?daddr=${selected.lat},${selected.lon}&dirflg=w`} target="_blank" rel="noreferrer">Apple Maps ↗</a>
              {selected.website && <a href={selected.website} target="_blank" rel="noreferrer">Website ↗</a>}
              {selected.phone && <a href={`tel:${selected.phone.replace(/[^\d+]/g, '')}`}>Call</a>}
            </div>
          </article>;
        })()}
        <div className="spot-list" ref={listRef} role="list" aria-label="Places">
          {shown.length ? shown.map((spot) => {
            const status = statusOf(spot);
            return <button key={spot.id} role="listitem" data-spot={spot.id} className={`spot-card ${selected?.id === spot.id ? 'selected' : ''}`} aria-pressed={selected?.id === spot.id} onClick={() => choose(spot.id, true)}>
              <span className={`spot-type-mark ${spot.type.toLowerCase()}`} aria-hidden="true">{spot.type === 'Tea' ? 'T' : spot.type === 'Juice' ? 'J' : 'S'}</span>
              <span className="spot-main"><strong>{spot.name}</strong><span>{TYPE_LABEL[spot.type]} · {formatDistance(spot.distance, unit)}</span>{spot.address && <small>{spot.address}</small>}</span>
              <span className={`spot-open ${status ? (status.open ? 'is-open' : 'is-closed') : 'unknown'}`}>{status ? (status.open ? 'OPEN' : 'CLOSED') : spot.periods ? '' : 'HOURS NOT LISTED'}</span>
            </button>;
          }) : <div className="spot-list-empty"><span>{loading ? '…' : '—'}</span><p>{loading ? 'Looking around your area…' : searched ? 'Places will appear here.' : 'Share your location or search a town to see places.'}</p></div>}
        </div>
      </div>
    </div>

    {homeRecipes.length > 0 && <aside className="nearby-home" aria-labelledby="nearby-home-title">
      <div className="nearby-home-head"><p className="section-kicker">OR MAKE ONE AT HOME</p><h3 id="nearby-home-title">{pickType === 'Tea' ? 'Tea' : `${pickType}s`} from the SJT journal</h3></div>
      <div className="nearby-home-grid">
        {homeRecipes.map((recipe) => <a key={recipe.id} className="nearby-recipe" href={recipePath(recipe)} onClick={onNavigate}><img src={recipe.image.replace(/w=\d+/, 'w=500')} alt="" loading="lazy" /><span><strong>{recipe.title}</strong><small>{recipe.keyword || recipe.goal} · {recipe.time} min</small></span></a>)}
        {shopPicks.length > 0 && <div className="nearby-shop"><p>From the SJT shop</p>{shopPicks.map((item) => <a key={item.id} href={productPath(item.id)} onClick={onNavigate}>{item.image && <img src={item.image} alt="" loading="lazy" />}<span>{item.name}</span></a>)}</div>}
      </div>
    </aside>}

    <p className="nearby-source">Check opening hours with the shop before you go: they come from listings and can be out of date. Map and place data © Mapbox. Your searches aren’t saved by SJT.</p>
  </section>;
}
