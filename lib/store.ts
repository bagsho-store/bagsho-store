export type Product = {
  id: string; name: string; category: string; price: number; compareAt?: number;
  stock: number; image: string; images?: string[]; description: string; active: boolean; placeholder?: boolean;
};
export type OrderItem = { productId: string; name: string; price: number; qty: number; options?: string; extra?: number };
export type Order = {
  id: string; createdAt: string; customerName: string; phone: string; governorate: string;
  address: string; notes?: string; items: OrderItem[]; total: number;
  paymentMethod: 'cod' | 'shamcash'; paymentStatus: 'unpaid' | 'pending_review' | 'paid';
  status: 'new' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled';
  proofName?: string; proofDataUrl?: string;
};
export type Settings = {
  whatsapp: string; instagram: string; shamCashAccount: string; announcement: string;
  priceOverImage: boolean; about: string; returns: string; giftWrapFee: number; customNameFee: number; blockedPhones: string; whatsappIntro: string;
};
export const GOVERNORATES = ['دمشق','ريف دمشق','حلب','حمص','حماة','اللاذقية','طرطوس','إدلب','درعا','الرقة','دير الزور','الحسكة','القنيطرة'];
export const CATEGORIES = ['الكل','حقائب نسائية','عطور نسائية','ساعات رجالية'];
export const seedProducts: Product[] = [
  { id:'black-bag', name:'حقيبة نسائية سوداء أنيقة — السعر شامل التوصيل', category:'حقائب نسائية', price:2025, compareAt:2648, stock:1, image:'/images/bagsho-logo-icon.jpg', description:'حقيبة نسائية سوداء أنيقة. السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام. نؤكد الطلب عبر واتساب قبل الشحن.', active:true, placeholder:true },
  { id:'white-bag', name:'حقيبة نسائية بيضاء مبطنة بحزام سلسلة ووشاح بني — السعر شامل التوصيل', category:'حقائب نسائية', price:3500, compareAt:4500, stock:10, image:'/images/white-bag-portrait-full-bg.jpg', description:'حقيبة نسائية بيضاء مبطنة بحزام سلسلة ووشاح بني. السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام.', active:true },
  { id:'watch', name:'ساعة رجالية سوداء بحزام جلد — السعر شامل التوصيل', category:'ساعات رجالية', price:2000, compareAt:2600, stock:10, image:'/images/watch-portrait-full-bg.jpg', description:'ساعة رجالية سوداء بحزام جلد. السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام.', active:true },
  { id:'al-tayoor', name:'عطر الطيور AL TAYOOR — 100 مل — السعر شامل التوصيل', category:'عطور نسائية', price:1500, compareAt:2000, stock:10, image:'/images/al-tayoor-portrait-full-bg.jpg', description:'عطر الطيور AL TAYOOR، أو دو بارفان 100 مل. السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام.', active:true },
  { id:'mousuf-wardi', name:'عطر موصوف وردي MOUSUF WARDI — السعر شامل التوصيل', category:'عطور نسائية', price:2000, compareAt:2600, stock:10, image:'/images/mousuf-wardi-portrait-full-bg.jpg', images:['/images/mousuf-wardi-portrait-full-bg.jpg','/images/mousuf-pouch-portrait-full-bg.jpg'], description:'عطر موصوف وردي MOUSUF WARDI مع كيسه القماشي الوردي. السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام.', active:true },
];
export const seedSettings: Settings = {
  whatsapp: '963996885100', instagram: 'abdullah_deab77', shamCashAccount: '',
  announcement: 'السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة — الدفع عند الاستلام',
  priceOverImage: true, giftWrapFee: 0, customNameFee: 0, blockedPhones: '',
  whatsappIntro: 'مرحبًا بك في bagsho — باغشو. متجر سوري للحقائب والعطور والساعات، السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام أو عبر شام كاش. اكتب طلبك أو أرسل صورة المنتج وسنرد عليك بأسرع وقت.',
  about: 'bagsho متجر سوري إلكتروني متخصص بالحقائب النسائية والرجالية والعطور والساعات. نختار منتجات أنيقة بأسعار واضحة تشمل التوصيل للمحافظات المشمولة بخدمة التوصيل دون رسوم إضافية عند إتمام الطلب، مع الدفع عند الاستلام وإمكانية الدفع عبر شام كاش. نؤكد كل طلب عبر واتساب قبل الشحن حتى يصل الزبون ما طلبه تمامًا. لأي استفسار قبل الطلب يمكن التواصل معنا عبر واتساب أو إنستغرام.',
  returns: 'يمكن طلب الاسترجاع أو التبديل خلال 3 أيام من استلام الطلب، بشرط بقاء المنتج بحالته الأصلية غير مستخدم وبعلبته وتغليفه الأصليين، وبالنسبة للعطور يجب أن تبقى العلبة مغلقة وغير مفتوحة.\nعند وجود عيب مصنعي أو وصول منتج مختلف عن الطلب، يتحمل المتجر كلفة الاسترجاع أو التبديل. عند الاسترجاع أو التبديل لسبب شخصي أو تغيير الرأي، يتحمل الزبون كلفة التوصيل.\nللطلب تواصل واتساب مع المتجر مع رقم الطلب وصورة المنتج. لا يُقبل استرجاع منتج مستخدم أو تالف بسبب سوء الاستخدام.',
};
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const asset = (u: string) => (u && u.startsWith('/') && BASE_PATH && !u.startsWith(BASE_PATH + '/') ? BASE_PATH + u : u);
export const fmt = (n:number) => n.toLocaleString('en-US') + ' ل.س';
export const discount = (p:Product) => p.compareAt && p.compareAt>p.price ? Math.round((1-p.price/p.compareAt)*100) : 0;
