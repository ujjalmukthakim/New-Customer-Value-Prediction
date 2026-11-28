import { useEffect, useState } from "react";

import { ErrorState, LoadingState } from "../components/common/DataState";
import DashboardLayout from "../layouts/DashboardLayout";
import { getDirectorReport } from "../services/authService";
import { getErrorMessage } from "../utils/errorMessage";

export default function DirectorDashboardPage() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDirectorReport()
      .then(setReport)
      .catch((requestError) => setError(getErrorMessage(requestError)));
  }, []);

  return (
    <DashboardLayout>
      <h2>Director dashboard</h2>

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
                <strong>{Number(report.total_daily_profit).toFixed(2)}</strong>
              </div>
              <div>
                <span>Report date</span>
                <strong>{report.date}</strong>
              </div>
            </div>
          </section>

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
                      <td>{Number(branch.daily_profit).toFixed(2)}</td>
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
