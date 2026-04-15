const STATUS_CONFIG = {
  pending: { label: "Pending", class: "bg-gray-100 text-gray-600" },
  keywords_ready: { label: "Keywords Ready", class: "bg-blue-100 text-blue-700" },
  searching: { label: "Searching…", class: "bg-yellow-100 text-yellow-700" },
  done: { label: "Done", class: "bg-green-100 text-green-700" },
  failed: { label: "Failed", class: "bg-red-100 text-red-700" },
};

export default function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cfg.class}`}>
      {status === "searching" && (
        <svg className="w-3 h-3 mr-1 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      )}
      {cfg.label}
    </span>
  );
}
