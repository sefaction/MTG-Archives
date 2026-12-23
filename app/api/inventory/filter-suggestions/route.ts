import { inventoryFilterSuggestionResponse } from "@/lib/inventory-filter-suggestion-response";

export async function GET(request: Request) {
  return inventoryFilterSuggestionResponse(request);
}
