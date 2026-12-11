import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Map as MapboxMap, Marker as MapboxMarker } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

export type SpotType = 'Smoothie' | 'Juice' | 'Tea';
type SpotFilter = SpotType | 'All';
type Position = { lat: number; lon: number };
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
    operational_status?: string;
    metadata?: { website?: string; phone?: string; rating?: number | string; open_hours?: unknown };
  };
};
type MapboxSpot = {
  id: string;
  name: string;
  type: SpotType;
  lat: number;
  lon: number;
  distance: number;
  address: string;
  website?: string;
  phone?: string;
  rating?: string;
  hoursListed: boolean;
  openNow?: boolean;
};
type SearchPayload = { features?: MapboxFeature[]; attribution?: string };

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim() || '';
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
const SEARCH_TERMS: Record<SpotType, string> = {
  Smoothie: 'smoothie shop',
  Juice: 'juice bar',
  Tea: 'tea shop',
};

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

function fallbackQuery(filter: SpotFilter) {
  if (filter === 'All') return 'smoothie juice tea shops';
  return filter === 'Smoothie' ? 'smoothie shops' : filter === 'Juice' ? 'juice bars' : 'tea shops';
}

function fallbackLinks(filter: SpotFilter, position?: Position | null) {
  const query = fallbackQuery(filter);
  const googleQuery = position ? `${query} near ${position.lat},${position.lon}` : `${query} near me`;
  const appleQuery = position ? `${query} near ${position.lat},${position.lon}` : `${query} near me`;
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(googleQuery)}`,
    apple: `https://maps.apple.com/?q=${encodeURIComponent(appleQuery)}${position ? `&ll=${position.lat},${position.lon}` : ''}`,
  };
}

function makeSpot(feature: MapboxFeature, type: SpotType, origin: Position, radius: number, openNow: boolean): MapboxSpot | null {
  const coordinates = feature.geometry?.coordinates;
  const properties = feature.properties;
  if (!coordinates || !properties) return null;
  const [lon, lat] = coordinates;
  const distance = properties.distance ?? distanceMeters(origin, { lat, lon });
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || distance > radius) return null;

  const ratingValue = properties.metadata?.rating;
  const rating = ratingValue === undefined ? undefined : `${Number(ratingValue).toFixed(1)} / 5 · Mapbox listing`;
  return {
    id: properties.mapbox_id || feature.id || `${type}-${lat}-${lon}`,
    name: properties.name_preferred || properties.name || `${type} place`,
    type,
    lat,
    lon,
    distance,
    address: properties.full_address || properties.address || 'Address not listed',
    website: properties.metadata?.website,
    phone: properties.metadata?.phone,
    rating,
    hoursListed: Boolean(properties.metadata?.open_hours),
    openNow: openNow ? true : undefined,
  };
}

