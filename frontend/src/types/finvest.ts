export interface NavRouteItem {
  num: string;
  label: string;
  href: string;
}

export interface AlertRule {
  id: number;
  symbol: string;
  type: string;
  condition: string;
  channel: string;
  active: boolean;
}
