"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type TitleSearchInputProps = {
  value: string;
  difficulty?: string;
  source?: string;
  status?: string;
};

export function TitleSearchInput({ value, difficulty, source, status }: TitleSearchInputProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState(value);

  useEffect(() => {
    const normalizedSearch = search.trim().slice(0, 100);
    if (normalizedSearch === value) {
      return;
    }

    const timeout = window.setTimeout(() => {
      const params = new URLSearchParams();
      if (normalizedSearch) params.set("search", normalizedSearch);
      if (difficulty) params.set("difficulty", difficulty);
      if (source) params.set("source", source);
      if (status) params.set("status", status);

      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [difficulty, pathname, router, search, source, status, value]);

  return (
    <input
      autoComplete="off"
      id="problem-search"
      maxLength={100}
      name="search"
      onChange={(event) => setSearch(event.currentTarget.value)}
      placeholder="Search by title"
      type="search"
      value={search}
    />
  );
}
