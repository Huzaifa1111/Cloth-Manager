import Dexie from 'dexie';

export const db = new Dexie('ClothManagerDB');

db.version(1).stores({
  users: '++id, username, password',
  stock: '++id, name, category, quantity, purchase_price, sale_price, total_purchase_price, total_profit, is_deleted, created_at',
  sales: '++id, stock_id, stock_name, quantity_sold, sale_price_per_piece, total_sale_price, amount_paid, profit, customer_name, is_paid, due_date, balance_due, is_deleted, created_at'
});

// Seed admin user if it doesn't exist
db.on('populate', async () => {
  await db.users.add({
    username: 'admin',
    password: 'admin123' // Local storage only
  });
});
