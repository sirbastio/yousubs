import { useRef } from "preact/hooks";
import { CloseIcon, SearchIcon } from "./icons";

interface Props {
  label: string;
  search: string;
  onSearch: (search: string) => void;
}

export function SearchBox({ label, search, onSearch }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div class="search">
      <SearchIcon />
      <input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={label}
        autocomplete="off"
        spellcheck={false}
        value={search}
        onInput={(event) => onSearch(event.currentTarget.value)}
        onKeyDown={(event) => event.key === "Escape" && !event.isComposing && onSearch("")}
      />
      {search && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onSearch("");
            input.current?.focus();
          }}
        >
          <CloseIcon />
        </button>
      )}
    </div>
  );
}
