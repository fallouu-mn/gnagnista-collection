export function Faits({ faits }: { faits: (readonly [string, string])[] }) {
  if (!faits.length) return null;
  return (
    <dl className="mt-[30px]">
      {faits.map(([nom, valeur]) => (
        <div key={nom} className="grid grid-cols-[minmax(110px,170px)_1fr] gap-4 border-t border-noir/12 py-[13px]">
          <dt className="font-semibold">{nom}</dt><dd className="wrap-anywhere">{valeur}</dd>
        </div>
      ))}
    </dl>
  );
}
