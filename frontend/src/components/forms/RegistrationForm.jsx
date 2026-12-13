import { useState } from "react";
import Button from "../common/Button";
import { getErrorMessage } from "../../utils/errorMessage";
import GoogleMapLocationPicker from "../common/GoogleMapLocationPicker";

const initialForm = {
  email: "",
  password: "",
  first_name: "",
  last_name: "",
  phone_number: "",
  address: "",
  role: "Customer",
  city: "",
  country: "",
  latitude: null,
  longitude: null,
};

export default function RegistrationForm({ onRegister, onRegistered }) {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (!form.address.trim()) {
        setError("Add your main address using the map or address search.");
        return;
      }
      const result = await onRegister({
        ...form,
      });
      setForm(initialForm);
      onRegistered?.(result);
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="form-grid">
        <label className="field">
          <span>First name</span>
          <input
            name="first_name"
            autoComplete="given-name"
            value={form.first_name}
            onChange={updateField}
            required
          />
        </label>
        <label className="field">
          <span>Last name</span>
          <input
            name="last_name"
            autoComplete="family-name"
            value={form.last_name}
            onChange={updateField}
            required
          />
        </label>
      </div>

      <label className="field">
        <span>Email address</span>
        <input
          type="email"
          name="email"
          autoComplete="email"
          value={form.email}
          onChange={updateField}
          required
        />
      </label>

      <label className="field">
        <span>Password</span>
        <input
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={8}
          value={form.password}
          onChange={updateField}
          required
        />
        <small>Use at least 8 characters.</small>
      </label>

      <div className="form-grid">
        <label className="field">
          <span>Phone number</span>
          <input
            type="tel"
            name="phone_number"
            autoComplete="tel"
            value={form.phone_number}
            onChange={updateField}
          />
        </label>
      </div>

      <GoogleMapLocationPicker
        value={form}
        onChange={(location) => setForm((current) => ({ ...current, ...location }))}
      />

      <Button disabled={loading}>
        {loading ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
