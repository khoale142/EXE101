const LAST_BUSINESS_CODE_KEY = "cc_last_business_code";
const LAST_CUSTOMER_ENTRY_KEY = "cc_last_customer_entry";

function isSafeInternalPath(path: string | null | undefined) {
  if (!path) return false;
  if (!path.startsWith("/")) return false;
  if (path.startsWith("//")) return false;
  return true;
}

export function rememberCustomerEntry(params: {
  businessCode?: string;
  entryPath?: string;
}) {
  if (params.businessCode?.trim()) {
    localStorage.setItem(
      LAST_BUSINESS_CODE_KEY,
      params.businessCode.trim().toUpperCase(),
    );
  }

  if (isSafeInternalPath(params.entryPath)) {
    localStorage.setItem(LAST_CUSTOMER_ENTRY_KEY, params.entryPath!);
  }
}

export function getLastBusinessCode() {
  return localStorage.getItem(LAST_BUSINESS_CODE_KEY);
}

export function getLastCustomerEntry(fallback = "/customer") {
  const stored = localStorage.getItem(LAST_CUSTOMER_ENTRY_KEY);
  return isSafeInternalPath(stored) ? stored! : fallback;
}

export function resolveCustomerReturnTo(
  rawReturnTo: string | null | undefined,
  fallback = "/customer",
) {
  if (isSafeInternalPath(rawReturnTo)) return rawReturnTo!;
  return getLastCustomerEntry(fallback);
}