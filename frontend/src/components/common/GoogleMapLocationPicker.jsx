import { useEffect, useRef, useState } from "react";

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const DEFAULT_CENTER = { lat: 23.8103, lng: 90.4125 };

function loadGoogleMaps() {
  if (window.google?.maps?.places) return Promise.resolve(window.google.maps);
  if (window.valueCustomerMapsPromise) return window.valueCustomerMapsPromise;
  window.valueCustomerMapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(MAPS_KEY)}&loading=async&v=weekly`;
    script.async = true;
    script.onload = () => window.google?.maps ? resolve(window.google.maps) : reject(new Error("Google Maps did not load."));
    script.onerror = () => reject(new Error("Google Maps could not load. Check the Maps JavaScript API key and enabled APIs."));
    document.head.appendChild(script);
  });
  return window.valueCustomerMapsPromise;
}

function locationFromComponents(components = []) {
  const get = (...types) => components.find((item) => types.some((type) => item.types.includes(type)))?.long_name || "";
  return {
    city: get("locality", "postal_town", "administrative_area_level_2", "sublocality_level_1"),
    country: get("country"),
  };
}

export default function GoogleMapLocationPicker({ value, onChange }) {
  const mapElement = useRef(null);
  const searchContainer = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const autocompleteRef = useRef(null);
  const latestValue = useRef(value);
  const changeRef = useRef(onChange);
  const [mapError, setMapError] = useState("");

  useEffect(() => { latestValue.current = value; }, [value]);
  useEffect(() => { changeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !value.latitude || !value.longitude || !window.google?.maps) return;
    const point = { lat: Number(value.latitude), lng: Number(value.longitude) };
    markerRef.current.setPosition(point);
    mapRef.current.setCenter(point);
    mapRef.current.setZoom(15);
  }, [value.latitude, value.longitude]);

  useEffect(() => {
    if (!MAPS_KEY || !mapElement.current) return undefined;
    let mapListener;
    let placeListener;
    let markerListener;
    let geocoder;
    loadGoogleMaps().then((maps) => {
      return Promise.all([maps.importLibrary("maps"), maps.importLibrary("geocoding"), maps.importLibrary("places")]);
    }).then(([mapLibrary, geocodingLibrary, placesLibrary]) => {
      if (!mapElement.current) return;
      const current = latestValue.current;
      const center = current.latitude && current.longitude
        ? { lat: Number(current.latitude), lng: Number(current.longitude) }
        : DEFAULT_CENTER;
      const map = new mapLibrary.Map(mapElement.current, { center, zoom: current.latitude ? 15 : 11, mapTypeControl: false, streetViewControl: false, fullscreenControl: true });
      const marker = new mapLibrary.Marker({ map, position: current.latitude ? center : undefined, draggable: true });
      mapRef.current = map;
      markerRef.current = marker;
      geocoder = new geocodingLibrary.Geocoder();

      const choosePoint = (point) => {
        const latitude = Number(point.lat().toFixed(6));
        const longitude = Number(point.lng().toFixed(6));
        marker.setPosition(point);
        map.panTo(point);
        geocoder.geocode({ location: point }, (results, status) => {
          const first = status === "OK" ? results?.[0] : null;
          changeRef.current({
            ...latestValue.current,
            ...(first ? locationFromComponents(first.address_components) : {}),
            address: first?.formatted_address || `${latitude}, ${longitude}`,
            latitude,
            longitude,
          });
        });
      };
      mapListener = map.addListener("click", (event) => choosePoint(event.latLng));
      markerListener = marker.addListener("dragend", (event) => choosePoint(event.latLng));

      if (searchContainer.current) {
        const autocomplete = new placesLibrary.PlaceAutocompleteElement();
        autocomplete.placeholder = "Search your home or neighborhood";
        autocomplete.style.width = "100%";
        const onPlaceSelected = async ({ placePrediction }) => {
          const place = placePrediction.toPlace();
          await place.fetchFields({ fields: ["formattedAddress", "location"] });
          if (!place.location) return;
          const point = place.location;
          marker.setPosition(point);
          map.setCenter(point);
          map.setZoom(15);
          changeRef.current({ ...latestValue.current, address: place.formattedAddress || "", latitude: Number(point.lat().toFixed(6)), longitude: Number(point.lng().toFixed(6)) });
          geocoder.geocode({ location: point }, (results, status) => {
            if (status === "OK" && results?.[0]) changeRef.current({ ...latestValue.current, ...locationFromComponents(results[0].address_components), address: place.formattedAddress || results[0].formatted_address, latitude: Number(point.lat().toFixed(6)), longitude: Number(point.lng().toFixed(6)) });
          });
        };
        autocomplete.addEventListener("gmp-select", onPlaceSelected);
        placeListener = () => autocomplete.removeEventListener("gmp-select", onPlaceSelected);
        autocompleteRef.current = autocomplete;
        searchContainer.current.replaceChildren(autocomplete);
      }
    }).catch((error) => setMapError(error.message));

    return () => {
      mapListener?.remove();
      markerListener?.remove();
      placeListener?.();
      mapRef.current = null;
      markerRef.current = null;
      autocompleteRef.current = null;
    };
  }, []);

  function locateMe() {
    if (!navigator.geolocation) {
      setMapError("Location access is not available in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const point = { lat: coords.latitude, lng: coords.longitude };
      if (mapRef.current && window.google?.maps) {
        const mapsPoint = new window.google.maps.LatLng(point.lat, point.lng);
        mapRef.current.setCenter(mapsPoint);
        mapRef.current.setZoom(15);
        window.google.maps.event.trigger(mapRef.current, "click", { latLng: mapsPoint });
      } else {
        changeRef.current({ ...latestValue.current, address: `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`, city: "", country: "", latitude: Number(point.lat.toFixed(6)), longitude: Number(point.lng.toFixed(6)) });
      }
      setMapError("");
    }, () => setMapError("Could not read your location. Check browser location permission."), { enableHighAccuracy: true, timeout: 10000 });
  }

  const query = value.latitude && value.longitude ? `${value.latitude},${value.longitude}` : value.address || "Dhaka, Bangladesh";

  return <div className="map-picker">
    <div className="map-picker-heading"><div><strong>Set your main address</strong><p>Search an address or select a point on the map.</p></div><button type="button" className="button button-secondary map-location-button" onClick={locateMe}>◎　Use my location</button></div>
    {MAPS_KEY ? <><div className="field"><span>Address search</span><div ref={searchContainer} className="google-place-search" />{value.address && <small className="selected-address">Selected address: {value.address}</small>}</div><div ref={mapElement} className="google-map-canvas" role="application" aria-label="Google map location picker" /></> : <>
      <label className="field"><span>Address</span><input value={value.address || ""} placeholder="Search your home or neighborhood" onChange={(event) => changeRef.current({ ...latestValue.current, address: event.target.value })} autoComplete="street-address" /></label>
      <iframe className="google-map-preview" title="Google Maps address preview" src={`https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=14&output=embed`} loading="lazy" />
      <a className="maps-external-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`} target="_blank" rel="noreferrer">Open this area in Google Maps ↗</a>
      <p className="map-key-hint">For pin selection and address autocomplete, add a Google Maps API key as <code>VITE_GOOGLE_MAPS_API_KEY</code>. You can still save an address and device location here.</p>
      <div className="form-grid map-coordinate-fields">
        <label className="field"><span>City</span><input value={value.city || ""} onChange={(event) => changeRef.current({ ...latestValue.current, city: event.target.value })} /></label>
        <label className="field"><span>Country</span><input value={value.country || ""} onChange={(event) => changeRef.current({ ...latestValue.current, country: event.target.value })} /></label>
        <label className="field"><span>Latitude</span><input type="number" step="any" value={value.latitude ?? ""} onChange={(event) => changeRef.current({ ...latestValue.current, latitude: event.target.value || null })} /></label>
        <label className="field"><span>Longitude</span><input type="number" step="any" value={value.longitude ?? ""} onChange={(event) => changeRef.current({ ...latestValue.current, longitude: event.target.value || null })} /></label>
      </div>
    </>}
    {mapError && <div className="alert alert-error map-error">{mapError}</div>}
    {value.latitude && value.longitude && <p className="map-selected">✓ Location saved at {Number(value.latitude).toFixed(5)}, {Number(value.longitude).toFixed(5)}</p>}
  </div>;
}
