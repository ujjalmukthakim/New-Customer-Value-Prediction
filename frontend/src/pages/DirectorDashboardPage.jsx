import { useEffect, useState } from "react";

import { ErrorState, LoadingState } from "../components/common/DataState";
import DashboardLayout from "../layouts/DashboardLayout";
import { createProduct, getDirectorReport, getInventory } from "../services/authService";
import { createBranch } from "../services/authService";
import Button from "../components/common/Button";
import GoogleMapLocationPicker from "../components/common/GoogleMapLocationPicker";
import { getErrorMessage } from "../utils/errorMessage";
import { formatTaka } from "../utils/currency";

export default function DirectorDashboardPage() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [inventory, setInventory] = useState([]);
  const [notice, setNotice] = useState("");
  const [productForm, setProductForm] = useState({ name: "", sku: "", image_url: "" });
  const emptyBranch = { name: "", address: "", city: "", country: "", latitude: null, longitude: null };
  const [branchForm, setBranchForm] = useState(emptyBranch);

  useEffect(() => {
    Promise.all([getDirectorReport(), getInventory()])
      .then(([data, stock]) => { setReport(data); setInventory(stock); })
      .catch((requestError) => setError(getErrorMessage(requestError)));
  }, []);

  async function addProduct(event) { event.preventDefault(); setError(""); setNotice(""); try { await createProduct(productForm); setProductForm({ name: "", sku: "", image_url: "" }); setNotice("Product added to the global catalog."); } catch (e) { setError(getErrorMessage(e)); } }
  async function addBranch(event) { event.preventDefault(); setError(""); setNotice(""); try { await createBranch(branchForm); setBranchForm(emptyBranch); setNotice("Branch created."); setReport(await getDirectorReport()); } catch (e) { setError(getErrorMessage(e)); } }
  function useOpportunity(market) { setBranchForm({ name: market.city ? `${market.city} Branch` : "New Branch", address: [market.city,market.country].filter(Boolean).join(", "), city: market.city, country: market.country, latitude: market.latitude, longitude: market.longitude }); document.getElementById("new-branch")?.scrollIntoView({ behavior: "smooth" }); }

  return (
    <DashboardLayout>
      <h2>Director dashboard</h2>
      {notice && <div className="alert alert-success">{notice}</div>}

      {error ? (
        <ErrorState message={error} />
      ) : !report ? (
        <LoadingState />
      ) : (
        <>
          <section className="panel">
            <h3>Today across all branches</h3>
            <div className="stat-grid">
              <div>
                <span>Total daily profit</span>
                <strong>{formatTaka(report.total_daily_profit)}</strong>
              </div>
              <div>
                <span>Report date</span>
                <strong>{report.date}</strong>
              </div>
            </div>
          </section>

          <section className="panel" id="insights"><div className="section-title"><div><p className="eyebrow">NETWORK INTELLIGENCE</p><h3>Branch performance</h3></div><span className="muted-copy">Use demand and sales to evaluate new locations</span></div><div className="table-wrap"><table><thead><tr><th>Branch / market</th><th>Orders</th><th>Revenue</th><th>Today profit</th></tr></thead><tbody>{report.branch_performance.map((b) => <tr key={b.branch_id}><td><strong>{b.branch_name}</strong><br/><span className="muted-copy">{[b.city,b.country].filter(Boolean).join(", ") || "Location not set"}</span></td><td>{b.orders}</td><td>{formatTaka(b.revenue)}</td><td>{formatTaka(report.branches.find((x) => x.branch_id === b.branch_id)?.daily_profit || 0)}</td></tr>)}</tbody></table></div></section>
          <section className="panel"><div className="section-title"><div><p className="eyebrow">CUSTOMER ORIGINS</p><h3>Order demand and branch opportunities</h3><p className="muted-copy">Recommendations use approximate areas from order addresses, recorded order counts, revenue, and distance to existing branches.</p></div><span className="pill">{report.customer_markets.reduce((sum,market)=>sum+market.customer_count,0)} customers with mapped orders</span></div>
            <div className="market-summary"><span className="pill">{report.customer_markets.length} demand areas</span><span className="pill">{report.unmapped_customer_count} customers without mapped order locations</span></div>
            <div className="market-intelligence"><div><h4>Branch opportunities</h4>{report.branch_recommendations.length ? <div className="opportunity-list">{report.branch_recommendations.map((market,index)=><article className="opportunity-card" key={`${market.latitude}-${market.longitude}`}><p className="eyebrow">DEMAND SCORE {market.demand_score}/100 · OPPORTUNITY {index+1}</p><h4>{market.city}{market.country ? `, ${market.country}` : ""}</h4><p>{market.customer_count} customers · {market.order_count} orders · {formatTaka(market.revenue)} recorded revenue</p><p>{market.nearest_branch ? `${market.nearest_branch_distance_km} km from ${market.nearest_branch}` : "No nearby geocoded branch"}</p><p className="muted-copy">{market.recommendation}</p><button type="button" onClick={()=>useOpportunity(market)}>Use this area for a branch →</button></article>)}</div> : <p className="muted-copy">No area currently meets the opportunity threshold. Recommendations need mapped order locations from at least two customers and at least 5 km distance from the nearest mapped branch.</p>}</div>
              {report.customer_markets.length ? (() => { const mapMarket=report.branch_recommendations[0] || report.customer_markets[0]; return <iframe className="market-map" title="Google Map of customer demand area" src={`https://maps.google.com/maps?q=${encodeURIComponent(`${mapMarket.latitude},${mapMarket.longitude}`)}&z=11&output=embed`} loading="lazy" />; })() : <div className="market-map-empty">Customer markets will appear on the map after customers save a location.</div>}
            </div>
            {report.customer_markets.length>0 && <div className="table-wrap market-table"><table><thead><tr><th>Customer area</th><th>Customers</th><th>Orders</th><th>Lifetime spend</th><th>Nearest branch</th></tr></thead><tbody>{report.customer_markets.map((market,index)=><tr key={`${market.latitude}-${market.longitude}`}><td><strong>{market.city}</strong>{market.country ? `, ${market.country}` : ""}<br/><span className="muted-copy">Area {index+1} · {market.latitude}, {market.longitude}</span></td><td>{market.customer_count}</td><td>{market.order_count}</td><td>{formatTaka(market.revenue)}</td><td>{market.nearest_branch ? `${market.nearest_branch} · ${market.nearest_branch_distance_km} km` : "Not mapped"}</td></tr>)}</tbody></table></div>}
          </section>
          <section className="panel"><div className="section-title"><div><p className="eyebrow">CUSTOMER VALUE MODEL</p><h3>Most valuable customers</h3><p className="muted-copy">An explainable score uses lifetime purchase spend (up to 50 points), repeat orders (up to 30), and recency (up to 20). It is a prioritization aid, not a prediction of future behavior.</p></div></div>
            {report.top_customers.length ? <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Value score</th><th>Spend</th><th>Orders</th><th>Last purchase</th><th>Score breakdown (spend / repeat / recency)</th></tr></thead><tbody>{report.top_customers.map((customer)=> <tr key={customer.customer_id}><td><strong>{customer.name}</strong><br/><span className="muted-copy">{[customer.city,customer.country].filter(Boolean).join(", ")}</span></td><td><strong>{customer.value_score}/100</strong></td><td>{formatTaka(customer.lifetime_spend)}</td><td>{customer.order_count}</td><td>{customer.days_since_last_order === null ? "No purchases" : `${customer.days_since_last_order} days ago`}</td><td>{customer.score_factors.spend} / {customer.score_factors.repeat_orders} / {customer.score_factors.recency}</td></tr>)}</tbody></table></div> : <p className="muted-copy">Customer purchase data will appear here after sales are recorded.</p>}
          </section>
          <section className="panel"><h3>Low stock watchlist</h3>{report.low_stock.length ? <div className="table-wrap"><table><thead><tr><th>Branch</th><th>Product</th><th>On hand</th><th>Reorder at</th></tr></thead><tbody>{report.low_stock.map((item, i) => <tr key={`${item.branch__name}-${item.product__name}-${i}`}><td>{item.branch__name}</td><td>{item.product__name}</td><td>{item.quantity}</td><td>{item.reorder_level}</td></tr>)}</tbody></table></div> : <p className="muted-copy">All branches are above their reorder thresholds.</p>}</section>
          <section className="panel"><h3>Global product catalog</h3><form className="form" onSubmit={addProduct}><div className="form-grid"><label className="field"><span>Product name</span><input required value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}/></label><label className="field"><span>SKU</span><input required value={productForm.sku} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}/></label></div><label className="field"><span>Product image URL</span><input type="url" placeholder="https://…" value={productForm.image_url} onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })}/></label><Button>Add product</Button></form><p className="muted-copy">Current network inventory: {inventory.length} product and branch combinations.</p></section>
          <section className="panel" id="new-branch"><h3>Open a branch</h3><p className="muted-copy">Start from a customer demand area or choose a point on the map.</p><form className="form" onSubmit={addBranch}><div className="form-grid"><label className="field"><span>Branch name</span><input required value={branchForm.name} onChange={(e)=>setBranchForm({...branchForm,name:e.target.value})}/></label><label className="field"><span>City</span><input required value={branchForm.city} onChange={(e)=>setBranchForm({...branchForm,city:e.target.value})}/></label><label className="field"><span>Country</span><input required value={branchForm.country} onChange={(e)=>setBranchForm({...branchForm,country:e.target.value})}/></label></div><GoogleMapLocationPicker value={branchForm} onChange={(location)=>setBranchForm((current)=>({...current,...location}))}/><Button>Create branch</Button></form></section>

          <section className="panel">
            <h3>Branch profit</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Branch</th>
                    <th>Daily profit</th>
                  </tr>
                </thead>
                <tbody>
                  {report.branches.map((branch) => (
                    <tr key={branch.branch_id}>
                      <td>{branch.branch_name}</td>
                      <td>{formatTaka(branch.daily_profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <h3>Top products today</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Quantity sold</th>
                  </tr>
                </thead>
                <tbody>
                  {report.top_products.length > 0 ? (
                    report.top_products.map((product) => (
                      <tr key={product.product_id}>
                        <td>{product.name}</td>
                        <td>{product.quantity_sold}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="2">No product sales today.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
