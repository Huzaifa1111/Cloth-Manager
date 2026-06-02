import { db } from './db';

// Simulate an API delay to mimic real network (optional, keeping it 0 for instant offline feel)
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const formatStock = (stock) => ({ ...stock, id: stock.id });
const formatSale = (sale) => ({ ...sale, id: sale.id });

// Mocking Axios API Object with Dexie logic
const api = {
  get: async (url) => {
    await delay(50);
    
    if (url === '/api/stock') {
      const stocks = await db.stock.filter(s => !s.is_deleted).reverse().sortBy('created_at');
      return { data: stocks };
    }
    
    if (url === '/api/sales') {
      const sales = await db.sales.filter(s => !s.is_deleted).reverse().sortBy('created_at');
      // Hydrate stock_name if needed
      for (let sale of sales) {
         if (!sale.stock_name) {
             const stock = await db.stock.get(sale.stock_id);
             if (stock) sale.stock_name = stock.name;
         }
      }
      return { data: sales };
    }
    
    if (url === '/api/categories') {
      const stocks = await db.stock.toArray();
      const categories = [...new Set(stocks.map(s => s.category))];
      return { data: categories };
    }
    
    if (url === '/api/deleted') {
      const stocks = await db.stock.filter(s => s.is_deleted).reverse().sortBy('created_at');
      const sales = await db.sales.filter(s => s.is_deleted).reverse().sortBy('created_at');
      for (let sale of sales) {
         if (!sale.stock_name) {
             const stock = await db.stock.get(sale.stock_id);
             if (stock) sale.stock_name = stock.name;
         }
      }
      return { data: { stocks, sales } };
    }
    
    throw new Error(`GET Route not found: ${url}`);
  },

  post: async (url, data = {}) => {
    await delay(50);
    
    if (url === '/api/auth/login') {
      const { username, password } = data;
      // Since Dexie 'populate' might not have fired if db already created without user, ensure admin exists
      const userCount = await db.users.count();
      if (userCount === 0) {
          await db.users.add({ username: 'admin', password: 'admin123' });
      }
      
      const user = await db.users.where({ username }).first();
      if (!user || user.password !== password) {
        throw { response: { status: 401, data: { error: 'Invalid credentials' } } };
      }
      return { data: { access_token: 'local-mock-token', user: { id: user.id, username: user.username } } };
    }
    
    if (url === '/api/stock') {
      const newStock = {
        name: data.name,
        category: data.category,
        quantity: parseInt(data.quantity),
        purchase_price: parseFloat(data.purchase_price),
        sale_price: parseFloat(data.sale_price),
        total_purchase_price: parseFloat(data.total_purchase_price),
        total_profit: parseFloat(data.total_profit),
        is_deleted: false,
        created_at: new Date().toISOString()
      };
      const id = await db.stock.add(newStock);
      return { data: { ...newStock, id } };
    }
    
    if (url === '/api/sales') {
      const stock = await db.stock.get(data.stock_id);
      if (!stock) throw { response: { data: { error: 'Stock item not found' } } };
      
      const qty_sold = parseInt(data.quantity_sold);
      if (stock.quantity < qty_sold) throw { response: { data: { error: `Not enough stock available. Current: ${stock.quantity}` } } };
      
      const actual_price = parseFloat(data.sale_price_per_piece);
      const total_sale = qty_sold * actual_price;
      const profit = (actual_price - stock.purchase_price) * qty_sold;
      
      const amount_paid = parseFloat(data.amount_paid);
      
      const newSale = {
        stock_id: stock.id,
        stock_name: stock.name,
        stock_category: stock.category,
        purchase_price_per_piece: stock.purchase_price,
        quantity_sold: qty_sold,
        sale_price_per_piece: actual_price,
        total_sale_price: total_sale,
        amount_paid: amount_paid,
        balance_due: total_sale - amount_paid,
        profit: profit,
        customer_name: data.customer_name,
        is_paid: data.is_paid || (amount_paid >= total_sale),
        due_date: data.due_date,
        is_deleted: false,
        created_at: new Date().toISOString()
      };
      
      // Update stock qty
      await db.stock.update(stock.id, { quantity: stock.quantity - qty_sold });
      const id = await db.sales.add(newSale);
      return { data: { ...newSale, id } };
    }
    
    // /api/sales/<int:sale_id>/pay
    const payMatch = url.match(/^\/api\/sales\/(\d+)\/pay$/);
    if (payMatch) {
      const saleId = parseInt(payMatch[1]);
      const sale = await db.sales.get(saleId);
      if (!sale) throw { response: { data: { error: 'Sale not found' } } };
      
      await db.sales.update(saleId, { 
          is_paid: true, 
          amount_paid: sale.total_sale_price,
          balance_due: 0 
      });
      return { data: { ...sale, is_paid: true } };
    }
    
    // /api/sales/<int:sale_id>/payment
    const paymentMatch = url.match(/^\/api\/sales\/(\d+)\/payment$/);
    if (paymentMatch) {
      const saleId = parseInt(paymentMatch[1]);
      const sale = await db.sales.get(saleId);
      if (!sale) throw { response: { data: { error: 'Sale not found' } } };
      
      const amount = parseFloat(data.amount || 0);
      let newPaid = sale.amount_paid + amount;
      let newBalance = sale.total_sale_price - newPaid;
      let isPaid = false;
      
      if (newPaid >= sale.total_sale_price) {
          newPaid = sale.total_sale_price;
          newBalance = 0;
          isPaid = true;
      }
      
      await db.sales.update(saleId, { 
          amount_paid: newPaid, 
          balance_due: newBalance,
          is_paid: isPaid 
      });
      return { data: { ...sale, amount_paid: newPaid, balance_due: newBalance, is_paid: isPaid } };
    }

    throw new Error(`POST Route not found: ${url}`);
  },

  delete: async (url) => {
    await delay(50);
    
    if (url === '/api/sales/clear') {
      const sales = await db.sales.filter(s => !s.is_deleted).toArray();
      for (let s of sales) await db.sales.update(s.id, { is_deleted: true });
      return { data: { message: 'All sales soft deleted' } };
    }
    
    if (url === '/api/stock/clear') {
      const stocks = await db.stock.filter(s => !s.is_deleted).toArray();
      for (let s of stocks) await db.stock.update(s.id, { is_deleted: true });
      return { data: { message: 'All stock soft deleted' } };
    }
    
    if (url === '/api/deleted/clear') {
      const deletedStocks = await db.stock.filter(s => s.is_deleted).toArray();
      const deletedSales = await db.sales.filter(s => s.is_deleted).toArray();
      for (let s of deletedStocks) await db.stock.delete(s.id);
      for (let s of deletedSales) await db.sales.delete(s.id);
      return { data: { message: 'Permanent delete successful' } };
    }
    
    // /api/stock/<id>
    const stockMatch = url.match(/^\/api\/stock\/(\d+)$/);
    if (stockMatch) {
        const id = parseInt(stockMatch[1]);
        await db.stock.update(id, { is_deleted: true });
        return { data: { message: 'Deleted successfully' } };
    }
    
    // /api/sales/<id>
    const saleMatch = url.match(/^\/api\/sales\/(\d+)$/);
    if (saleMatch) {
        const id = parseInt(saleMatch[1]);
        await db.sales.update(id, { is_deleted: true });
        return { data: { message: 'Sale deleted successfully' } };
    }
    
    throw new Error(`DELETE Route not found: ${url}`);
  }
};

export default api;
