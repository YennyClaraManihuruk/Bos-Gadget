
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import DashboardCard from '../components/DashboardCard';
import { ShoppingCartIcon, BoxIcon, FileTextIcon } from '../components/icons';
import { Product, Sale } from '../types';

interface DashboardProps {
    products: Product[];
    sales: Sale[];
}

const Dashboard: React.FC<DashboardProps> = ({ products, sales }) => {
    const totalSales = sales.reduce((sum, sale) => sum + sale.total, 0);
    const totalProfit = sales.reduce((sum, sale) => {
        const cost = sale.items.reduce((itemSum, item) => itemSum + (item.purchasePrice * item.quantity), 0);
        return sum + (sale.total - cost);
    }, 0);
    const lowStockItems = products.filter(p => p.stock <= p.minStock).length;
    
    const getTopProduct = (): Product | null => {
        const salesCount = sales.flatMap(s => s.items).reduce((acc, item) => {
            acc[item.id] = (acc[item.id] || 0) + item.quantity;
            return acc;
        }, {} as Record<string, number>);

        const topProductId = Object.keys(salesCount).sort((a, b) => salesCount[b] - salesCount[a])[0];
        return products.find(p => p.id === topProductId) || null;
    };

    const topProduct = getTopProduct();

    const salesByMonth = sales.reduce((acc, sale) => {
        const month = sale.date.toLocaleString('default', { month: 'short' });
        const year = sale.date.getFullYear();
        const key = `${month} ${year}`;
        if (!acc[key]) {
            acc[key] = { name: month, Penjualan: 0, Laba: 0, date: sale.date };
        }
        acc[key].Penjualan += sale.total;
        const cost = sale.items.reduce((itemSum, item) => itemSum + (item.purchasePrice * item.quantity), 0);
        acc[key].Laba += (sale.total - cost);
        return acc;
    }, {} as Record<string, {name: string, Penjualan: number, Laba: number, date: Date}>);

    const chartData = (Object.values(salesByMonth) as {name: string, Penjualan: number, Laba: number, date: Date}[])
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .slice(-6); // Last 6 months

    const formatCurrency = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value);

    return (
        <div className="p-4 md:p-8 space-y-8">
            <h1 className="text-3xl font-bold text-gray-800 dark:text-white">Dashboard</h1>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <DashboardCard title="Total Penjualan (Bulan Ini)" value={formatCurrency(totalSales / 12)} icon={<ShoppingCartIcon className="w-6 h-6 text-white"/>} color="bg-blue-500" />
                <DashboardCard title="Total Laba (Bulan Ini)" value={formatCurrency(totalProfit / 12)} icon={<FileTextIcon className="w-6 h-6 text-white"/>} color="bg-green-500" />
                <DashboardCard title="Stok Hampir Habis" value={lowStockItems.toString()} icon={<BoxIcon className="w-6 h-6 text-white"/>} color="bg-yellow-500" />
                <DashboardCard title="Produk Terlaris" value={topProduct?.model || 'N/A'} icon={<ShoppingCartIcon className="w-6 h-6 text-white"/>} color="bg-red-500" />
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold text-gray-800 dark:text-white mb-4">Analisis Penjualan (6 Bulan Terakhir)</h2>
                <div style={{ width: '100%', height: 400 }}>
                    <ResponsiveContainer>
                        <BarChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)"/>
                            <XAxis dataKey="name" stroke="rgb(156 163 175)"/>
                            <YAxis tickFormatter={(value) => new Intl.NumberFormat('id-ID', { notation: 'compact', compactDisplay: 'short' }).format(Number(value))} stroke="rgb(156 163 175)"/>
                            <Tooltip
                                contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', border: 'none', borderRadius: '0.5rem' }}
                                labelStyle={{ color: '#fff' }}
                                formatter={(value: number) => formatCurrency(value)}
                            />
                            <Legend />
                            <Bar dataKey="Penjualan" fill="#3b82f6" name="Penjualan" radius={[4, 4, 0, 0]}/>
                            <Bar dataKey="Laba" fill="#22c55e" name="Laba" radius={[4, 4, 0, 0]}/>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
