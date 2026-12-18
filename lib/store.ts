import { getRepository, type OrderItem } from './db';

export type Item = OrderItem;
export { getRepository, getDefaultShopId } from './db';

export function getCustomerBalance(customerId: string): number {
  return getRepository().getCustomerBalance(customerId);
}
