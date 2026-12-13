import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../layouts/DashboardLayout";
import Button from "../components/common/Button";
import { ErrorState, LoadingState } from "../components/common/DataState";
import { createCustomer, createSale, getCustomers, getProducts } from "../services/authService";
import { getErrorMessage } from "../utils/errorMessage";
import { formatTaka } from "../utils/currency";

const initialCustomer = { email: "", password: "", first_name: "", last_name: "", phone_number: "", address: "", brance: "" };
const valueClass = (rank = "") => `customer-value-${String(rank).toLowerCase() || "unknown"}`;

export default function EmployeeDashboardPage() {
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [customerForm, setCustomerForm] = useState(initialCustomer);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const canSell = useMemo(() => customers.length && products.length, [customers, products]);

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [customerRows, productRows] = await Promise.all([
        getCustomers(),
        getProducts(),
      ]);
      setCustomers(customerRows);
      setProducts(productRows);
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function submitCustomer(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const created = await createCustomer({ ...customerForm, brance: Number(customerForm.brance) });
      setCustomers((rows) => [...rows, created]);
      setCustomerId(String(created.id));
      setCustomerForm(initialCustomer);
      setNotice("Customer created.");
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function submitSale(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const sale = await createSale({
        customer: Number(customerId),
        items: [{ product: Number(productId), quantity: Number(quantity) }],
      });
      setNotice(`Sale #${sale.id} recorded. Total: ${formatTaka(sale.total)}.`);
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout>
    <h2>Employee workspace</h2>
    {error && <ErrorState message={error} />}
    {notice && <div className="alert alert-success">{notice}</div>}
    {loading ? <LoadingState /> : <>
      <section className="panel"><h3>Record a sale</h3>
        {!canSell ? <p className="muted-copy">A customer and an active product are required before recording a sale.</p> : <form className="form" onSubmit={submitSale}>
          <label className="field">
            <span>Customer</span>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              <option value="">Choose a customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.first_name} {customer.last_name} — {customer.email} (#{customer.id})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Product</span>
            <select value={productId} onChange={(e) => setProductId(e.target.value)} required>
              <option value="">Choose a product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.sku})
                </option>
              ))}
            </select>
          </label>
          <label className="field"><span>Quantity</span><input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
          <Button disabled={saving}>{saving ? "Saving…" : "Record sale"}</Button>
        </form>}
      </section>
      <section className="panel"><div className="section-title"><div><p className="eyebrow">CUSTOMER RELATIONSHIPS</p><h3>Customer value</h3><p className="muted-copy">Name colors follow each customer’s current loyalty tier.</p></div><span className="pill">{customers.length} customers</span></div>
        {customers.length ? <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Value tier</th><th>Lifetime spend</th></tr></thead><tbody>{customers.map((customer) => <tr key={customer.id}><td className="value-customer-cell"><span className={`customer-value-name ${valueClass(customer.rank)}`}>{customer.first_name} {customer.last_name}</span><small>{customer.email}</small></td><td><span className={`value-rank rank-${String(customer.rank).toLowerCase()}`}>{customer.rank}</span></td><td>{formatTaka(customer.lifetime_spend)}</td></tr>)}</tbody></table></div> : <p className="muted-copy">Customer value summaries will appear here.</p>}
      </section>
      <section className="panel"><h3>Add a customer</h3><form className="form" onSubmit={submitCustomer}>
        <div className="form-grid">
          <label className="field">
            <span>First name</span>
            <input required value={customerForm.first_name} onChange={(e) => setCustomerForm({ ...customerForm, first_name: e.target.value })} />
          </label>
          <label className="field">
            <span>Last name</span>
            <input required value={customerForm.last_name} onChange={(e) => setCustomerForm({ ...customerForm, last_name: e.target.value })} />
          </label>
        </div>
        <label className="field">
          <span>Email</span>
          <input type="email" required value={customerForm.email} onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })} />
        </label>
        <label className="field">
          <span>Temporary password</span>
          <input type="password" minLength="8" required value={customerForm.password} onChange={(e) => setCustomerForm({ ...customerForm, password: e.target.value })} />
        </label>
        <div className="form-grid">
          <label className="field">
            <span>Phone</span>
            <input value={customerForm.phone_number} onChange={(e) => setCustomerForm({ ...customerForm, phone_number: e.target.value })} />
          </label>
          <label className="field">
            <span>Branch ID</span>
            <input type="number" min="1" required value={customerForm.brance} onChange={(e) => setCustomerForm({ ...customerForm, brance: e.target.value })} />
          </label>
        </div>
        <Button disabled={saving}>{saving ? "Saving…" : "Create customer"}</Button>
      </form></section>
    </>}
    </DashboardLayout>
  );
}
