
import React, { useState } from 'react';
import { DashboardIcon, BoxIcon, ShoppingCartIcon, FileTextIcon } from './components/icons';
import Dashboard from './views/Dashboard';
import MasterData from './views/MasterData';
import Sales from './views/Sales';
import Reports from './views/Reports';
import VoiceAgent from './components/VoiceAgent';
import { mockProducts, mockSales } from './data/mockData';
import { Product, Sale } from './types';

type View = 'dashboard' | 'masterdata' | 'sales' | 'reports';

const App: React.FC = () => {
    const [activeView, setActiveView] = useState<View>('dashboard');
    // Lifted state for the entire application
    const [products, setProducts] = useState<Product[]>(mockProducts);
    const [sales, setSales] = useState<Sale[]>(mockSales);

    const renderView = () => {
        switch (activeView) {
            case 'dashboard':
                return <Dashboard products={products} sales={sales} />;
            case 'masterdata':
                return <MasterData products={products} setProducts={setProducts} />;
            case 'sales':
                return <Sales products={products} setProducts={setProducts} sales={sales} setSales={setSales} />;
            case 'reports':
                return <Reports products={products} sales={sales} />;
            default:
                return <Dashboard products={products} sales={sales} />;
        }
    };

    const NavItem: React.FC<{ view: View; label: string; icon: React.ReactNode }> = ({ view, label, icon }) => (
        <li>
            <a
                href="#"
                onClick={(e) => {
                    e.preventDefault();
                    setActiveView(view);
                }}
                className={`flex items-center p-3 rounded-lg text-gray-900 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-700 group ${
                    activeView === view ? 'bg-gray-200 dark:bg-gray-700' : ''
                }`}
            >
                {icon}
                <span className="flex-1 ms-3 whitespace-nowrap">{label}</span>
            </a>
        </li>
    );

    return (
        <div className="flex h-screen bg-gray-100 dark:bg-gray-900">
            <aside className="w-64 flex-shrink-0" aria-label="Sidebar">
                <div className="h-full px-3 py-4 overflow-y-auto bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700">
                    <div className="flex items-center ps-2.5 mb-5">
                        <svg className="h-8 w-8 text-indigo-500 mr-2" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h4Z"/><path d="M12 18h.01"/></svg>
                        <span className="self-center text-2xl font-semibold whitespace-nowrap dark:text-white">SiBos<span className="text-indigo-500">Gadget</span></span>
                    </div>
                    <ul className="space-y-2 font-medium">
                        <NavItem view="dashboard" label="Dashboard" icon={<DashboardIcon className="w-5 h-5 text-gray-500 transition duration-75 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white" />} />
                        <NavItem view="masterdata" label="Master Data" icon={<BoxIcon className="w-5 h-5 text-gray-500 transition duration-75 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white" />} />
                        <NavItem view="sales" label="Penjualan (POS)" icon={<ShoppingCartIcon className="w-5 h-5 text-gray-500 transition duration-75 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white" />} />
                        <NavItem view="reports" label="Laporan" icon={<FileTextIcon className="w-5 h-5 text-gray-500 transition duration-75 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white" />} />
                    </ul>
                </div>
            </aside>

            <main className="flex-1 overflow-y-auto relative">
                {renderView()}
                {/* VoiceAgent now receives live data */}
                <VoiceAgent products={products} sales={sales} />
            </main>
        </div>
    );
};

export default App;
