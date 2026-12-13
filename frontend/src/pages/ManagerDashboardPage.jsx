import { useEffect, useState } from "react";

import Button from "../components/common/Button";
import { ErrorState, LoadingState } from "../components/common/DataState";
import { useAuth } from "../hooks/useAuth";
import DashboardLayout from "../layouts/DashboardLayout";
import {
  getBranches,
  getManagerReport,
  getProducts,
  updateBranchProductPrice,
  getInventory,
  adjustInventory,
  setupBranchProduct,
} from "../services/authService";
import { getErrorMessage } from "../utils/errorMessage";
import { formatTaka } from "../utils/currency";

const initialBranchForm = { name: "", address: "" };

export default function ManagerDashboardPage() {
  const { user } = useAuth();
  const [report, setReport] = useState(null);
  const [branches, setBranches] = useState([]);
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState("");
  const [buying, setBuying] = useState("");
  const [selling, setSelling] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [inventory, setInventory] = useState([]);
  const [stockForm, setStockForm] = useState({ product: "", quantity: "", reorder_level: "5", buying_price: "", selling_price: "" });
  const [adjustForm, setAdjustForm] = useState({ product: "", quantity_change: "", reason: "adjustment", note: "" });

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [managerReport, branchRows, productRows, inventoryRows] = await Promise.all([
          getManagerReport(),
          getBranches(),
          getProducts(),
          getInventory(),
        ]);

        setReport(managerReport);
        setBranches(branchRows);
        setProducts(productRows);
        setInventory(inventoryRows);
      } catch (loadError) {
        setError(getErrorMessage(loadError));
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  async function savePrice(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    try {
      await updateBranchProductPrice(user.brance, productId, {
        buying_price: buying,
        selling_price: selling,
      });
      setNotice("Branch prices updated.");
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    }
  }

  async function setupStock(event) {
    event.preventDefault(); setError(""); setNotice("");
    try { await setupBranchProduct(user.brance, { ...stockForm, product: Number(stockForm.product), quantity: Number(stockForm.quantity), reorder_level: Number(stockForm.reorder_level) }); setNotice("Branch catalog and stock saved."); setStockForm({ product: "", quantity: "", reorder_level: "5", buying_price: "", selling_price: "" }); setInventory(await getInventory()); }
    catch (e) { setError(getErrorMessage(e)); }
  }

  async function adjustStock(event) {
    event.preventDefault(); setError(""); setNotice("");
    try { await adjustInventory({ ...adjustForm, product: Number(adjustForm.product), quantity_change: Number(adjustForm.quantity_change) }); setNotice("Stock adjustment recorded in the movement history."); setInventory(await getInventory()); }
    catch (e) { setError(getErrorMessage(e)); }
  }

  return (
    <DashboardLayout>
      <h2>Manager dashboard</h2>

      {error && <ErrorState message={error} />}
      {notice && <div className="alert alert-success">{notice}</div>}

      {loading ? (
        <LoadingState />
      ) : (
        <>
          {report && (
            <section className="panel">
              <h3>Today at your branch</h3>
              <div className="stat-grid">
                <div>
                  <span>Daily profit</span>
                  <strong>{formatTaka(report.daily_profit)}</strong>
                </div>
                <div>
                  <span>Sales</span>
                  <strong>{report.sales_count}</strong>
                </div>
              </div>
              <p className="muted-copy">
                Date: {report.date} · Branch #{report.branch_id}
              </p>
            </section>
          )}

          <section className="panel">
            <h3>Update a product price</h3>
            <form className="form" onSubmit={savePrice}>
              <label className="field">
                <span>Product</span>
                <select
                  required
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                >
                  <option value="">Choose product</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.sku})
                    </option>
                  ))}
                </select>
              </label>

              <div className="form-grid">
                <label className="field">
                  <span>Buying price</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={buying}
                    onChange={(event) => setBuying(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Selling price</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={selling}
                    onChange={(event) => setSelling(event.target.value)}
                  />
                </label>
              </div>

              <Button>Save prices</Button>
            </form>
          </section>

          <section className="panel">
            <h3>Branches visible to your account</h3>
            {branches.length > 0 ? (
              <ul className="simple-list">
                {branches.map((branch) => (
                  <li key={branch.id}>
                    <strong>{branch.name}</strong> · #{branch.id} {branch.address}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-copy">No branch returned for your account.</p>
            )}

          </section>

          <section className="panel"><div className="section-title"><div><p className="eyebrow">BRANCH OPERATIONS</p><h3>Inventory & availability</h3></div><span className="pill">{inventory.length} SKUs</span></div>
            <div className="table-wrap"><table><thead><tr><th>Product</th><th>SKU</th><th>On hand</th><th>Reorder at</th><th>Price</th><th>Status</th></tr></thead><tbody>{inventory.map((row) => <tr key={row.id}><td>{row.product}</td><td>{row.sku}</td><td><strong>{row.quantity}</strong></td><td>{row.reorder_level}</td><td>{formatTaka(row.selling_price)}</td><td><span className={row.quantity <= row.reorder_level ? "status-low" : "status-good"}>{row.quantity <= row.reorder_level ? "Restock" : "In stock"}</span></td></tr>)}</tbody></table></div>
          </section>
          <section className="panel"><h3>Set up product at this branch</h3><form className="form" onSubmit={setupStock}><label className="field"><span>Product</span><select required value={stockForm.product} onChange={(e) => setStockForm({ ...stockForm, product: e.target.value })}><option value="">Choose product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}</select></label><div className="form-grid">{[["quantity","Opening stock"],["reorder_level","Low stock threshold"],["buying_price","Buying price"],["selling_price","Selling price"]].map(([key,label]) => <label className="field" key={key}><span>{label}</span><input type="number" min="0" step={key.includes("price") ? "0.01" : "1"} required value={stockForm[key]} onChange={(e) => setStockForm({ ...stockForm, [key]: e.target.value })} /></label>)}</div><Button>Save branch stock</Button></form></section>
          <section className="panel"><h3>Manual stock movement</h3><form className="form" onSubmit={adjustStock}><div className="form-grid"><label className="field"><span>Product</span><select required value={adjustForm.product} onChange={(e) => setAdjustForm({ ...adjustForm, product: e.target.value })}><option value="">Choose product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="field"><span>Quantity change (+/-)</span><input type="number" required value={adjustForm.quantity_change} onChange={(e) => setAdjustForm({ ...adjustForm, quantity_change: e.target.value })} /></label></div><div className="form-grid"><label className="field"><span>Reason</span><select value={adjustForm.reason} onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}><option value="adjustment">Count correction</option><option value="restock">Restock received</option></select></label><label className="field"><span>Note</span><input value={adjustForm.note} onChange={(e) => setAdjustForm({ ...adjustForm, note: e.target.value })} /></label></div><Button variant="secondary">Record movement</Button></form></section>
        </>
      )}
    </DashboardLayout>
  );
}
