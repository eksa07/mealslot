"use client";

import { useState } from "react";

export default function CourierAssign({ couriers, buttonText, disabled, onAssign }) {
  const [courierId, setCourierId] = useState("");
  return (
    <div className="input-group input-group-sm mb-2">
      <select className="form-select" aria-label="Pilih kurir" value={courierId}
        onChange={(e) => setCourierId(e.target.value)}>
        <option value="">Pilih kurir</option>
        {couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button type="button" className="btn btn-outline-primary" disabled={disabled || !courierId}
        onClick={() => onAssign(Number(courierId))}>{buttonText}</button>
    </div>
  );
}
