import type { WatchSpecs as Specs } from '@shop/shared';

const warranty = (months: number) => {
  if (months % 12) return `${months} months`;
  return months === 12 ? '1 year' : `${months / 12} years`;
};

/** The specification table. Rows without a value are left out. */
export function WatchSpecs({ product, caseSize }: { product: Specs; caseSize: string | null }) {
  const rows = (
    [
      ['Movement', product.movement],
      ['Case size', caseSize],
      ['Case', product.caseMaterial],
      ['Strap', product.strapMaterial],
      ['Crystal', product.crystal],
      ['Water resistance', product.waterResistanceM && `${product.waterResistanceM} m`],
      ['Warranty', product.warrantyMonths && warranty(product.warrantyMonths)],
    ] as const
  ).filter(([, value]) => value);
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl">Specifications</h2>
      <dl className="text-sm">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex justify-between gap-4 border-t border-black/10 py-2 dark:border-white/15"
          >
            <dt className="opacity-70">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
