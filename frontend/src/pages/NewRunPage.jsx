import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { api } from "../api";

export default function NewRunPage() {
  const [topic, setTopic] = useState("");
  const [language, setLanguage] = useState("turkish");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!topic.trim()) return toast.error("Please enter a topic");
    setLoading(true);
    try {
      const run = await api.createRun(topic.trim(), language);
      toast.success("Run created! Proposing keywords…");
      // Auto-propose keywords
      await api.proposeKeywords(run.id);
      navigate(`/runs/${run.id}`);
    } catch (err) {
      toast.error(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">New Run</h2>
        <p className="text-gray-500 mt-1">Enter a topic and Claude will suggest keywords to search YouTube</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-8 space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Topic <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Etsy sellers, dropshipping beginners, passive income"
            className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            disabled={loading}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Language</label>
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: "turkish", label: "🇹🇷 Turkish" },
              { value: "english", label: "🇬🇧 English" },
              { value: "both", label: "🌐 Both" },
            ].map((opt) => (
              <label
                key={opt.value}
                className={`flex items-center justify-center p-3 border-2 rounded-lg cursor-pointer transition-all text-sm font-medium ${
                  language === opt.value
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-gray-200 text-gray-600 hover:border-gray-300"
                }`}
              >
                <input
                  type="radio"
                  name="language"
                  value={opt.value}
                  checked={language === opt.value}
                  onChange={() => setLanguage(opt.value)}
                  className="sr-only"
                />
                {opt.label}
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !topic.trim()}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white py-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Generating keywords with Claude…
            </>
          ) : (
            "Create Run & Propose Keywords →"
          )}
        </button>
      </form>
    </div>
  );
}
