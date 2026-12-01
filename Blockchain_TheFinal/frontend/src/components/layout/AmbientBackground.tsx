export function AmbientBackground() {
  return (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#F8FAFC]">
      <div
        className="absolute inset-0 opacity-[0.4]"
        style={{
          backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      <div className="absolute -top-36 -left-24 w-[540px] h-[540px] rounded-full bg-[#3290D2]/[0.12] blur-3xl animate-ambient" />
      <div className="absolute top-[38%] -right-28 w-[460px] h-[460px] rounded-full bg-[#EB2F33]/[0.06] blur-3xl animate-ambient-reverse" />
      <div className="absolute -bottom-40 left-[28%] w-[520px] h-[520px] rounded-full bg-sky-200/30 blur-3xl animate-ambient" />
    </div>
  );
}
