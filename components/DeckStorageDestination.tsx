"use client";

import { useState } from "react";
import type { StorageLocation } from "@/lib/storage-sections";
import { StorageDestinationPicker } from "./StorageDestinationPicker";
import { useWorkflowDefaults } from "./WorkflowDefaults";

export function DeckStorageDestination({ locations, locationId, sectionName, onLocationChange, onSectionChange, incomingQuantity, required = true }: {
  locations: StorageLocation[];
  locationId?: string;
  sectionName?: string;
  onLocationChange?: (id: string) => void;
  onSectionChange?: (section: string) => void;
  incomingQuantity?: number;
  required?: boolean;
}) {
  const [location, setLocation] = useState("");
  const [section, setSection] = useState("");
  const { moveOnlyWithSpace } = useWorkflowDefaults();
  return <div className="min-w-0 space-y-2">
    <StorageDestinationPicker locations={locations} locationId={locationId ?? location} section={sectionName ?? section}
      onLocationChange={id => { setLocation(id); onLocationChange?.(id); }}
      onSectionChange={value => { setSection(value); onSectionChange?.(value); }}
      incomingQuantity={incomingQuantity} defaultOnlyWithRoom={moveOnlyWithSpace}
      scanCapacityFilter required={required} />
  </div>;
}
