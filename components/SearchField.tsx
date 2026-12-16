import { field, Icon } from "./ui";

export default function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (value: string) => void; placeholder: string; label: string }) {
  return (
    <div className="sticky top-0 z-[1] bg-paper px-5 pb-3 pt-1">
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-4 top-[15px] size-[22px]" />
        <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className={`${field} pl-12`} />
      </div>
    </div>
  );
}
