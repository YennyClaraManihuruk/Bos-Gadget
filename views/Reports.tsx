
import React, { useState, useMemo } from 'react';
import { Sale, Product } from '../types';
import { DownloadIcon } from '../components/icons';

type ReportTab = 'penjualan' | 'labarugi' | 'stok' | 'produk';

interface ReportsProps {
    products: Product[];
    sales: Sale[];
}

const Reports: React.FC<ReportsProps> = ({ products, sales }) => {
    const [activeTab, setActiveTab] = useState<ReportTab>('penjualan');
    
    const formatCurrency = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value);
    const formatDate = (date: Date) => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);

    const LaporanPenjualan = () => (
        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                <tr>
                    <th className="px-6 py-3">Invoice</th>
                    <th className="px-6 py-3">Tanggal</th>
                    <th className="px-6 py-3">Customer</th>
                    <th className="px-6 py-3">Total</th>
                    <th className="px-6 py-3">Status Bayar</th>
                </tr>
            </thead>
            <tbody>
                {sales.slice().reverse().slice(0, 15).map(sale => (
                    <tr key={sale.invoiceNumber} className="bg-white border-b dark:bg-gray-800 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600">
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{sale.invoiceNumber}</td>
                        <td className="px-6 py-4">{formatDate(sale.date)}</td>
                        <td className="px-6 py-4">{sale.customer.name}</td>
                        <td className="px-6 py-4 font-semibold">{formatCurrency(sale.total)}</td>
                        <td className="px-6 py-4">{sale.paymentStatus.charAt(0).toUpperCase() + sale.paymentStatus.slice(1)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );

    const LaporanLabaRugi = () => {
        const { totalPenjualan, totalModal, labaKotor } = useMemo(() => {
            const totalPenjualan = sales.reduce((sum, sale) => sum + sale.total, 0);
            const totalModal = sales.reduce((sum, sale) => sum + sale.items.reduce((itemSum, item) => itemSum + item.purchasePrice * item.quantity, 0), 0);
            const labaKotor = totalPenjualan - totalModal;
            return { totalPenjualan, totalModal, labaKotor };
        }, [sales]);


        return (
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                    <h3 className="font-semibold text-gray-600 dark:text-gray-300">Total Penjualan</h3>
                    <p className="text-3xl font-bold text-blue-600 dark:text-blue-400 mt-2">{formatCurrency(totalPenjualan)}</p>
                </div>
                <div className="p-6 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                    <h3 className="font-semibold text-gray-600 dark:text-gray-300">Total Modal (HPP)</h3>
                    <p className="text-3xl font-bold text-red-600 dark:text-red-400 mt-2">{formatCurrency(totalModal)}</p>
                </div>
                <div className="p-6 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                    <h3 className="font-semibold text-gray-600 dark:text-gray-300">Laba Kotor</h3>
                    <p className="text-3xl font-bold text-green-600 dark:text-green-400 mt-2">{formatCurrency(labaKotor)}</p>
                </div>
            </div>
        );
    };
    
    const StokHampirHabis = () => (
        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                <tr>
                    <th className="px-6 py-3">SKU</th>
                    <th className="px-6 py-3">Produk</th>
                    <th className="px-6 py-3">Stok Saat Ini</th>
                    <th className="px-6 py-3">Stok Minimum</th>
                </tr>
            </thead>
            <tbody>
                {products.filter(p => p.stock <= p.minStock).map(product => (
                    <tr key={product.id} className="bg-white border-b dark:bg-gray-800 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600">
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{product.id}</td>
                        <td className="px-6 py-4">{product.brand} {product.model}</td>
                        <td className="px-6 py-4 text-red-500 font-bold">{product.stock}</td>
                        <td className="px-6 py-4">{product.minStock}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
    
    const LaporanProduk = () => {
        const productSales = useMemo(() => {
            const salesCount = sales.flatMap(s => s.items).reduce((acc, item) => {
                acc[item.id] = (acc[item.id] || 0) + item.quantity;
                return acc;
            }, {} as Record<string, number>);

            const soldProducts = Object.keys(salesCount).map(id => ({
                product: products.find(p => p.id === id),
                quantity: salesCount[id]
            })).filter(item => item.product);
            
            soldProducts.sort((a,b) => b.quantity - a.quantity);
            
            const soldProductIds = new Set(soldProducts.map(p => p.product!.id));
            const idleProducts = products.filter(p => !soldProductIds.has(p.id));

            return { top: soldProducts.slice(0, 10), idle: idleProducts };
        }, [sales, products]);

        return (
            <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                    <h3 className="font-semibold mb-4 text-lg">Produk Terlaris</h3>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
                        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                                <tr>
                                    <th className="px-6 py-3">Produk</th>
                                    <th className="px-6 py-3">Terjual</th>
                                </tr>
                            </thead>
                            <tbody>
                                {productSales.top.map(({ product, quantity }) => (
                                    <tr key={product!.id} className="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600">
                                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{product!.brand} {product!.model}</td>
                                        <td className="px-6 py-4">{quantity} unit</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div>
                    <h3 className="font-semibold mb-4 text-lg">Produk Menganggur</h3>
                     <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
                        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                                <tr>
                                    <th className="px-6 py-3">Produk</th>
                                    <th className="px-6 py-3">Stok</th>
                                </tr>
                            </thead>
                            <tbody>
                                {productSales.idle.map(product => (
                                    <tr key={product.id} className="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600">
                                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{product.brand} {product.model}</td>
                                        <td className="px-6 py-4">{product.stock} unit</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        );
    };


    const renderContent = () => {
        switch (activeTab) {
            case 'penjualan': return <LaporanPenjualan />;
            case 'labarugi': return <LaporanLabaRugi />;
            case 'stok': return <StokHampirHabis />;
            case 'produk': return <LaporanProduk />;
            default: return null;
        }
    };
    
    const TabButton: React.FC<{tab: ReportTab, label: string}> = ({tab, label}) => (
        <button 
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium rounded-md ${activeTab === tab ? 'bg-indigo-600 text-white' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
        >
            {label}
        </button>
    )

    return (
         <div className="p-4 md:p-8">
            <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
                <h1 className="text-3xl font-bold text-gray-800 dark:text-white">Laporan</h1>
                <button className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 whitespace-nowrap">
                    <DownloadIcon className="w-5 h-5" />
                    Export ke Excel/PDF
                </button>
            </div>

            <div className="mb-6 flex flex-wrap items-center gap-2 p-2 bg-gray-100 dark:bg-gray-800 rounded-lg">
                <TabButton tab="penjualan" label="Laporan Penjualan" />
                <TabButton tab="labarugi" label="Laporan Laba/Rugi" />
                <TabButton tab="stok" label="Stok Hampir Habis" />
                <TabButton tab="produk" label="Laporan Produk" />
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-x-auto">
                {renderContent()}
            </div>
        </div>
    )
};

export default Reports;
