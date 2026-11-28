import { useEffect, useState } from "react";

import Button from "../components/common/Button";
import { ErrorState, LoadingState } from "../components/common/DataState";
import { useAuth } from "../hooks/useAuth";
import DashboardLayout from "../layouts/DashboardLayout";
import {
  createBranch,
  getBranches,
  getManagerReport,
  getProducts,
  updateBranchProductPrice,
} from "../services/authService";
import { getErrorMessage } from "../utils/errorMessage";

const initialBranchForm = { name: "", address: "" };

export default function ManagerDashboardPage() {
  const { user } = useAuth();
  const [report, setReport] = useState(null);
  const [branches, setBranches] = useState([]);
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState("");
  const [buying, setBuying] = useState("");
  const [selling, setSelling] = useState("");
  const [branchForm, setBranchForm] = useState(initialBranchForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [managerReport, branchRows, productRows] = await Promise.all([
          getManagerReport(),
          getBranches(),
          getProducts(),
        ]);

        setReport(managerReport);
        setBranches(branchRows);
        setProducts(productRows);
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

  async function addBranch(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    try {
      const branch = await createBranch(branchForm);
      setBranches((rows) => [...rows, branch]);
      setBranchForm(initialBranchForm);
      setNotice("Branch created.");
    } catch (createError) {
      setError(getErrorMessage(createError));
    }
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
                  <strong>{Number(report.daily_profit).toFixed(2)}</strong>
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

            <h3 className="section-heading">Create branch</h3>
            <form className="form" onSubmit={addBranch}>
              <label className="field">
                <span>Name</span>
                <input
                  required
                  value={branchForm.name}
                  onChange={(event) =>
                    setBranchForm({ ...branchForm, name: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span>Address</span>
                <textarea
                  value={branchForm.address}
                  onChange={(event) =>
                    setBranchForm({ ...branchForm, address: event.target.value })
                  }
                />
              </label>
              <Button>Create branch</Button>
            </form>
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
