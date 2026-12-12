"use client";

import { useState, type InputHTMLAttributes } from "react";
import { CardNameSearch } from "./CardNameSearch";
import { usePrintingSearch } from "./PrintingSearch";

// Correction forms still submit their full provider query and confirm the
// external printing. A local name suggestion only fills that query.
export function CatalogCardNameInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [value, setValue] = useState("");
  const { results } = usePrintingSearch(value, { localOnly: true });
  const names = [...new Set(results.map(row => row.name))];
  return <CardNameSearch {...props} value={value} onValue={setValue} onPick={setValue}
    options={names.map(item => ({ key: item, label: item, item }))} />;
}
