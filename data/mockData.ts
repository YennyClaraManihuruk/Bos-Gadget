
import { Product, DeviceType, ProductQuality, ProductStatus, Sale, Customer, PaymentMethod, PaymentStatus, CartItem } from '../types';

export const mockProducts: Product[] = [
  {
    id: 'SBG-HP-APL-15PM',
    deviceType: DeviceType.Handphone,
    brand: 'Apple',
    model: 'iPhone 15 Pro Max',
    specifications: 'A17 Bionic, 256GB, Natural Titanium',
    quality: ProductQuality.Baru,
    purchasePrice: 18000000,
    sellPrice: 21000000,
    stock: 15,
    minStock: 5,
    status: ProductStatus.Tersedia,
    imageUrl: 'https://picsum.photos/seed/iphone15/400/400',
  },
  {
    id: 'SBG-HP-SAM-S24U',
    deviceType: DeviceType.Handphone,
    brand: 'Samsung',
    model: 'Galaxy S24 Ultra',
    specifications: 'Snapdragon 8 Gen 3, 512GB, Titanium Gray',
    quality: ProductQuality.Baru,
    purchasePrice: 19500000,
    sellPrice: 22500000,
    stock: 12,
    minStock: 5,
    status: ProductStatus.Tersedia,
    imageUrl: 'https://picsum.photos/seed/s24ultra/400/400',
  },
  {
    id: 'SBG-LP-APL-MBAPM3',
    deviceType: DeviceType.Laptop,
    brand: 'Apple',
    model: 'MacBook Pro M3',
    specifications: '14-inch, M3 Pro, 16GB RAM, 1TB SSD',
    quality: ProductQuality.Baru,
    purchasePrice: 32000000,
    sellPrice: 35000000,
    stock: 8,
    minStock: 3,
    status: ProductStatus.Tersedia,
    imageUrl: 'https://picsum.photos/seed/macbookm3/400/400',
  },
  {
    id: 'SBG-LP-AS-ROGZ13',
    deviceType: DeviceType.Laptop,
    brand: 'ASUS',
    model: 'ROG Zephyrus G14',
    specifications: 'Ryzen 9, RTX 4070, 32GB RAM, 1TB SSD',
    quality: ProductQuality.Baru,
    purchasePrice: 28000000,
    sellPrice: 31500000,
    stock: 4,
    minStock: 2,
    status: ProductStatus.Tersedia,
    imageUrl: 'https://picsum.photos/seed/zephyrusg14/400/400',
  },
  {
    id: 'SBG-TB-SAM-TABS9',
    deviceType: DeviceType.Tablet,
    brand: 'Samsung',
    model: 'Galaxy Tab S9',
    specifications: '11-inch, 256GB, Wi-Fi',
    quality: ProductQuality.Baru,
    purchasePrice: 11000000,
    sellPrice: 13000000,
    stock: 20,
    minStock: 10,
    status: ProductStatus.Tersedia,
    imageUrl: 'https://picsum.photos/seed/tabs9/400/400',
  },
   {
    id: 'SBG-TB-APL-IPAP5',
    deviceType: DeviceType.Tablet,
    brand: 'Apple',
    model: 'iPad Air 5',
    specifications: 'M1 Chip, 256GB, Wi-Fi + Cellular',
    quality: ProductQuality.Bekas,
    purchasePrice: 8000000,
    sellPrice: 10500000,
    stock: 1,
    minStock: 1,
    status: ProductStatus.Tersedia,
    imageUrl: 'https://picsum.photos/seed/ipadair5/400/400',
  },
  {
    id: 'SBG-HP-GOO-PX8',
    deviceType: DeviceType.Handphone,
    brand: 'Google',
    model: 'Pixel 8',
    specifications: 'Tensor G3, 128GB, Obsidian',
    quality: ProductQuality.Baru,
    purchasePrice: 9000000,
    sellPrice: 11000000,
    stock: 0,
    minStock: 5,
    status: ProductStatus.Habis,
    imageUrl: 'https://picsum.photos/seed/pixel8/400/400',
  }
];

export const mockSales: Sale[] = Array.from({ length: 50 }, (_, i) => {
    const product = mockProducts[i % mockProducts.length];
    const quantity = Math.floor(Math.random() * 2) + 1;
    const saleDate = new Date(2023, Math.floor(i / 5), (i % 28) + 1);

    return {
        invoiceNumber: `INV/SBG/${saleDate.getFullYear()}/${String(saleDate.getMonth() + 1).padStart(2, '0')}/${String(i + 1).padStart(3, '0')}`,
        date: saleDate,
        customer: {
            name: `Customer ${i + 1}`,
            address: 'Jalan Mock Data No. 123',
            phone: '08123456789'
        },
        items: [{ ...product, quantity }],
        total: product.sellPrice * quantity,
        paymentMethod: Object.values(PaymentMethod)[i % 3],
        paymentStatus: Object.values(PaymentStatus)[i % 3],
        shippingReceipt: `JNE-MOCK-${Date.now() + i}`
    }
});
