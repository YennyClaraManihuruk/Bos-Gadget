
import React, { useState } from 'react';
import { Product, CartItem, Customer, PaymentMethod, Sale, PaymentStatus } from '../types';
import { TrashIcon, PlusCircleIcon } from '../components/icons';

interface SalesProps {
    products: Product[];
    setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
    sales: Sale[];
    setSales: React.Dispatch<React.SetStateAction<Sale[]>>;
}

const Sales: React.FC<SalesProps> = ({ products, setProducts, sales, setSales }) => {
    const [cart, setCart] = useState<CartItem[]>([]);
    const [customer, setCustomer] = useState<Customer>({ name: '', address: '', phone: '' });
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.Tunai);
    const [searchTerm, setSearchTerm] = useState('');

    const availableProducts = products.filter(p => p.stock > 0);

    const addToCart = (product: Product) => {
        setCart(prevCart => {
            const existingItem = prevCart.find(item => item.id === product.id);
            if (existingItem) {
                if (existingItem.quantity >= product.stock) {
                    alert(`Stok tidak cukup! Hanya tersisa ${product.stock}`);
                    return prevCart;
                }
                return prevCart.map(item =>
                    item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
                );
            }
            return [...prevCart, { ...product, quantity: 1 }];
        });
    };

    const updateQuantity = (productId: string, quantity: number) => {
        if (quantity < 1) {
            removeFromCart(productId);
            return;
        }
        
        const product = products.find(p => p.id === productId);
        if (product && quantity > product.stock) {
            alert(`Stok tidak cukup! Hanya tersisa ${product.stock}`);
            return;
        }

        setCart(cart.map(item => item.id === productId ? { ...item, quantity } : item));
    };
    
    const removeFromCart = (productId: string) => {
        setCart(cart.filter(item => item.id !== productId));
    };
    
    const formatCurrency = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value);
    const total = cart.reduce((sum, item) => sum + item.sellPrice * item.quantity, 0);

    const handleCheckout = () => {
        if (cart.length === 0) {
            alert("Keranjang belanja kosong!");
            return;
        }
        if (!customer.name || !customer.phone) {
            alert("Nama dan No. HP customer harus diisi!");
            return;
        }
        
        const invoiceNumber = `INV/SBG/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}/${String(Math.floor(Math.random()*10000)).padStart(4,'0')}`;
        
        const newSale: Sale = {
            invoiceNumber,
            date: new Date(),
            customer: { ...customer },
            items: [...cart],
            total: total,
            paymentMethod: paymentMethod,
            paymentStatus: PaymentStatus.Lunas, // Simplified for POS
            shippingReceipt: ''
        };

        // 1. Update Sales History
        setSales(prev => [...prev, newSale]);

        // 2. Update Product Stock
        const newProducts = products.map(p => {
            const cartItem = cart.find(c => c.id === p.id);
            if (cartItem) {
                return { ...p, stock: p.stock - cartItem.quantity };
            }
            return p;
        });
        setProducts(newProducts);

        alert(`Checkout Berhasil!\nInvoice: ${invoiceNumber}\nTotal: ${formatCurrency(total)}\nTerima kasih, ${customer.name}!`);
        
        // Reset state
        setCart([]);
        setCustomer({ name: '', address: '', phone: '' });
        setPaymentMethod(PaymentMethod.Tunai);
    };


    const filteredProducts = availableProducts.filter(p =>
        p.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.model.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    return (
        <div className="p-4 md:p-8 grid grid-cols-1 lg:grid-cols-3 gap-8 h-[calc(100vh-80px)]">
            {/* Product Selection */}
            <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-lg shadow-md flex flex-col">
                <div className="p-4 border-b dark:border-gray-700">
                    <input
                        type="text"
                        placeholder="Cari produk..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    />
                </div>
                <div className="p-4 overflow-y-auto flex-grow">
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                        {filteredProducts.map(product => (
                            <div key={product.id} onClick={() => addToCart(product)} className="cursor-pointer border dark:border-gray-700 rounded-lg p-3 text-center hover:shadow-lg hover:border-indigo-500 transition-all group">
                                <img src={product.imageUrl} alt={product.model} className="w-full h-24 object-cover rounded-md mb-2"/>
                                <p className="text-sm font-semibold text-gray-800 dark:text-white truncate group-hover:text-indigo-600">{product.brand} {product.model}</p>
                                <p className="text-xs text-gray-500">{formatCurrency(product.sellPrice)}</p>
                                <p className="text-xs text-gray-400 mt-1">Stok: {product.stock}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Cart & Checkout */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md flex flex-col">
                <div className="p-4 border-b dark:border-gray-700">
                    <h2 className="text-xl font-bold text-gray-800 dark:text-white">Keranjang</h2>
                </div>
                <div className="p-4 flex-grow overflow-y-auto space-y-3">
                    {cart.length === 0 ? (
                        <p className="text-center text-gray-500 dark:text-gray-400 mt-8">Keranjang belanja kosong</p>
                    ) : (
                        cart.map(item => (
                            <div key={item.id} className="flex items-center justify-between gap-2">
                                <div className="flex-grow">
                                    <p className="text-sm font-semibold text-gray-800 dark:text-white truncate">{item.brand} {item.model}</p>
                                    <p className="text-xs text-gray-500">{formatCurrency(item.sellPrice)}</p>
                                </div>
                                <input 
                                    type="number" 
                                    value={item.quantity}
                                    onChange={(e) => updateQuantity(item.id, parseInt(e.target.value, 10))}
                                    className="w-14 text-center rounded border-gray-300 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                />
                                <button onClick={() => removeFromCart(item.id)} className="p-1 text-red-500 hover:text-red-700"><TrashIcon className="w-4 h-4"/></button>
                            </div>
                        ))
                    )}
                </div>
                <div className="p-4 border-t dark:border-gray-700 space-y-4">
                     <div>
                        <h3 className="text-md font-semibold mb-2 dark:text-white">Data Customer</h3>
                        <input type="text" placeholder="Nama Customer" value={customer.name} onChange={e => setCustomer({...customer, name: e.target.value})} className="w-full mb-2 p-2 border rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white text-sm" />
                        <input type="text" placeholder="No. HP" value={customer.phone} onChange={e => setCustomer({...customer, phone: e.target.value})} className="w-full p-2 border rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white text-sm" />
                    </div>
                    <div>
                        <h3 className="text-md font-semibold mb-2 dark:text-white">Pembayaran</h3>
                        <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as PaymentMethod)} className="w-full p-2 border rounded-md dark:bg-gray-700 dark:border-gray-600 dark:text-white text-sm">
                            {Object.values(PaymentMethod).map(method => <option key={method} value={method}>{method.charAt(0).toUpperCase() + method.slice(1)}</option>)}
                        </select>
                    </div>
                    <div className="flex justify-between items-center text-lg font-bold dark:text-white">
                        <span>Total:</span>
                        <span>{formatCurrency(total)}</span>
                    </div>
                </div>
                 <div className="p-4">
                    <button onClick={handleCheckout} className="w-full py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-bold transition-colors">
                        PROSES PEMBAYARAN
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Sales;
