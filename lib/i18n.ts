import type { SupportedLanguage } from '@/lib/db/types';

export interface Translations {
  appName: string;
  tagline: string;
  testDataBadge: string;
  nav: {
    dashboard: string;
    customers: string;
    orders: string;
    khata: string;
    collections: string;
    deliveries: string;
    memory: string;
    settings: string;
  };
  kpis: {
    totalSales: string;
    totalOutstanding: string;
    todaysOrders: string;
    pendingDeliveries: string;
    paymentsCollected: string;
    pendingCollections: string;
  };
  common: {
    refresh: string;
    save: string;
    cancel: string;
    confirm: string;
    edit: string;
    delete: string;
    searchPlaceholder: string;
    loading: string;
    language: string;
    quickActions: string;
    newOrderDraft: string;
    recordPayment: string;
    addCustomer: string;
    addPromise: string;
  };
  memoryTitle: string;
  memorySubtitle: string;
}

export const DICTIONARY: Record<SupportedLanguage, Translations> = {
  en: {
    appName: 'ParaKhata',
    tagline: 'Smart Digital Ledger for Local Retailers',
    testDataBadge: 'TEST DATA ONLY',
    nav: {
      dashboard: 'Dashboard',
      customers: 'Customers',
      orders: 'Orders',
      khata: 'Digital Khata',
      collections: 'Collections',
      deliveries: 'Deliveries',
      memory: 'Customer Memory',
      settings: 'Settings',
    },
    kpis: {
      totalSales: 'Total Sales',
      totalOutstanding: 'Total Outstanding Credit',
      todaysOrders: "Today's Orders",
      pendingDeliveries: 'Pending Deliveries',
      paymentsCollected: 'Payments Collected',
      pendingCollections: 'Pending Collections',
    },
    common: {
      refresh: 'Refresh',
      save: 'Save',
      cancel: 'Cancel',
      confirm: 'Confirm',
      edit: 'Edit',
      delete: 'Delete',
      searchPlaceholder: 'Search customer, item, or phone...',
      loading: 'Loading...',
      language: 'Language',
      quickActions: 'Quick Actions',
      newOrderDraft: 'New Order Draft',
      recordPayment: 'Record Payment',
      addCustomer: 'Add Customer',
      addPromise: 'Add Promise',
    },
    memoryTitle: 'WHAT DOES PARAKHATA REMEMBER?',
    memorySubtitle: 'Isolated per customer inside your shop Geniffy space.',
  },
  bn: {
    appName: 'পাড়াখাতা (ParaKhata)',
    tagline: 'পাড়ার দোকানের স্মার্ট ডিজিটাল খাতা',
    testDataBadge: 'টেস্ট ডেটা',
    nav: {
      dashboard: 'ড্যাশবোর্ড',
      customers: 'ক্রেতা তালিকা',
      orders: 'অর্ডার',
      khata: 'ডিজিটাল খাতা',
      collections: 'বকেয়া আদায়',
      deliveries: 'ডেলিভারি ব্রিফিং',
      memory: 'ক্রেতার স্মৃতি',
      settings: 'সেটিংস',
    },
    kpis: {
      totalSales: 'মোট বিক্রি',
      totalOutstanding: 'মোট বাকি',
      todaysOrders: 'আজকের অর্ডার',
      pendingDeliveries: 'বাকি ডেলিভারি',
      paymentsCollected: 'মোট জমা',
      pendingCollections: 'আদায় বাকি',
    },
    common: {
      refresh: 'রিফ্রেশ',
      save: 'সেভ করুন',
      cancel: 'বাতিল',
      confirm: 'নিশ্চিত করুন',
      edit: 'এডিট',
      delete: 'মুছুন',
      searchPlaceholder: 'ক্রেতা, পণ্য বা ফোন খুঁজুন...',
      loading: 'লোড হচ্ছে...',
      language: 'ভাষা',
      quickActions: 'দ্রুত কাজ',
      newOrderDraft: 'নতুন অর্ডার খসড়া',
      recordPayment: 'জমা লিখুন',
      addCustomer: 'নতুন ক্রেতা',
      addPromise: 'পেমেন্ট প্রতিশ্রুতি',
    },
    memoryTitle: 'পাড়াখাতা কী মনে রেখেছে?',
    memorySubtitle: 'দোকানের Geniffy স্পেসের মধ্যে প্রতিটি ক্রেতার তথ্য আলাদা রাখা হয়।',
  },
  hi: {
    appName: 'पाड़ाखाता (ParaKhata)',
    tagline: 'स्थानीय दुकानदारों के लिए स्मार्ट डिजिटल खाता',
    testDataBadge: 'केवल टेस्ट डेटा',
    nav: {
      dashboard: 'डैशबोर्ड',
      customers: 'ग्राहक',
      orders: 'ऑर्डर',
      khata: 'डिजिटल खाता',
      collections: 'वसूली',
      deliveries: 'डिलीवरी ब्रीफिंग',
      memory: 'ग्राहक मेमोरी',
      settings: 'सेटिंग्स',
    },
    kpis: {
      totalSales: 'कुल बिक्री',
      totalOutstanding: 'कुल बकाया',
      todaysOrders: 'आज के ऑर्डर',
      pendingDeliveries: 'बाकी डिलीवरी',
      paymentsCollected: 'कुल वसूली',
      pendingCollections: 'बाकी वसूली',
    },
    common: {
      refresh: 'रिफ्रेश',
      save: 'सेव करें',
      cancel: 'रद्द करें',
      confirm: 'पुष्टि करें',
      edit: 'संपादित करें',
      delete: 'हटाएं',
      searchPlaceholder: 'ग्राहक, सामान या फोन खोजें...',
      loading: 'लोड हो रहा है...',
      language: 'भाषा',
      quickActions: 'त्वरित कार्य',
      newOrderDraft: 'नया ऑर्डर ड्राफ्ट',
      recordPayment: 'भुगतान दर्ज करें',
      addCustomer: 'नया ग्राहक',
      addPromise: 'भुगतान वादा',
    },
    memoryTitle: 'पाड़ाखाता क्या याद रखता है?',
    memorySubtitle: 'दुकान के Geniffy स्पेस में हर ग्राहक का रिकॉर्ड अलग रखा जाता है।',
  },
};

export function getTranslations(lang: SupportedLanguage): Translations {
  return DICTIONARY[lang] || DICTIONARY.en;
}
