export function friendlyDbError(message: string): string {
  if (
    message.includes("Free plan") ||
    message.includes("Automatic reminders") ||
    message.includes("You can only")
  ) {
    return message
  }
  if (message.includes("invoices_dates_check")) {
    return "The due date has to be on or after the issue date."
  }
  if (message.includes("duplicate") || message.includes("unique")) {
    return "That conflicts with something already saved."
  }
  return "Something went wrong saving that. Please try again."
}
