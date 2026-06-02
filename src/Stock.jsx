import { useState, useEffect } from 'react'
import api from './api'
import { useNavigate } from 'react-router-dom'
import { useTheme } from './ThemeContext'

function Stock() {
  const [stocks, setStocks] = useState([])
  const [sales, setSales] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [showSellModal, setShowSellModal] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [selectedStock, setSelectedStock] = useState(null)
  const [sellMode, setSellMode] = useState('cash') // 'cash', 'credit', 'partial'
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState('all') // 'all', 'cash', 'loans', 'partial'
  const navigate = useNavigate()
  const { isDark } = useTheme()

  const [paymentData, setPaymentData] = useState({
    sale_id: null,
    amount: '',
    balance_due: 0
  })

  const [formData, setFormData] = useState({
    name: '',
    category: '',
    quantity: '',
    purchase_price: '',
    sale_price: '',
    total_purchase_price: '',
    total_profit: ''
  })

  const [sellData, setSellData] = useState({
    quantity_sold: 1,
    sale_price_per_piece: '',
    amount_paid: '',
    customer_name: '',
    due_date: ''
  })

  useEffect(() => {
    fetchStock()
    fetchSales()
    fetchCategories()
  }, [])

  const fetchStock = async () => {
    try {
      const response = await api.get('/api/stock')
      setStocks(response.data)
      setLoading(false)
    } catch (err) {
      console.error('Error fetching stock:', err)
      setLoading(false)
    }
  }

  const fetchSales = async () => {
    try {
      const response = await api.get('/api/sales')
      setSales(response.data)
    } catch (err) {
      console.error('Error fetching sales:', err)
    }
  }

  const fetchCategories = async () => {
    try {
      const response = await api.get('/api/categories')
      setCategories(response.data)
    } catch (err) {
      console.error('Error fetching categories:', err)
    }
  }

  // Auto-calculate total price and profit when quantity or prices change
  useEffect(() => {
    const qty = parseFloat(formData.quantity) || 0
    const pPrice = parseFloat(formData.purchase_price) || 0
    const sPrice = parseFloat(formData.sale_price) || 0

    const totalPurchase = qty * pPrice
    const totalSale = qty * sPrice
    const profit = totalSale - totalPurchase

    setFormData(prev => ({
      ...prev,
      total_purchase_price: totalPurchase.toFixed(2),
      total_profit: profit.toFixed(2)
    }))
  }, [formData.quantity, formData.purchase_price, formData.sale_price])

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await api.post('/api/stock', formData)
      setShowForm(false)
      setFormData({
        name: '',
        category: '',
        quantity: '',
        purchase_price: '',
        sale_price: '',
        total_purchase_price: '',
        total_profit: ''
      })
      fetchStock()
      fetchCategories()
    } catch (err) {
      console.error('Add stock error:', err.response?.data || err.message)
      alert(`Error adding stock: ${err.response?.data?.error || err.message}`)
    }
  }

  const handleSell = async (e) => {
    e.preventDefault()
    try {
      const totalSale = sellData.quantity_sold * sellData.sale_price_per_piece
      let paid = totalSale

      if (sellMode === 'credit') paid = 0
      if (sellMode === 'partial') paid = parseFloat(sellData.amount_paid) || 0

      await api.post('/api/sales', {
        stock_id: selectedStock.id,
        ...sellData,
        amount_paid: paid,
        is_paid: paid >= totalSale
      })
      setShowSellModal(false)
      fetchStock()
      fetchSales()
    } catch (err) {
      alert(`Error recording sale: ${err.response?.data?.error || err.message}`)
    }
  }

  const openSellModal = (stock) => {
    setSelectedStock(stock)
    setSellMode('cash')
    setSellData({
      quantity_sold: 1,
      sale_price_per_piece: stock.sale_price,
      amount_paid: stock.sale_price,
      customer_name: '',
      due_date: ''
    })
    setShowSellModal(true)
  }

  const openPaymentModal = (sale) => {
    setPaymentData({
      sale_id: sale.id,
      amount: '',
      balance_due: sale.balance_due
    })
    setShowPaymentModal(true)
  }

  const handlePayment = async (e) => {
    e.preventDefault()
    try {
      await api.post(`/api/sales/${paymentData.sale_id}/payment`, { amount: parseFloat(paymentData.amount) })
      setShowPaymentModal(false)
      fetchSales()
    } catch (err) {
      alert('Error adding payment')
    }
  }

  const markAsPaid = async (saleId) => {
    try {
      await api.post(`/api/sales/${saleId}/pay`)
      fetchSales()
    } catch (err) {
      alert('Error updating payment status')
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this stock record? It will be moved to Deleted Items.')) return
    try {
      await api.delete(`/api/stock/${id}`)
      fetchStock()
      fetchSales()
    } catch (err) {
      alert('Error deleting stock')
    }
  }

  const handleDeleteSale = async (id) => {
    if (!window.confirm('Are you sure you want to delete this sale record? It will be moved to Deleted Items.')) return
    try {
      await api.delete(`/api/sales/${id}`)
      fetchSales()
    } catch (err) {
      alert('Error deleting sale')
    }
  }

  const handleClearAllSales = async () => {
    if (!window.confirm('Are you sure you want to clear ALL sales data? It will be moved to Deleted Items.')) return
    try {
      await api.delete('/api/sales/clear')
      fetchSales()
    } catch (err) {
      alert('Error clearing sales data')
    }
  }

  const handleClearAllStock = async () => {
    if (!window.confirm('Are you sure you want to clear ALL stock inventory? It will be moved to Deleted Items.')) return
    try {
      await api.delete('/api/stock/clear')
      fetchStock()
    } catch (err) {
      alert('Error clearing stock data')
    }
  }

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  const filterBySearch = (list) => {
    if (!searchQuery) return list
    return list.filter(item =>
      (item.customer_name && item.customer_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.stock_name && item.stock_name.toLowerCase().includes(searchQuery.toLowerCase()))
    )
  }

  const fullLoans = filterBySearch(sales.filter(s => !s.is_paid && s.amount_paid === 0))
  const partialPays = filterBySearch(sales.filter(s => !s.is_paid && s.amount_paid > 0))
  const paidSales = filterBySearch(sales.filter(s => s.is_paid))
  const totalBalanceDue = sales.filter(s => !s.is_paid).reduce((acc, curr) => acc + curr.balance_due, 0)

  return (
    <div className={isDark ? 'dark' : ''}>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h2 className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Stock & Finance</h2>
          <p className={isDark ? 'text-gray-400 mt-1' : 'text-gray-600 mt-1'}>Inventory management with loan tracking</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleClearAllStock}
            className="bg-red-500/10 text-red-500 px-6 py-3 rounded-xl hover:bg-red-500 hover:text-white transition-all duration-300 font-semibold flex items-center space-x-2 active:scale-95"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span className="hidden sm:inline">Clear Stock</span>
          </button>
          <button
            onClick={() => setShowForm(true)}
            className="bg-indigo-600 text-white px-8 py-3 rounded-xl hover:bg-indigo-700 transition-all duration-300 font-semibold shadow-lg shadow-indigo-200 dark:shadow-none flex items-center space-x-2 active:scale-95 hover:translate-y-[-2px]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>Add New Stock</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className={`p-6 rounded-2xl border transition-all duration-300 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl text-indigo-600">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <div>
              <p className={`text-sm font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Items Count</p>
              <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stocks.filter(s => s.quantity > 0).length} Available</p>
            </div>
          </div>
        </div>
        <div className={`p-6 rounded-2xl border transition-all duration-300 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-rose-100 dark:bg-rose-900/30 rounded-xl text-rose-600">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <div>
              <p className={`text-sm font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Pending Loans</p>
              <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Rs. {totalBalanceDue.toLocaleString()}</p>
            </div>
          </div>
        </div>
        <div className={`p-6 rounded-2xl border transition-all duration-300 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl text-emerald-600">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <div>
              <p className={`text-sm font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Actual Profit</p>
              <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Rs. {sales.filter(s => s.is_paid).reduce((acc, curr) => acc + curr.profit, 0).toLocaleString()}</p>
            </div>
          </div>
        </div>
        <div className={`p-6 rounded-2xl border transition-all duration-300 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-xl text-amber-600">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <div>
              <p className={`text-sm font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Sold</p>
              <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{sales.reduce((acc, curr) => acc + curr.quantity_sold, 0)} Pcs</p>
            </div>
          </div>
        </div>
      </div>

      {/* SEARCH BAR SECTION */}
      <div className={`p-6 mb-8 rounded-3xl border transition-all duration-300 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <svg className={`w-5 h-5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            placeholder="Search customer name to see their full history..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-12 pr-4 py-4 rounded-2xl border outline-none transition-all focus:ring-2 focus:ring-indigo-500 ${isDark ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-500' : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-300">
          <div className={`rounded-3xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto transition-all duration-300 ${isDark ? 'bg-gray-800' : 'bg-white'}`}>
            <div className={`p-8 border-b flex justify-between items-center ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
              <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Add New Stock Arrival</h3>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Stock/Product Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                    placeholder="e.g. Lawn Print A"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Category *</label>
                  <input
                    list="categories-list"
                    required
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                    placeholder="Type or select..."
                  />
                  <datalist id="categories-list">
                    {categories.map(cat => <option key={cat} value={cat} />)}
                  </datalist>
                </div>
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Quantity (Pieces) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Purchase Price (Per Piece) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={formData.purchase_price}
                    onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Sale Price (Per Piece) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={formData.sale_price}
                    onChange={(e) => setFormData({ ...formData, sale_price: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Total Purchase Cost</label>
                  <input
                    type="text"
                    readOnly
                    value={`Rs. ${formData.total_purchase_price}`}
                    className={`w-full px-4 py-3 border rounded-xl bg-gray-100 dark:bg-gray-600/50 cursor-not-allowed ${isDark ? 'text-gray-400 border-gray-600' : 'text-gray-500 border-gray-200'}`}
                  />
                </div>
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Potential Profit</label>
                  <input
                    type="text"
                    readOnly
                    value={`Rs. ${formData.total_profit}`}
                    className={`w-full px-4 py-3 border rounded-xl font-bold ${parseFloat(formData.total_profit) >= 0 ? 'text-emerald-500' : 'text-rose-500'} bg-gray-100 dark:bg-gray-600/50 cursor-not-allowed border-gray-200 dark:border-gray-600`}
                  />
                </div>
              </div>

              <div className="flex space-x-4 pt-6">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className={`flex-1 px-6 py-4 rounded-xl font-semibold transition-all ${isDark ? 'bg-gray-700 text-white hover:bg-gray-600' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-[2] px-6 py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 dark:shadow-none transition-all active:scale-95"
                >
                  Confirm & Add Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSellModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-300">
          <div className={`rounded-3xl shadow-2xl w-full max-w-lg transition-all duration-300 ${isDark ? 'bg-gray-800' : 'bg-white'}`}>
            <div className={`p-8 border-b flex justify-between items-center ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
              <div>
                <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Sell Item</h3>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{selectedStock?.name} ({selectedStock?.category})</p>
              </div>
              <button onClick={() => setShowSellModal(false)} className="text-gray-400 hover:text-gray-600"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            </div>
            <form onSubmit={handleSell} className="p-8 space-y-6">
              <div className="flex items-center space-x-2 bg-gray-100 dark:bg-gray-700 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setSellMode('cash')}
                  className={`flex-1 py-3 rounded-xl font-bold transition-all ${sellMode === 'cash' ? 'bg-emerald-600 text-white shadow-lg' : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600'}`}
                >
                  Cash Sale
                </button>
                <button
                  type="button"
                  onClick={() => setSellMode('credit')}
                  className={`flex-1 py-3 rounded-xl font-bold transition-all ${sellMode === 'credit' ? 'bg-amber-500 text-white shadow-lg' : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600'}`}
                >
                  Full Loan
                </button>
                <button
                  type="button"
                  onClick={() => setSellMode('partial')}
                  className={`flex-1 py-3 rounded-xl font-bold transition-all ${sellMode === 'partial' ? 'bg-indigo-600 text-white shadow-lg' : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600'}`}
                >
                  Partial Pay
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Qty *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={selectedStock?.quantity}
                    value={sellData.quantity_sold}
                    onChange={(e) => setSellData({ ...sellData, quantity_sold: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                  />
                </div>
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Price/Pc *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={sellData.sale_price_per_piece}
                    onChange={(e) => setSellData({ ...sellData, sale_price_per_piece: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                  />
                </div>
              </div>

              {sellMode === 'partial' && (
                <div className="animate-in fade-in slide-in-from-top-2">
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Amount Paid Now *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    max={sellData.quantity_sold * sellData.sale_price_per_piece}
                    value={sellData.amount_paid}
                    onChange={(e) => setSellData({ ...sellData, amount_paid: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                    placeholder="Enter amount paid today..."
                  />
                </div>
              )}

              <div className="animate-in fade-in slide-in-from-top-2">
                <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Customer Name *</label>
                <input
                  type="text"
                  required
                  value={sellData.customer_name}
                  onChange={(e) => setSellData({ ...sellData, customer_name: e.target.value })}
                  className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                  placeholder="e.g. John Doe"
                />
              </div>

              {sellMode !== 'cash' && (
                <div className="animate-in slide-in-from-top-2">
                  <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Expected Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={sellData.due_date}
                    onChange={(e) => setSellData({ ...sellData, due_date: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                  />
                  <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800">
                    <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 text-center">
                      Remaining Balance: Rs. {
                        sellMode === 'credit'
                          ? (sellData.quantity_sold * sellData.sale_price_per_piece).toLocaleString()
                          : (sellData.quantity_sold * sellData.sale_price_per_piece - parseFloat(sellData.amount_paid || 0)).toLocaleString()
                      }
                    </p>
                  </div>
                </div>
              )}

              <div className="pt-2">
                <div className="flex justify-between mb-4 text-lg">
                  <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Total Invoice:</span>
                  <span className={`font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Rs. {(sellData.quantity_sold * sellData.sale_price_per_piece).toLocaleString()}</span>
                </div>
                <button
                  type="submit"
                  className={`w-full px-6 py-4 text-white rounded-xl font-bold shadow-lg transition-all active:scale-95 ${sellMode === 'cash' ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200' :
                      sellMode === 'credit' ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-200' :
                        'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200'
                    } dark:shadow-none`}
                >
                  Confirm {sellMode === 'cash' ? 'Cash Sale' : sellMode === 'credit' ? 'Full Loan' : 'Partial Sale'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPaymentModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-300">
          <div className={`rounded-3xl shadow-2xl w-full max-w-md transition-all duration-300 ${isDark ? 'bg-gray-800' : 'bg-white'}`}>
            <div className={`p-8 border-b flex justify-between items-center ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
              <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Add Payment</h3>
              <button onClick={() => setShowPaymentModal(false)} className="text-gray-400 hover:text-gray-600"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            </div>
            <form onSubmit={handlePayment} className="p-8 space-y-6">
              <div>
                <label className={`block text-sm font-semibold mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Payment Amount (Max: Rs. {paymentData.balance_due.toLocaleString()}) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={paymentData.balance_due}
                  step="0.01"
                  value={paymentData.amount}
                  onChange={(e) => setPaymentData({ ...paymentData, amount: e.target.value })}
                  className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all ${isDark ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                  placeholder="Enter amount..."
                />
              </div>
              <button
                type="submit"
                className="w-full px-6 py-4 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 dark:shadow-none transition-all active:scale-95 hover:bg-indigo-700"
              >
                Confirm Payment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Stock Inventory Section */}
      <div className={`rounded-3xl shadow-sm border overflow-hidden transition-all duration-300 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className={`${isDark ? 'bg-gray-700/50 text-gray-300' : 'bg-gray-50 text-gray-500'} text-sm font-semibold uppercase tracking-wider`}>
                <th className="px-8 py-5">Item Name</th>
                <th className="px-8 py-5">Category</th>
                <th className="px-8 py-5 text-center">In Stock</th>
                <th className="px-8 py-5">Purchase</th>
                <th className="px-8 py-5">Target Sale</th>
                <th className="px-8 py-5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-gray-700' : 'divide-gray-200'}`}>
              {stocks.length === 0 ? (
                <tr>
                  <td colSpan="6" className={`px-8 py-20 text-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                    <p className="text-xl">No stock records found yet</p>
                  </td>
                </tr>
              ) : (
                stocks.map((stock) => (
                  <tr key={stock.id} className="group hover:bg-indigo-50/30 dark:hover:bg-indigo-900/10 transition-colors duration-200">
                    <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stock.name}</td>
                    <td className="px-8 py-5">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-600'}`}>{stock.category}</span>
                    </td>
                    <td className={`px-8 py-5 font-semibold text-center ${stock.quantity === 0 ? 'text-red-500' : isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
                      {stock.quantity === 0 ? 'Out of Stock' : `${stock.quantity} pcs`}
                    </td>
                    <td className={`px-8 py-5 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>Rs. {stock.purchase_price.toLocaleString()}</td>
                    <td className={`px-8 py-5 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>Rs. {stock.sale_price.toLocaleString()}</td>
                    <td className="px-8 py-5 text-center flex items-center justify-center space-x-2">
                      <button
                        onClick={() => openSellModal(stock)}
                        disabled={stock.quantity === 0}
                        className={`px-4 py-2 rounded-lg font-bold transition-all ${stock.quantity === 0 ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-emerald-100 text-emerald-600 hover:bg-emerald-200 dark:bg-emerald-900/20 dark:hover:bg-emerald-900/40'}`}
                      >
                        Sell
                      </button>
                      <button
                        onClick={() => handleDelete(stock.id)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sales Sections Tabs */}
      <div className={`mt-12 flex justify-between items-end border-b ${isDark ? 'border-gray-700' : 'border-gray-200'} pb-2 mb-6`}>
        <div className={`flex space-x-4 overflow-x-auto w-full`}>
          <button
            onClick={() => setActiveTab('all')}
            className={`px-6 py-3 font-bold rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'all' ? (isDark ? 'bg-gray-800 text-indigo-400' : 'bg-gray-100 text-indigo-600') : (isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900')}`}
          >
            All Sales
          </button>
          <button
            onClick={() => setActiveTab('cash')}
            className={`px-6 py-3 font-bold rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'cash' ? (isDark ? 'bg-gray-800 text-emerald-400' : 'bg-gray-100 text-emerald-600') : (isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900')}`}
          >
            Completed Cash Sales
          </button>
          <button
            onClick={() => setActiveTab('loans')}
            className={`px-6 py-3 font-bold rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'loans' ? (isDark ? 'bg-gray-800 text-rose-400' : 'bg-gray-100 text-rose-600') : (isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900')}`}
          >
            Full Loans
          </button>
          <button
            onClick={() => setActiveTab('partial')}
            className={`px-6 py-3 font-bold rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'partial' ? (isDark ? 'bg-gray-800 text-amber-400' : 'bg-gray-100 text-amber-600') : (isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900')}`}
          >
            Partial Payments
          </button>
        </div>
        <button
          onClick={handleClearAllSales}
          className="ml-4 flex-shrink-0 bg-red-500/10 text-red-500 px-4 py-2 rounded-lg hover:bg-red-500 hover:text-white transition-all font-semibold flex items-center space-x-2 active:scale-95 text-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="hidden md:inline">Clear All Sales</span>
        </button>
      </div>

      {/* Full Loans Section */}
      {(activeTab === 'all' || activeTab === 'loans') && fullLoans.length > 0 && (
        <div className="mt-12">
          <div className="flex items-center space-x-3 mb-6">
            <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Full Loans</h3>
            <span className="bg-rose-100 text-rose-700 px-3 py-1 rounded-full text-sm font-bold">{fullLoans.length} Pending</span>
          </div>
          <div className={`rounded-3xl shadow-sm border border-rose-200 dark:border-rose-900/30 overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-white'}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-rose-50 dark:bg-rose-900/10 text-rose-700 dark:text-rose-400 text-sm font-semibold uppercase tracking-wider">
                    <th className="px-8 py-5">Customer</th>
                    <th className="px-8 py-5">Item</th>
                    <th className="px-8 py-5 text-center">Total Amount</th>
                    <th className="px-8 py-5">Due Date</th>
                    <th className="px-8 py-5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-gray-700' : 'divide-gray-200'}`}>
                  {fullLoans.map((sale) => (
                    <tr key={sale.id} className="hover:bg-rose-50/30 dark:hover:bg-rose-900/5 transition-colors">
                      <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{sale.customer_name}</td>
                      <td className={`px-8 py-5 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{sale.stock_name} ({sale.quantity_sold} pcs)</td>
                      <td className="px-8 py-5 text-center font-bold text-rose-500">Rs. {sale.total_sale_price.toLocaleString()}</td>
                      <td className="px-8 py-5">
                        <span className={`px-3 py-1 rounded-lg text-xs font-bold ${new Date(sale.due_date) < new Date() ? 'bg-red-100 text-red-600' : 'bg-rose-100 text-rose-600'}`}>
                          {sale.due_date}
                        </span>
                      </td>
                      <td className="px-8 py-5 text-center space-x-2">
                        <button
                          onClick={() => openPaymentModal(sale)}
                          className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 transition-all active:scale-95 shadow-lg shadow-indigo-100 dark:shadow-none"
                        >
                          Add Payment
                        </button>
                        <button
                          onClick={() => markAsPaid(sale.id)}
                          className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 transition-all active:scale-95 shadow-lg shadow-emerald-100 dark:shadow-none"
                        >
                          Mark as Paid
                        </button>
                        <button
                          onClick={() => handleDeleteSale(sale.id)}
                          className="p-2 text-red-500 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 rounded-lg transition-all"
                          title="Delete"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Partial Payments Section */}
      {(activeTab === 'all' || activeTab === 'partial') && partialPays.length > 0 && (
        <div className="mt-12">
          <div className="flex items-center space-x-3 mb-6">
            <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Partial Payments</h3>
            <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-sm font-bold">{partialPays.length} Pending</span>
          </div>
          <div className={`rounded-3xl shadow-sm border border-amber-200 dark:border-amber-900/30 overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-white'}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-amber-50 dark:bg-amber-900/10 text-amber-700 dark:text-amber-400 text-sm font-semibold uppercase tracking-wider">
                    <th className="px-8 py-5">Customer</th>
                    <th className="px-8 py-5">Item</th>
                    <th className="px-8 py-5 text-center">Paid</th>
                    <th className="px-8 py-5 text-center">Remaining</th>
                    <th className="px-8 py-5">Due Date</th>
                    <th className="px-8 py-5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-gray-700' : 'divide-gray-200'}`}>
                  {partialPays.map((sale) => (
                    <tr key={sale.id} className="hover:bg-amber-50/30 dark:hover:bg-amber-900/5 transition-colors">
                      <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{sale.customer_name}</td>
                      <td className={`px-8 py-5 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{sale.stock_name} ({sale.quantity_sold} pcs)</td>
                      <td className="px-8 py-5 text-center font-semibold text-emerald-600">Rs. {sale.amount_paid.toLocaleString()}</td>
                      <td className="px-8 py-5 text-center font-bold text-amber-500">Rs. {sale.balance_due.toLocaleString()}</td>
                      <td className="px-8 py-5">
                        <span className={`px-3 py-1 rounded-lg text-xs font-bold ${new Date(sale.due_date) < new Date() ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
                          {sale.due_date}
                        </span>
                      </td>
                      <td className="px-8 py-5 text-center space-x-2">
                        <button
                          onClick={() => openPaymentModal(sale)}
                          className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 transition-all active:scale-95 shadow-lg shadow-indigo-100 dark:shadow-none"
                        >
                          Add Payment
                        </button>
                        <button
                          onClick={() => markAsPaid(sale.id)}
                          className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 transition-all active:scale-95 shadow-lg shadow-emerald-100 dark:shadow-none"
                        >
                          Clear Balance
                        </button>
                        <button
                          onClick={() => handleDeleteSale(sale.id)}
                          className="p-2 text-red-500 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 rounded-lg transition-all"
                          title="Delete"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sales History Section */}
      {(activeTab === 'all' || activeTab === 'cash') && paidSales.length > 0 && (
        <div className="mt-12">
          <h3 className={`text-2xl font-bold mb-6 ${isDark ? 'text-white' : 'text-gray-900'}`}>Successful Sales & Profits</h3>
          <div className={`rounded-3xl shadow-sm border overflow-hidden transition-all duration-300 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className={`${isDark ? 'bg-gray-700/50 text-gray-300' : 'bg-gray-50 text-gray-500'} text-sm font-semibold uppercase tracking-wider`}>
                    <th className="px-8 py-5">Date</th>
                    <th className="px-8 py-5">Customer</th>
                    <th className="px-8 py-5">Item</th>
                    <th className="px-8 py-5">Category</th>
                    <th className="px-8 py-5 text-center">Qty</th>
                    <th className="px-8 py-5">Purchase</th>
                    <th className="px-8 py-5">Sale Price</th>
                    <th className="px-8 py-5">Profit</th>
                    <th className="px-8 py-5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-gray-700' : 'divide-gray-200'}`}>
                  {paidSales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className={`px-8 py-5 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{(sale.created_at || '').split('T')[0]}</td>
                      <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{sale.customer_name || 'N/A'}</td>
                      <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{sale.stock_name || '—'}</td>
                      <td className="px-8 py-5">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-600'}`}>{sale.stock_category || '—'}</span>
                      </td>
                      <td className={`px-8 py-5 text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{sale.quantity_sold}</td>
                      <td className={`px-8 py-5 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>Rs. {(sale.purchase_price_per_piece || 0).toLocaleString()}</td>
                      <td className={`px-8 py-5 font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Rs. {(sale.sale_price_per_piece || 0).toLocaleString()}</td>
                      <td className={`px-8 py-5 font-bold ${(sale.profit || 0) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>Rs. {(sale.profit || 0).toLocaleString()}</td>
                      <td className="px-8 py-5 text-center">
                        <button
                          onClick={() => handleDeleteSale(sale.id)}
                          className="p-2 text-red-500 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 rounded-lg transition-all"
                          title="Delete"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        </button>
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
  )
}

export default Stock
