export function formatDateLabel(value: string | null) {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}


export function formatDateTimeLabel(value: string | null) {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}


export function formatInitials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}


export function formatTransformStatusLabel(status: "pending" | "completed" | "failed") {
  switch (status) {
    case "pending":
      return "Summary not generated";
    case "completed":
      return "Summary ready";
    case "failed":
      return "Summary failed";
    default:
      return status;
  }
}


export function formatEmailStatusLabel(status: "draft" | "sent" | "failed") {
  switch (status) {
    case "draft":
      return "Email draft";
    case "sent":
      return "Email sent";
    case "failed":
      return "Email failed";
    default:
      return status;
  }
}
