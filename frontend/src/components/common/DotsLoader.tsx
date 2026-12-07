// Three bouncing dots, shown while data is coming from the API.
//   <DotsLoader />                       dots only
//   <DotsLoader label="Loading students" />  dots + text
//   <DotsLoader block />                 centred, with padding (for an empty page/card)

type DotsLoaderProps = {
  label?: string;
  size?: "sm" | "md" | "lg";
  block?: boolean;
  className?: string;
};

const DOT_SIZE = {
  sm: "h-1.5 w-1.5",
  md: "h-2.5 w-2.5",
  lg: "h-3.5 w-3.5",
};

export default function DotsLoader({ label, size = "md", block = false, className = "" }: DotsLoaderProps) {
  const dots = (
    <span className="inline-flex items-end gap-1.5" aria-hidden="true">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className={`${DOT_SIZE[size]} animate-bounce rounded-full bg-[#27348b]`}
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );

  return (
    <span
      role="status"
      aria-live="polite"
      className={`${
        block ? "flex w-full flex-col items-center justify-center gap-3 py-10" : "inline-flex items-center gap-2"
      } text-sm text-gray-500 ${className}`}
    >
      {dots}
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
    </span>
  );
}
