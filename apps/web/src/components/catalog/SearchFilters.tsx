import Form from 'next/form';
import Link from 'next/link';
import { WATER_RESISTANCE_STEPS, type ProductFilters, type ProductSort } from '@shop/shared';
import { Button, Checkbox, Field, Select } from '@/components/ui/form';

export interface Chosen {
  q?: string;
  category?: string;
  collection?: string;
  brand?: string;
  size?: string;
  color?: string;
  movement?: string;
  caseMaterial?: string;
  strapMaterial?: string;
  /** At least this many metres. */
  water?: string;
  /** In rupees, as typed. */
  min?: string;
  max?: string;
  inStock?: string;
  sort?: string;
}

const SORT_LABELS: Record<ProductSort, string> = {
  newest: 'Newest',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  rating: 'Top rated',
};

/** A plain GET form: the filters live in the web address, so results can be shared. */
export function SearchFilters({ chosen, filters }: { chosen: Chosen; filters: ProductFilters }) {
  const choices = [
    ['brand', 'Brand', filters.brands],
    ['movement', 'Movement', filters.movements],
    ['size', 'Case size', filters.sizes],
    ['caseMaterial', 'Case', filters.caseMaterials],
    ['strapMaterial', 'Strap', filters.strapMaterials],
    ['color', 'Dial colour', filters.colors],
  ] as const;
  const depths = WATER_RESISTANCE_STEPS.filter((m) => m <= filters.maxWaterResistanceM);
  const clear = new URLSearchParams();

  const { category, collection, ...narrowing } = chosen;
  if (category) clear.set('category', category);
  if (collection) clear.set('collection', collection);
  const active = Object.values(narrowing).some(Boolean);

  return (
    <details open={active} className="group border-y border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between py-5 text-sm transition-colors hover:text-gold [&::-webkit-details-marker]:hidden">
        Search and filter
        <span
          aria-hidden="true"
          className="text-xl leading-none text-gold transition-transform duration-300 group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <Form
        action="/products"
        className="grid grid-cols-2 items-end gap-x-4 gap-y-5 pt-2 pb-8 md:grid-cols-4"
      >
        {category && <input type="hidden" name="category" value={category} />}
        {collection && <input type="hidden" name="collection" value={collection} />}
        <Field label="Search" name="q" type="search" defaultValue={chosen.q} maxLength={80} />
        <Select label="Sort by" name="sort" defaultValue={chosen.sort ?? ''}>
          <option value="">Recommended</option>
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        {choices.map(
          ([name, label, options]) =>
            options.length > 0 && (
              <Select key={name} label={label} name={name} defaultValue={chosen[name] ?? ''}>
                <option value="">Any</option>
                {options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </Select>
            ),
        )}
        {depths.length > 0 && (
          <Select label="Water resistance" name="water" defaultValue={chosen.water ?? ''}>
            <option value="">Any</option>
            {depths.map((m) => (
              <option key={m} value={m}>
                {m} m or more
              </option>
            ))}
          </Select>
        )}
        <Field label="Min price ₹" name="min" type="number" min={0} defaultValue={chosen.min} />
        <Field label="Max price ₹" name="max" type="number" min={0} defaultValue={chosen.max} />
        <Checkbox
          label="In stock only"
          name="inStock"
          value="true"
          defaultChecked={chosen.inStock === 'true'}
        />
        <div className="flex items-center gap-5">
          <Button>Apply</Button>
          <Link href={`/products?${clear}`} className="text-sm underline underline-offset-4">
            Clear
          </Link>
        </div>
      </Form>
    </details>
  );
}
