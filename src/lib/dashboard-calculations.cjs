function summarize(records) {
  const payments = records.filter(record => record.type === "payments");
  const invoices = records.filter(record => record.type === "invoices");
  const byInvoice = new Map();
  for (const payment of payments) {
    byInvoice.set(payment.invoiceId, (byInvoice.get(payment.invoiceId) || 0) + payment.amount);
  }
  return {
    revenue: payments.reduce((total, payment) => total + payment.amount, 0),
    clients: records.filter(record => record.type === "clients").length,
    activeProjects: records.filter(record =>
      record.type === "projects" && !["Completed", "Cancelled"].includes(record.status)
    ).length,
    outstanding: invoices.reduce((total, invoice) =>
      total + Math.max(0, invoice.amount - (byInvoice.get(invoice.id) || 0)), 0
    )
  };
}

module.exports = { summarize };
