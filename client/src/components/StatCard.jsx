const StatCard = ({ label, value, helper, tone = "emerald" }) => {
  const tones = {
    emerald: "from-emerald-500 to-teal-500 shadow-emerald-100",
    amber: "from-amber-500 to-orange-500 shadow-amber-100",
    sky: "from-sky-500 to-cyan-500 shadow-sky-100",
  };

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className={`h-1 bg-gradient-to-r ${tones[tone]}`} />
      <div className="p-5">
        <p className="text-sm font-semibold text-slate-500">{label}</p>
        <p className="mt-2 text-3xl font-black text-slate-950">{value}</p>
        {helper ? (
          <p className="mt-1 text-sm font-medium text-slate-500">{helper}</p>
        ) : null}
      </div>
    </div>
  );
};

export default StatCard;
