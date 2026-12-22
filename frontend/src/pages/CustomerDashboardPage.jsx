import { useEffect, useState } from "react";
import DashboardLayout from "../layouts/DashboardLayout";
import GoogleMapLocationPicker from "../components/common/GoogleMapLocationPicker";
import { getMyCustomerProfile, getProducts, getStoreLocations, placeOrder, updateMyCustomerLocation } from "../services/authService";
import { getErrorMessage } from "../utils/errorMessage";
import { ErrorState, LoadingState } from "../components/common/DataState";
import Button from "../components/common/Button";
import { formatTaka } from "../utils/currency";

const money = formatTaka;
const rankFloor = { Bronze: 0, Silver: 10000, Gold: 50000, Platinum: 100000 };
const rankNext = { Bronze: 10000, Silver: 50000, Gold: 100000, Platinum: 100000 };

export default function CustomerDashboardPage() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({});
  const [notice, setNotice] = useState("");
  const [locations, setLocations] = useState([]);
  const [branchId, setBranchId] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [location, setLocation] = useState({ address: "", city: "", country: "", latitude: null, longitude: null });

  useEffect(() => {
    Promise.all([getMyCustomerProfile(), getStoreLocations()]).then(async ([customer, stores]) => {
      setProfile(customer);
      setLocation({ address: customer.address || "", city: customer.city || "", country: customer.country || "", latitude: customer.latitude, longitude: customer.longitude });
      setLocations(stores);
      const chosen = stores[0]?.id || "";
      setBranchId(String(chosen));
      setProducts(await getProducts(chosen));
    }).catch((requestError) => setError(getErrorMessage(requestError)));
  }, []);

  async function changeBranch(value) {
    setBranchId(value);
    setCart({});
    setError("");
    try { setProducts(await getProducts(value)); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  }

  async function saveLocation(event) {
    event.preventDefault();
    setError(""); setNotice(""); setSavingLocation(true);
    try {
      const customer = await updateMyCustomerLocation(location);
      setProfile(customer);
      setLocation({ address: customer.address || "", city: customer.city || "", country: customer.country || "", latitude: customer.latitude, longitude: customer.longitude });
      setNotice("Your main address has been saved to your profile.");
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setSavingLocation(false); }
  }

  async function checkout() {
    setError(""); setNotice(""); setCheckingOut(true);
    try {
      const order = await placeOrder({ branch: branchId ? Number(branchId) : undefined, address: location.address, city: location.city, country: location.country, latitude: location.latitude, longitude: location.longitude, items: Object.entries(cart).filter(([, quantity]) => quantity > 0).map(([product, quantity]) => ({ product: Number(product), quantity: Number(quantity) })) });
      setNotice(`Order #${order.id} placed. Fulfilled by ${order.branch}. Total ${money(order.total)}.`);
      setCart({}); setProfile(await getMyCustomerProfile());
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setCheckingOut(false); }
  }

  if (!profile && !error) return <DashboardLayout><LoadingState /></DashboardLayout>;
  if (error && !profile) return <DashboardLayout><ErrorState message={error} /></DashboardLayout>;

  const spend = Number(profile.lifetime_spend || 0);
  const floor = rankFloor[profile.rank] || 0;
  const next = rankNext[profile.rank] || floor;
  const progress = profile.rank === "Platinum" ? 100 : Math.min(100, Math.max(0, ((spend - floor) / (next - floor)) * 100));
  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + Number(quantity || 0), 0);

  return <DashboardLayout>
    <div className="customer-page-heading"><div><p className="eyebrow">YOUR ACCOUNT</p><h2>Welcome back, {profile.first_name}</h2><p className="muted-copy">Your collection, purchases, and membership in one place.</p></div><span className={`rank-badge rank-${profile.rank.toLowerCase()}`}>{profile.rank} member</span></div>
    {notice && <div className="alert alert-success">{notice}</div>}
    {error && <ErrorState message={error} />}

    <section className="customer-overview-grid" id="profile">
      <article className={`rank-card rank-card-${profile.rank.toLowerCase()}`}>
        <p className="eyebrow">VALUE CUSTOMER REWARDS</p><span className={`rank-badge rank-${profile.rank.toLowerCase()}`}>{profile.rank} tier</span>
        <h3>{profile.rank === "Platinum" ? "You’ve reached our highest tier." : `${money(Math.max(0, next - spend))} to your next tier`}</h3>
        <p>Every purchase adds to your lifetime value and brings you closer to the next reward level.</p>
        <div className="rank-progress"><span style={{ width: `${progress}%` }} /></div>
        <div className="rank-progress-labels"><span>{profile.rank}</span><span>{profile.rank === "Platinum" ? "Top tier" : ({ Bronze: "Silver", Silver: "Gold", Gold: "Platinum" }[profile.rank])}</span></div>
      </article>
      <article className="customer-stats-card"><p className="eyebrow">MEMBER PROFILE</p><h3>{profile.first_name} {profile.last_name}</h3><dl className="customer-detail-list"><div><dt>Email</dt><dd>{profile.email}</dd></div><div><dt>Phone</dt><dd>{profile.phone_number || "Not provided"}</dd></div><div><dt>Lifetime purchases</dt><dd>{money(spend)}</dd></div><div><dt>Orders</dt><dd>{profile.sales.length}</dd></div></dl></article>
    </section>

    <section className="panel location-panel" id="main-address"><div className="section-title"><div><p className="eyebrow">PERSONAL DETAILS</p><h3>Your main address</h3><p className="muted-copy">Set your home area on Google Maps to help us understand where customers shop from.</p></div><span className={location.latitude && location.longitude ? "status-good" : "status-low"}>{location.latitude && location.longitude ? "Map location saved" : "Address not set"}</span></div>
      <form className="form" onSubmit={saveLocation}><GoogleMapLocationPicker value={location} onChange={setLocation} /><p className="muted-copy">This location is also used as the default location for your orders and to calculate approximate customer demand areas.</p><Button disabled={savingLocation || !location.address.trim()}>{savingLocation ? "Saving address…" : "Save main address"}</Button></form>
    </section>

    <section className="panel" id="shop"><div className="section-title"><div><p className="eyebrow">THE COLLECTION</p><h3>Shop the catalog</h3><p className="muted-copy">Browse products available at a store near you.</p></div><div className="shop-controls"><label className="field"><span>Fulfilled by</span><select value={branchId} onChange={(event) => changeBranch(event.target.value)}><option value="">All available stores</option>{locations.map((store) => <option key={store.id} value={store.id}>{store.name} · {[store.city, store.country].filter(Boolean).join(", ")}</option>)}</select></label><span className="muted-copy">{cartCount} items in bag</span></div></div>
      {products.length === 0 ? <p className="muted-copy">No products are currently available at this store.</p> : <div className="product-grid">{products.map((product, index) => <article className="product-card" key={product.id}><div className={`product-art art-${index % 5}`}>{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} /> : <span aria-label={`${product.name} product illustration`}>{product.name.slice(0, 1)}</span>}</div><p className="eyebrow">VALUE CUSTOMER · {product.sku}</p><h4>{product.name}</h4><div className="product-card-footer"><strong>{product.price ? money(product.price) : "Unavailable"}</strong>{product.stock > 0 ? <button aria-label={`Add ${product.name} to bag`} className="icon-button" onClick={() => setCart((current) => ({ ...current, [product.id]: Math.min(product.stock, (current[product.id] || 0) + 1) }))}>＋</button> : <span className="status-low">Sold out</span>}</div><p className="stock-copy">{product.stock > 0 ? `${product.stock} available at this store` : "Currently unavailable"}</p>{cart[product.id] ? <div className="quantity-control"><button aria-label="Remove one" onClick={() => setCart((current) => ({ ...current, [product.id]: Math.max(0, (current[product.id] || 0) - 1) }))}>−</button><span>{cart[product.id]}</span><button aria-label="Add one" disabled={cart[product.id] >= product.stock} onClick={() => setCart((current) => ({ ...current, [product.id]: Math.min(product.stock, current[product.id] + 1) }))}>＋</button></div> : null}</article>)}</div>}
      <button className="button button-primary checkout-button" disabled={checkingOut || !cartCount} onClick={checkout}>{checkingOut ? "Placing order…" : `Place order · ${cartCount} items`}</button>
    </section>

    <section className="panel" id="purchase-history"><div className="section-title"><div><p className="eyebrow">YOUR ACTIVITY</p><h3>Purchase history</h3></div><span className="pill">{profile.sales.length} orders</span></div>
      {profile.sales.length === 0 ? <p className="muted-copy">Your completed purchases will appear here.</p> : <div className="table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Total</th></tr></thead><tbody>{profile.sales.map((sale) => <tr key={sale.id}><td>#{sale.id}</td><td>{new Date(sale.created_at).toLocaleString()}</td><td>{money(sale.total)}</td></tr>)}</tbody></table></div>}
    </section>
  </DashboardLayout>;
}
