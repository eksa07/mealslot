import { progressSteps } from "@/lib/orderView";

const MARK = { done: "✓", current: "●", todo: "○" };

export default function OrderProgress({ orderType, status, isPaid }) {
  const steps = progressSteps(orderType, status, isPaid);

  return (
    <ol className="list-unstyled my-3">
      {steps.map((s) => (
        <li
          key={s.label}
          className={`d-flex gap-2 py-1 ${s.state === "todo" ? "text-secondary" : ""} ${s.state === "current" ? "fw-semibold" : ""}`}
        >
          <span aria-hidden="true" style={{ width: 20 }}>{MARK[s.state]}</span>
          <span>
            {s.label}
            {s.note && <span className="d-block small fw-normal text-secondary">{s.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
