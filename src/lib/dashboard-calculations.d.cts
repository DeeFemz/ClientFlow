type DashboardRecord = {
  id: string;
  type: string;
  amount: number;
  status?: string;
  invoiceId?: string;
};
declare const dashboardCalculations: {
  summarize(records: DashboardRecord[]): {
    revenue: number;
    clients: number;
    activeProjects: number;
    outstanding: number;
  };
};
export = dashboardCalculations;
