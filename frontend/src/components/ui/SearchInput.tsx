"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, useId, useState } from "react";
import { filteredPath } from "@/lib/listingFilters";
import { cn } from "@/lib/utils/cn";

export type HeroSearch = {
  placeholder: string;
  /** The list that shows the results. */
  path: string;
  /** Pages to offer while typing: the category's areas, brands and types. */
  pages: { name: string; path: string }[];
};

const MAX_SUGGESTIONS = 5;

/** The search box on a category's picture: Enter searches its listings, a suggestion opens its own page. */
const SearchInput = ({ placeholder, path, pages }: HeroSearch) => {
  const router = useRouter();
  const listId = useId();
  const [text, setText] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);

  const typed = text.trim().toLowerCase();
  const suggestions =
    isOpen && typed ? pages.filter(({ name }) => name.toLowerCase().includes(typed)).slice(0, MAX_SUGGESTIONS) : [];

  const submit = () => router.push(suggestions[activeIndex]?.path ?? filteredPath(path, { search: text.trim() }));

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = activeIndex + (event.key === "ArrowDown" ? 1 : -1);
      setActiveIndex(Math.max(-1, Math.min(next, suggestions.length - 1)));
    } else if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <search className="block w-full max-w-2xl mx-auto overflow-hidden bg-white rounded-xl shadow-2xl">
      <form
        className="relative"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          type="text"
          role="combobox"
          aria-label={placeholder}
          aria-expanded={suggestions.length > 0}
          aria-controls={listId}
          aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          autoComplete="off"
          maxLength={100}
          placeholder={placeholder}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setActiveIndex(-1);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => setIsOpen(false)}
          onFocus={() => setIsOpen(true)}
          className="w-full h-12 px-4 pr-12 text-sm font-sans text-slate-800 placeholder:text-gray-300 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Search"
          className="absolute right-0 top-0 h-12 px-4 text-gold hover:text-gold-hover"
        >
          <Search className="w-5 h-5" />
        </button>
      </form>

      <div id={listId} role="listbox" aria-label="Suggestions" className="max-h-[180px] overflow-y-auto">
        {suggestions.map((page, index) => (
          <button
            type="button"
            role="option"
            aria-selected={index === activeIndex}
            id={`${listId}-${index}`}
            key={page.path}
            tabIndex={-1}
            // Keeps the focus in the box, so the list is still there when the click lands.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => router.push(page.path)}
            className={cn(
              "w-full text-left px-8 py-4 text-slate-700 hover:bg-slate-50 transition-colors font-sans text-sm border-t border-gray-100",
              index === activeIndex && "bg-slate-100",
            )}
          >
            {page.name}
          </button>
        ))}
      </div>
    </search>
  );
};

export default SearchInput;
