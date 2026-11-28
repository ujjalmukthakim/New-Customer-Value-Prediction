import { useEffect, useState } from "react";
import DashboardLayout from "../layouts/DashboardLayout";
import { getMyCustomerProfile } from "../services/authService";
import { getErrorMessage } from "../utils/errorMessage";
import { ErrorState, LoadingState } from "../components/common/DataState";

const money = (value) => Number(value ?? 0).toLocaleString(undefined, { style: "currency", currency: "USD" });

export default function CustomerDashboardPage() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyCustomerProfile().then(setProfile).catch((e) => setError(getErrorMessage(e)));
  }, []);

  return <DashboardLayout>
    <h2>Customer profile</h2>
    {error ? <ErrorState message={error} /> : !profile ? <LoadingState /> : <>
      <dl className="account-list">
        <div><dt>Name</dt><dd>{profile.first_name} {profile.last_name}</dd></div>
        <div><dt>Rank</dt><dd>{profile.rank}</dd></div>
        <div><dt>Lifetime spend</dt><dd>{money(profile.lifetime_spend)}</dd></div>
        <div><dt>Phone</dt><dd>{profile.phone_number || "Not provided"}</dd></div>
      </dl>
      <h2 className="section-heading">Purchase history</h2>
      {profile.sales.length === 0 ? <p className="muted-copy">No purchases yet.</p> : <div className="table-wrap"><table>
        <thead><tr><th>Sale</th><th>Date</th><th>Total</th></tr></thead>
        <tbody>{profile.sales.map((sale) => <tr key={sale.id}><td>#{sale.id}</td><td>{new Date(sale.created_at).toLocaleString()}</td><td>{money(sale.total)}</td></tr>)}</tbody>
      </table></div>}
    </>}
  </DashboardLayout>;
}