function MapView({
  token,
  position,
  radius,
  spots,
  selectedId,
  onSelect,
  onMapError,
}: {
  token: string;
  position: Position;
  radius: number;
  spots: MapboxSpot[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMapError: (message: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRefs = useRef<Map<string, MapboxMarker>>(new Map());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    let map: MapboxMap | null = null;
    void import('mapbox-gl').then(({ default: mapboxgl }) => {
      if (disposed || !containerRef.current) return;
      mapboxgl.accessToken = token;
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: 'mapbox://styles/mapbox/standard',
        center: [position.lon, position.lat],
        zoom: radius <= 2000 ? 14 : radius <= 5000 ? 13 : 11,
        attributionControl: true,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
      mapRef.current = map;
      map.on('load', () => { if (!disposed) { setReady(true); onMapError(''); } });
      map.on('error', (event) => {
        if (!map?.isStyleLoaded()) onMapError('The Mapbox basemap could not load. Nearby results are still available; continue in another maps app.');
      });
    }).catch(() => undefined);

    return () => {
      disposed = true;
      markerRefs.current.forEach((marker) => marker.remove());
      markerRefs.current.clear();
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, [onMapError, token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.easeTo({ center: [position.lon, position.lat], zoom: radius <= 2000 ? 14 : radius <= 5000 ? 13 : 11, duration: 250 });
  }, [position, radius, ready]);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    void import('mapbox-gl').then(({ default: mapboxgl }) => {
      if (!mapRef.current || !ready) return;
      markerRefs.current.forEach((marker) => marker.remove());
      markerRefs.current.clear();
      for (const spot of spots) {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = `mapbox-spot-marker ${spot.type.toLowerCase()} ${spot.id === selectedId ? 'selected' : ''}`;
        element.setAttribute('aria-label', `Select ${spot.name}`);
        element.title = spot.name;
        element.addEventListener('click', () => onSelect(spot.id));
        const marker = new mapboxgl.Marker({ element, anchor: 'bottom' })
          .setLngLat([spot.lon, spot.lat])
          .addTo(mapRef.current!);
        markerRefs.current.set(spot.id, marker);
      }
    });
  }, [onSelect, ready, selectedId, spots]);

  return <div ref={containerRef} className="nearby-map" aria-label="Map of nearby smoothie, juice, and tea places" />;
}

export default function NearbySpotsMapbox() {
  const [position, setPosition] = useState<Position | null>(null);
  const [spots, setSpots] = useState<MapboxSpot[]>([]);
  const [filter, setFilter] = useState<SpotFilter>('All');
  const [openNow, setOpenNow] = useState(false);
  const [unit, setUnit] = useState<DistanceUnit>(guessedUnit);
  const [radius, setRadius] = useState(() => RADIUS_OPTIONS[guessedUnit()][1].meters);
  const autoLocated = useRef(false);
  const preciseFound = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mapError, setMapError] = useState('');
  const [searched, setSearched] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeLabel, setPlaceLabel] = useState('');
  const searchController = useRef<AbortController | null>(null);

  const fallback = fallbackLinks(filter, position);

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

  async function searchNearby(origin: Position, searchRadius = radius, requireOpen = openNow) {
    if (!MAPBOX_TOKEN) {
      setPosition(origin);
      setSearched(true);
      setSpots([]);
      setError('Mapbox is not configured in this build. Use a maps app search below; SJT does not send your location anywhere until you choose a provider.');
      return;
    }
    setLoading(true);
    setError('');
    setSearched(true);
    searchController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);
    const proximity = `${origin.lon},${origin.lat}`;
    const radiusDegrees = Math.max(0.0001, searchRadius / 111000);

    try {
      const responses = await Promise.all((['Smoothie', 'Juice', 'Tea'] as SpotType[]).map(async (type) => {
        const params = new URLSearchParams({
          q: SEARCH_TERMS[type],
          proximity,
          radius: String(radiusDegrees),
          limit: '10',
          types: 'poi',
          language: 'en',
          access_token: MAPBOX_TOKEN,
        });
        if (requireOpen) params.set('open_now', 'true');
        const response = await fetch(`https://api.mapbox.com/search/searchbox/v1/forward?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? 'Mapbox rejected this token. Check its URL restrictions and Search Box permissions.' : 'Mapbox search is temporarily unavailable. Use the maps fallback below or try again.');
        const payload = await response.json() as SearchPayload;
        return (payload.features || []).map((feature) => makeSpot(feature, type, origin, searchRadius, requireOpen));
      }));
      const unique = new Map<string, MapboxSpot>();
      responses.flat().forEach((spot) => { if (spot && !unique.has(spot.id)) unique.set(spot.id, spot); });
      const next = [...unique.values()].sort((left, right) => left.distance - right.distance);
      setPosition(origin);
      setSpots(next);
      setSelectedId(next[0]?.id || null);
    } catch (requestError) {
      if (searchController.current !== controller) return;
      setPosition(origin);
      setSpots([]);
      setError(requestError instanceof Error && requestError.name === 'AbortError' ? 'Mapbox search timed out. Try again or continue in another maps app.' : requestError instanceof Error ? requestError.message : 'Nearby places could not be loaded. Use a maps fallback or try again.');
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
      setError('Add a URL-restricted Mapbox public token to enable results inside SJT. You can still search in Google or Apple Maps below.');
      return;
    }
    if (!navigator.geolocation) {
      setError('Location access is not available in this browser. Search by town or postcode instead, or use another maps app below.');
      return;
    }
    setLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(async (result) => {
      preciseFound.current = true;
      const origin = { lat: result.coords.latitude, lon: result.coords.longitude };
      const found = await describeLocation(origin);
      setPlaceLabel(found.label ? `you (${found.label})` : 'your location');
      void searchNearby(origin, applyUnit(found.unit), openNow);
    }, (locationError) => {
      setLoading(false);
      // When the page asked on its own and the approximate map is already showing, say nothing.
      if (quiet) return;
      setError(locationError.code === locationError.PERMISSION_DENIED ? 'Location permission was denied. Search by town or postcode instead, allow location in your browser settings, or use another maps app.' : 'Your location could not be determined. Try again or use a maps fallback.');
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  // For readers who don't share their location: look up a typed town, city or
  // postcode with Mapbox, then search around it the same way.
  async function searchPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = placeQuery.trim();
    if (!query) return;
    if (!MAPBOX_TOKEN) {
      setError('Add a URL-restricted Mapbox public token to enable results inside SJT. You can still search in Google or Apple Maps below.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ q: query, limit: '1', types: 'postcode,place,locality,neighborhood,district', language: 'en', access_token: MAPBOX_TOKEN });
      const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`);
      if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? 'Mapbox rejected this token. Check its URL restrictions and Geocoding permissions.' : 'Place search is temporarily unavailable. Try again or use another maps app below.');
      const payload = await response.json() as { features?: { geometry?: { coordinates?: [number, number] }; properties?: CountryContext & { full_address?: string; name?: string } }[] };
      const place = payload.features?.[0];
      const coordinates = place?.geometry?.coordinates;
      if (!coordinates) {
        setLoading(false);
        setError(`We couldn’t find “${query}”. Try a town, city or postcode, or use another maps app below.`);
        return;
      }
      setPlaceLabel(place.properties?.full_address || place.properties?.name || query);
      await searchNearby({ lat: coordinates[1], lon: coordinates[0] }, applyUnit(unitForCountry(place.properties?.context?.country?.country_code)), openNow);
    } catch (placeError) {
      setLoading(false);
      setError(placeError instanceof Error ? placeError.message : 'Place search failed. Try again or use another maps app below.');
    }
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
      setPlaceLabel(found.label ? `your area (approximately ${found.label})` : 'your approximate area');
      await searchNearby(origin, applyUnit(found.unit), openNow);
    } catch {
      // No approximate area: the town or postcode search still works.
    }
  }

  // Show the map as soon as the page opens: first for the approximate area, then, if the
  // reader allows it (the browser asks first), right around them.
  useEffect(() => {
    if (autoLocated.current || !MAPBOX_TOKEN) return;
    autoLocated.current = true;
    void showApproximateArea();
    if (!navigator.geolocation) return;
    const start = () => useMyLocation(true);
    if (!navigator.permissions?.query) { start(); return; }
    navigator.permissions.query({ name: 'geolocation' }).then((status) => {
      if (status.state !== 'denied') start();
    }).catch(start);
    // Runs once on open; useMyLocation reads the current settings when it's called.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeFilter(next: SpotFilter) {
    setFilter(next);
    if (position) void searchNearby(position, radius, openNow);
  }

  const filteredSpots = spots.filter((spot) => filter === 'All' || spot.type === filter);
  const selectedSpot = filteredSpots.find((spot) => spot.id === selectedId) || filteredSpots[0];

  return <section className="nearby-section" id="nearby">
    <div className="nearby-heading"><div><p className="section-kicker">Q2 · OUT IN THE NEIGHBORHOOD</p><h2>Find a good sip nearby.</h2><p>Search local places by drink type, distance, and reported opening status.</p></div><div className="nearby-actions"><label className="radius-select">SEARCH RADIUS<select value={radius} onChange={(event) => { const next = Number(event.target.value); setRadius(next); if (position) void searchNearby(position, next, openNow); }}>{RADIUS_OPTIONS[unit].map((option) => <option key={option.meters} value={option.meters}>{option.label}</option>)}</select></label><button className="location-button" onClick={() => useMyLocation()} disabled={loading}>{loading ? 'Searching…' : position ? 'Refresh nearby' : 'Use my location'} <span>↗</span></button></div></div>
    <form className="place-search" onSubmit={searchPlace} role="search">
      <label htmlFor="place-search-input">Or search a town, city or postcode</label>
      <div><input id="place-search-input" value={placeQuery} onChange={(event) => setPlaceQuery(event.target.value)} placeholder="e.g. Brixton, SW1A 1AA, Lagos" autoComplete="address-level2" enterKeyHint="search" /><button type="submit" disabled={loading || !placeQuery.trim()}>Search</button></div>
    </form>
    {placeLabel && position && !error && <p className="place-search-current" role="status">Showing places near <strong>{placeLabel}</strong>.</p>}
    <div className="nearby-toolbar"><div className="spot-type-filters" role="group" aria-label="Filter nearby spots by type">{(['All', 'Smoothie', 'Juice', 'Tea'] as SpotFilter[]).map((item) => <button key={item} className={filter === item ? 'active' : ''} aria-pressed={filter === item} onClick={() => changeFilter(item)}>{item === 'All' ? 'Everything' : `${item}s`}</button>)}</div><label className="open-filter"><input type="checkbox" checked={openNow} onChange={(event) => { const next = event.target.checked; setOpenNow(next); if (position) void searchNearby(position, radius, next); }} />Open now only</label><span className="nearby-count">{filteredSpots.length} PLACES</span></div>
    {error && <div className="nearby-message" role="status"><p>{error}</p><div className="maps-fallback-links"><a href={fallback.google} target="_blank" rel="noreferrer">Search Google Maps ↗</a><a href={fallback.apple} target="_blank" rel="noreferrer">Search Apple Maps ↗</a></div></div>}
    {searched && !loading && !error && !filteredSpots.length && <div className="nearby-message"><p>No matching places found in this radius.</p><div className="maps-fallback-links"><a href={fallback.google} target="_blank" rel="noreferrer">Try Google Maps ↗</a><a href={fallback.apple} target="_blank" rel="noreferrer">Try Apple Maps ↗</a></div></div>}
    <div className="nearby-layout">
      <div className="nearby-map-area">
        {position && MAPBOX_TOKEN ? <><MapView token={MAPBOX_TOKEN} position={position} radius={radius} spots={filteredSpots} selectedId={selectedSpot?.id || null} onSelect={setSelectedId} onMapError={setMapError} />{mapError && <div className="map-failure" role="status"><p>{mapError}</p><div className="map-empty-fallbacks"><a href={fallback.google} target="_blank" rel="noreferrer">Google Maps ↗</a><a href={fallback.apple} target="_blank" rel="noreferrer">Apple Maps ↗</a></div></div>}</> : <div className="map-empty"><span className="map-crosshair">⌖</span><strong>{MAPBOX_TOKEN ? 'Your neighborhood, on the map.' : 'Choose a map to explore.'}</strong><p>{MAPBOX_TOKEN ? 'Share your location, or search a town or postcode above. SJT sends a location to Mapbox only when you search.' : 'Add a URL-restricted Mapbox public token for results in SJT, or search directly in another maps app.'}</p><button className="location-button" onClick={() => useMyLocation()} disabled={loading}>{loading ? 'Searching…' : 'Find nearby spots'} <span>↗</span></button><div className="map-empty-fallbacks"><a href={fallback.google} target="_blank" rel="noreferrer">Google Maps ↗</a><a href={fallback.apple} target="_blank" rel="noreferrer">Apple Maps ↗</a></div></div>}
      </div>
      <div className="spot-results" aria-live="polite">
        {filteredSpots.length ? filteredSpots.slice(0, 12).map((spot) => <button key={spot.id} className={`spot-card ${selectedSpot?.id === spot.id ? 'selected' : ''}`} onClick={() => setSelectedId(spot.id)}>
          <span className={`spot-type-mark ${spot.type.toLowerCase()}`}>{spot.type === 'Tea' ? 'T' : spot.type === 'Juice' ? 'J' : 'S'}</span><span className="spot-main"><strong>{spot.name}</strong><span>{spot.type} · {formatDistance(spot.distance, unit)}</span><small>{spot.address}</small></span><span className={`spot-open ${spot.openNow ? 'is-open' : 'unknown'}`}>{spot.openNow ? 'OPEN NOW' : spot.hoursListed ? 'HOURS LISTED' : 'HOURS N/A'}</span>
        </button>) : <div className="spot-list-empty"><span>{loading ? '…' : searched ? '—' : '01'}</span><p>{loading ? 'Looking around your area…' : searched ? 'Nearby results will appear here.' : 'Search nearby or use a maps app fallback.'}</p></div>}
        {selectedSpot && <article className="spot-detail"><p className="section-kicker">MAPBOX PLACE RESULT</p><h3>{selectedSpot.name}</h3><div className="spot-detail-grid"><span>TYPE<strong>{selectedSpot.type}</strong></span><span>RATING<strong>{selectedSpot.rating || 'Not listed'}</strong></span><span>HOURS<strong>{selectedSpot.hoursListed ? 'Available in provider listing' : 'Not listed'}</strong></span><span>ADDRESS<strong>{selectedSpot.address}</strong></span></div><div className="spot-links">{selectedSpot.website && <a href={selectedSpot.website} target="_blank" rel="noreferrer">Website ↗</a>}<a href={`https://www.google.com/maps/dir/?api=1&destination=${selectedSpot.lat},${selectedSpot.lon}&travelmode=walking`} target="_blank" rel="noreferrer">Directions ↗</a><a href={`https://maps.apple.com/?daddr=${selectedSpot.lat},${selectedSpot.lon}&dirflg=w`} target="_blank" rel="noreferrer">Apple Maps ↗</a></div><small>Place results are temporary Mapbox Search data. Verify hours and details with the business.</small></article>}
      </div>
    </div>
    <p className="nearby-source">Map and search data © Mapbox. Search results are used transiently and are not saved to SJT accounts or databases.</p>
  </section>;
}