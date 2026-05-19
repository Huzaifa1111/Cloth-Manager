import { useState, useEffect } from 'react'
import api from './api'
import { useTheme } from './ThemeContext'

function DeletedItems() {
  const [deletedStocks, setDeletedStocks] = useState([])
  const [deletedSales, setDeletedSales] = useState([])
  const [loading, setLoading] = useState(true)
  const { isDark } = useTheme()

  useEffect(() => {
    fetchDeletedItems()
  }, [])

  const fetchDeletedItems = async () => {
    try {
      const response = await api.get('/api/deleted')
      setDeletedStocks(response.data.stocks)
      setDeletedSales(response.data.sales)
      setLoading(false)
    } catch (err) {
      console.error('Error fetching deleted items:', err)
      setLoading(false)
    }
  }

  const handleClearDeleted = async () => {
    if (!window.confirm('WARNING: Are you sure you want to PERMANENTLY empty the recycle bin? This action cannot be undone!')) return
    try {
      await api.delete('/api/deleted/clear')
      fetchDeletedItems()
    } catch (err) {
      alert('Error clearing recycle bin')
    }
  }

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  return (
    <div className={isDark ? 'dark' : ''}>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h2 className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Deleted Items</h2>
          <p className={isDark ? 'text-gray-400 mt-1' : 'text-gray-600 mt-1'}>Recycle bin for stocks and sales</p>
        </div>
        <button
          onClick={handleClearDeleted}
          disabled={deletedStocks.length === 0 && deletedSales.length === 0}
          className={`px-8 py-3 rounded-xl transition-all duration-300 font-semibold flex items-center space-x-2 ${
            deletedStocks.length === 0 && deletedSales.length === 0
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed dark:bg-gray-700 dark:text-gray-500'
              : 'bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-200 dark:shadow-none active:scale-95 hover:translate-y-[-2px]'
          }`}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          <span>Empty Recycle Bin</span>
        </button>
      </div>

      {deletedStocks.length === 0 && deletedSales.length === 0 ? (
        <div className={`p-12 text-center rounded-3xl border ${isDark ? 'bg-gray-800 border-gray-700 text-gray-400' : 'bg-white border-gray-100 text-gray-500'}`}>
          <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
          </svg>
          <h3 className="text-xl font-bold mb-2">Recycle Bin is Empty</h3>
          <p>There are no deleted items to display.</p>
        </div>
      ) : (
        <div className="space-y-12">
          {deletedStocks.length > 0 && (
            <div>
              <h3 className={`text-2xl font-bold mb-6 ${isDark ? 'text-white' : 'text-gray-900'}`}>Deleted Stock Inventory</h3>
              <div className={`rounded-3xl shadow-sm border overflow-hidden ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className={`${isDark ? 'bg-gray-700/50 text-gray-300' : 'bg-gray-50 text-gray-500'} text-sm font-semibold uppercase tracking-wider`}>
                        <th className="px-8 py-5">Item Name</th>
                        <th className="px-8 py-5">Category</th>
                        <th className="px-8 py-5 text-center">Original Qty</th>
                        <th className="px-8 py-5">Deleted On</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? 'divide-gray-700' : 'divide-gray-200'}`}>
                      {deletedStocks.map((stock) => (
                        <tr key={stock.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                          <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stock.name}</td>
                          <td className="px-8 py-5">
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-600'}`}>{stock.category}</span>
                          </td>
                          <td className={`px-8 py-5 font-semibold text-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{stock.quantity} pcs</td>
                          <td className={`px-8 py-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{stock.created_at}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {deletedSales.length > 0 && (
            <div>
              <h3 className={`text-2xl font-bold mb-6 ${isDark ? 'text-white' : 'text-gray-900'}`}>Deleted Sales Records</h3>
              <div className={`rounded-3xl shadow-sm border overflow-hidden ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className={`${isDark ? 'bg-gray-700/50 text-gray-300' : 'bg-gray-50 text-gray-500'} text-sm font-semibold uppercase tracking-wider`}>
                        <th className="px-8 py-5">Customer</th>
                        <th className="px-8 py-5">Item Sold</th>
                        <th className="px-8 py-5 text-center">Qty</th>
                        <th className="px-8 py-5">Total Sale</th>
                        <th className="px-8 py-5">Status</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? 'divide-gray-700' : 'divide-gray-200'}`}>
                      {deletedSales.map((sale) => (
                        <tr key={sale.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                          <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{sale.customer_name || 'N/A'}</td>
                          <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{sale.stock_name}</td>
                          <td className={`px-8 py-5 text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{sale.quantity_sold} pcs</td>
                          <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Rs. {sale.total_sale_price.toLocaleString()}</td>
                          <td className="px-8 py-5">
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${sale.is_paid ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                              {sale.is_paid ? 'Paid' : 'Unpaid'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default DeletedItems
