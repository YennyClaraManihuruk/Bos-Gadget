
export enum DeviceType {
  Handphone = 'handphone',
  Laptop = 'laptop',
  Tablet = 'tablet',
}

export enum ProductQuality {
  Baru = 'baru',
  Bekas = 'bekas',
}

export enum ProductStatus {
  Tersedia = 'tersedia',
  Habis = 'habis',
  Dipesan = 'dipesan',
}

export interface Product {
  id: string; // SKU: SBG-[Jenis]-[Merk]-[Model]
  deviceType: DeviceType;
  brand: string;
  model: string;
  specifications: string;
  quality: ProductQuality;
  purchasePrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  status: ProductStatus;
  imageUrl: string;
}

export enum PaymentMethod {
    Tunai = 'tunai',
    Transfer = 'transfer',
    Kartu = 'kartu',
}

export enum PaymentStatus {
    Lunas = 'lunas',
    DP = 'dp',
    Tunggak = 'tunggak',
}

export interface CartItem extends Product {
    quantity: number;
}

export interface Customer {
    name: string;
    address: string;
    phone: string;
}

export interface Sale {
    invoiceNumber: string; // INV/SBG/YYYY/MM/NNN
    date: Date;
    customer: Customer;
    items: CartItem[];
    total: number;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    shippingReceipt?: string;
}
