window.SECUTECH_SEED = function () {
  const now = new Date();
  const iso = (daysOffset = 0) => new Date(now.getTime() + daysOffset * 86400000).toISOString();
  const ymd = (daysOffset = 0) => new Date(now.getTime() + daysOffset * 86400000).toISOString().slice(0, 10);

  return {
    version: "1.0.0",
    settings: {
      companyName: "الأمان تكنولوجي للكمبيوتر والأنظمة الأمنية",
      tagline: "بيع • توريد • تركيب • صيانة أنظمة المراقبة والتيار الخفيف",
      phone: "01001122334 - 01122334455",
      address: "18 شارع التكنولوجيا - مول البستان التجاري",
      taxNumber: "412-889-120",
      commercialReg: "78451",
      currency: "ج.م",
      defaultTaxRate: 0,
      defaultWarrantyMonths: 12,
      invoiceTerms: "• الضمان يشمل عيوب الصناعة فقط ولا يشمل سوء الاستخدام أو ارتفاع التيار الكهربائي أو الكسر.\n• استبدال القطع التالفة بالضمان يتم وفقاً لسياسة الوكيل وسيريال الفاتورة.\n• البضاعة المباعة لا ترد إلا خلال 14 يوماً بحالتها الأصلية.",
      quoteTerms: "• عرض السعر ساري لمدة 7 أيام من تاريخه.\n• التوريد والتركيب بعد سداد 50% دفعة تعاقد و40% عند توريد الأجهزة و10% عند التسليم.\n• الأعمال المدنية والتكسير (إن وجدت) غير شاملة ما لم يُذكر خلاف ذلك.",
      activeUserId: "u_admin"
    },
    users: [
      { id: "u_admin", name: "م. أحمد مدير النظام", role: "admin", pin: "1234" },
      { id: "u_sales", name: "كريم - مبيعات وكاشير", role: "cashier", pin: "1111" },
      { id: "u_tech", name: "م. طارق - مهندس تركيبات وصيانة", role: "tech", pin: "2222" }
    ],
    categories: [
      "كمبيوتر ولابتوب",
      "هاردوير وتخزين",
      "كاميرات مراقبة",
      "أجهزة تسجيل DVR/NVR",
      "إنذار حريق وسرقة",
      "بصمة وأكسس كنترول",
      "انتركم وسنترال وشبكات",
      "كابلات وصوتيات وإكسسوارات"
    ],
    items: [
      { id: "ITM-101", code: "PC-LT-01", name: "لابتوب Dell Latitude 5420 Core i5 الجيل 11 / 16GB / 512 NVMe", category: "كمبيوتر ولابتوب", unit: "جهاز", buyPrice: 14500, sellPrice: 17500, wholesalePrice: 16500, stock: 5, minStock: 2, warrantyMonths: 12, trackSerial: true, notes: "استيراد فرز أول بحالة الزيرو" },
      { id: "ITM-102", code: "PC-CPU-01", name: "تجميعة مكتب Core i5-12400 / H610 / 16GB / 512 SSD", category: "كمبيوتر ولابتوب", unit: "جهاز", buyPrice: 15800, sellPrice: 18900, wholesalePrice: 17800, stock: 4, minStock: 2, warrantyMonths: 12, trackSerial: true, notes: "تجميعة جديدة بضمان الوكيل" },
      { id: "ITM-103", code: "PC-MON-24", name: "شاشة Dell 24 بوصة IPS Full HD 75Hz", category: "كمبيوتر ولابتوب", unit: "قطعة", buyPrice: 4100, sellPrice: 4950, wholesalePrice: 4650, stock: 9, minStock: 3, warrantyMonths: 12, trackSerial: true, notes: "مناسبة للمراقبة والمكاتب" },
      { id: "ITM-104", code: "HW-HDD-2TB", name: "هارد مراقبة WD Purple 2TB مخصص 24/7", category: "هاردوير وتخزين", unit: "قطعة", buyPrice: 2850, sellPrice: 3450, wholesalePrice: 3250, stock: 14, minStock: 4, warrantyMonths: 24, trackSerial: true, notes: "ويسترن ديجيتال أرجواني" },
      { id: "ITM-105", code: "HW-HDD-4TB", name: "هارد مراقبة Seagate SkyHawk 4TB", category: "هاردوير وتخزين", unit: "قطعة", buyPrice: 4600, sellPrice: 5400, wholesalePrice: 5150, stock: 6, minStock: 2, warrantyMonths: 24, trackSerial: true, notes: "مخصص لأنظمة المراقبة" },
      { id: "ITM-106", code: "HW-SSD-512", name: "هارد SSD Kingston NV2 500GB M.2 NVMe", category: "هاردوير وتخزين", unit: "قطعة", buyPrice: 1450, sellPrice: 1850, wholesalePrice: 1700, stock: 18, minStock: 5, warrantyMonths: 36, trackSerial: true, notes: "سرعة قراءة 3500MB/s" },
      { id: "ITM-107", code: "HW-RAM-8", name: "رام Crucial 8GB DDR4 3200MHz", category: "هاردوير وتخزين", unit: "قطعة", buyPrice: 820, sellPrice: 1100, wholesalePrice: 980, stock: 22, minStock: 6, warrantyMonths: 36, trackSerial: true, notes: "" },
      { id: "ITM-201", code: "CAM-HIK-2C", name: "كاميرا خارجية Hikvision 2MP ColorVu صوت وألوان ليلي", category: "كاميرات مراقبة", unit: "قطعة", buyPrice: 920, sellPrice: 1250, wholesalePrice: 1120, stock: 34, minStock: 10, warrantyMonths: 24, trackSerial: true, notes: "DS-2CE10DF3T-FS مقاومة للماء IP67" },
      { id: "ITM-202", code: "CAM-HIK-5M", name: "كاميرا داخلية Hikvision 5MP Dome مايك مدمج", category: "كاميرات مراقبة", unit: "قطعة", buyPrice: 1080, sellPrice: 1450, wholesalePrice: 1320, stock: 20, minStock: 8, warrantyMonths: 24, trackSerial: true, notes: "عدسة 2.8mm زاوية عريضة" },
      { id: "ITM-203", code: "CAM-IP-4MP", name: "كاميرا شبكية Dahua IP 4MP PoE Smart Dual Light", category: "كاميرات مراقبة", unit: "قطعة", buyPrice: 1850, sellPrice: 2400, wholesalePrice: 2200, stock: 16, minStock: 6, warrantyMonths: 24, trackSerial: true, notes: "دعم PoE وتسجيل صوت" },
      { id: "ITM-204", code: "DVR-HIK-8", name: "جهاز تسجيل Hikvision DVR 8 قنوات 5MP H.265+", category: "أجهزة تسجيل DVR/NVR", unit: "جهاز", buyPrice: 2950, sellPrice: 3650, wholesalePrice: 3400, stock: 7, minStock: 3, warrantyMonths: 24, trackSerial: true, notes: "يدعم الموبايل والذكاء الاصطناعي" },
      { id: "ITM-205", code: "NVR-DAH-16", name: "جهاز تسجيل Dahua NVR 16 قناة PoE 4K", category: "أجهزة تسجيل DVR/NVR", unit: "جهاز", buyPrice: 6800, sellPrice: 8400, wholesalePrice: 7850, stock: 3, minStock: 2, warrantyMonths: 24, trackSerial: true, notes: "16 بورت PoE مدمج" },
      { id: "ITM-301", code: "FIRE-PNL-4Z", name: "لوحة إنذار حريق تقليدية 4 زون مع بطاريتين", category: "إنذار حريق وسرقة", unit: "جهاز", buyPrice: 5400, sellPrice: 6900, wholesalePrice: 6400, stock: 3, minStock: 1, warrantyMonths: 12, trackSerial: true, notes: "معتمدة للدفاع المدني" },
      { id: "ITM-302", code: "FIRE-SMK-01", name: "كاشف دخان ضوئي مع القاعدة Photoelectric Smoke Detector", category: "إنذار حريق وسرقة", unit: "قطعة", buyPrice: 360, sellPrice: 520, wholesalePrice: 460, stock: 42, minStock: 10, warrantyMonths: 12, trackSerial: false, notes: "" },
      { id: "ITM-303", code: "FIRE-SIR-01", name: "سارينة إنذار حريق بفلاش ضوئي أحمر", category: "إنذار حريق وسرقة", unit: "قطعة", buyPrice: 310, sellPrice: 450, wholesalePrice: 400, stock: 15, minStock: 5, warrantyMonths: 12, trackSerial: false, notes: "" },
      { id: "ITM-401", code: "ZK-K40-BIO", name: "جهاز بصمة حضور وانصراف ZKTeco K40 Pro ببطارية", category: "بصمة وأكسس كنترول", unit: "جهاز", buyPrice: 3100, sellPrice: 3950, wholesalePrice: 3650, stock: 8, minStock: 2, warrantyMonths: 12, trackSerial: true, notes: "يدعم LAN و USB وبصمة وكارت" },
      { id: "ITM-402", code: "ACC-MAG-280", name: "كالون مغناطيسي 280 كجم + براكيت + زر خروج + باور أكسس", category: "بصمة وأكسس كنترول", unit: "طقم", buyPrice: 1450, sellPrice: 1950, wholesalePrice: 1750, stock: 9, minStock: 3, warrantyMonths: 12, trackSerial: false, notes: "طقم تحكم باب متكامل" },
      { id: "ITM-501", code: "NET-SW-8POE", name: "سويتش TP-Link 8 Port Gigabit + 2 Uplink PoE+", category: "انتركم وسنترال وشبكات", unit: "جهاز", buyPrice: 2150, sellPrice: 2750, wholesalePrice: 2500, stock: 11, minStock: 3, warrantyMonths: 24, trackSerial: true, notes: "قدرة 120 وات لكاميرات IP والأكسس بوينت" },
      { id: "ITM-502", code: "NET-AP-AC", name: "أكسس بوينت سقفي TP-Link Omada EAP225 Dual Band", category: "انتركم وسنترال وشبكات", unit: "جهاز", buyPrice: 2650, sellPrice: 3350, wholesalePrice: 3100, stock: 7, minStock: 2, warrantyMonths: 24, trackSerial: true, notes: "تغطية قوية للشركات والكافيهات" },
      { id: "ITM-503", code: "INT-HIK-KIT", name: "طقم انتركم مرئي شاشة 7 بوصة + وحدة خارجية كاميرا 2MP", category: "انتركم وسنترال وشبكات", unit: "طقم", buyPrice: 3850, sellPrice: 4850, wholesalePrice: 4450, stock: 4, minStock: 2, warrantyMonths: 24, trackSerial: true, notes: "فتح الباب من الشاشة أو الموبايل" },
      { id: "ITM-601", code: "CBL-RG59-100", name: "لفة سلك كاميرات نحاس صافي RG59 + باور (100 متر)", category: "كابلات وصوتيات وإكسسوارات", unit: "لفة", buyPrice: 1150, sellPrice: 1550, wholesalePrice: 1380, stock: 19, minStock: 5, warrantyMonths: 0, trackSerial: false, notes: "نحاس 100% جودة عالية" },
      { id: "ITM-602", code: "CBL-CAT6-305", name: "كرتونة كابل شبكة Cat6 نحاس صافي 305 متر UTP", category: "كابلات وصوتيات وإكسسوارات", unit: "كرتونة", buyPrice: 3400, sellPrice: 4200, wholesalePrice: 3900, stock: 6, minStock: 2, warrantyMonths: 0, trackSerial: false, notes: "مناسب لشبكات الداتا و PoE" },
      { id: "ITM-603", code: "ACC-PWR-10A", name: "باور سبلاي معدني 12V 10A مركزي للكاميرات", category: "كابلات وصوتيات وإكسسوارات", unit: "قطعة", buyPrice: 320, sellPrice: 480, wholesalePrice: 410, stock: 25, minStock: 8, warrantyMonths: 6, trackSerial: false, notes: "يشغل حتى 8 كاميرات" },
      { id: "ITM-604", code: "ACC-BNC-KIT", name: "طقم تركيب كاميرا (2 BNC نحاس + 1 DC + علبة واتر بروف)", category: "كابلات وصوتيات وإكسسوارات", unit: "طقم", buyPrice: 42, sellPrice: 85, wholesalePrice: 65, stock: 95, minStock: 20, warrantyMonths: 0, trackSerial: false, notes: "" },
      { id: "ITM-605", code: "ACC-RACK-6U", name: "راك شبكة وكاميرات حائطي 6U باب زجاجي بمروحة", category: "كابلات وصوتيات وإكسسوارات", unit: "قطعة", buyPrice: 1750, sellPrice: 2300, wholesalePrice: 2050, stock: 3, minStock: 2, warrantyMonths: 0, trackSerial: false, notes: "مقاس 60×45 سم" }
    ],
    bundles: [
      {
        id: "BND-01",
        name: "باكدج 4 كاميرات Hikvision 2MP ألوان + هارد 1/2TB + باور + لفة سلك",
        type: "cctv",
        installFee: 1200,
        discount: 450,
        components: [
          { itemId: "ITM-201", qty: 4 },
          { itemId: "ITM-204", qty: 1 },
          { itemId: "ITM-104", qty: 1 },
          { itemId: "ITM-601", qty: 1 },
          { itemId: "ITM-603", qty: 1 },
          { itemId: "ITM-604", qty: 4 }
        ]
      },
      {
        id: "BND-02",
        name: "باكدج كمبيوتر مكتبي وشبكة + بصمة موظفين للشركات الناشئة",
        type: "pc",
        installFee: 600,
        discount: 350,
        components: [
          { itemId: "ITM-102", qty: 1 },
          { itemId: "ITM-103", qty: 1 },
          { itemId: "ITM-401", qty: 1 }
        ]
      }
    ],
    customers: [
      { id: "CUST-00", name: "عميل نقدي سريع (كاشير)", phone: "-", type: "فرد", address: "المحل", balance: 0, notes: "الحساب الافتراضي للمبيعات الفورية" },
      { id: "CUST-01", name: "شركة النور للمواد الغذائية والتجارة", phone: "01022334455", type: "شركة", address: "المنطقة الصناعية - قطعة 14", balance: 12500, notes: "موقع 16 كاميرا + بصمة + شبكة" },
      { id: "CUST-02", name: "صيدلية د. هاني الحديثة", phone: "01288776655", type: "تجاري", address: "شارع المحطة الرئيسي", balance: 0, notes: "نظام كاميرات + كاشير" },
      { id: "CUST-03", name: "مصنع الدلتا للبلاستيك", phone: "01155443322", type: "مصنع", address: "طريق مصر إسكندرية الزراعي", balance: 8400, notes: "عقد صيانة سنوي + إنذار حريق" },
      { id: "CUST-04", name: "م. خالد سامي", phone: "01099881122", type: "فرد", address: "حي الزهور - فيلا 8", balance: 0, notes: "عميل كمبيوتر وانتركم" }
    ],
    suppliers: [
      { id: "SUP-01", name: "المتحدة للتوكيلات (موزع Hikvision & EZVIZ)", phone: "01005556677", address: "المهندسين - الجيزة", balance: 18000, notes: "توريد كاميرات وDVR بضمان الوكيل" },
      { id: "SUP-02", name: "تكنو سيتي لتجارة الكمبيوتر والهاردوير", phone: "01223334455", address: "مول سوق العصر - روكسي", balance: 0, notes: "لابتوب وتجميعات وهاردات" },
      { id: "SUP-03", name: "سيف لاين للتيار الخفيف وإنذار الحريق", phone: "01119998877", address: "مدينة نصر - القاهرة", balance: 6200, notes: "لوحات حريق وبصمة وكابلات" }
    ],
    technicians: [
      { id: "TECH-01", name: "م. طارق المنسي", specialty: "كاميرات IP والشبكات والفايبر", phone: "01066778899", baseSalary: 6500, commissionPct: 10, custodyBalance: 1500 },
      { id: "TECH-02", name: "محمود صلاح", specialty: "تمديدات الكابلات والتركيبات والحريق", phone: "01144556677", baseSalary: 4800, commissionPct: 8, custodyBalance: 800 },
      { id: "TECH-03", name: "أحمد فتحي", specialty: "صيانة الكمبيوتر واللابتوب والسوفتوير", phone: "01277889900", baseSalary: 5000, commissionPct: 12, custodyBalance: 0 }
    ],
    accounts: [
      { id: "ACC-CASH", name: "الخزينة الرئيسية (نقدي)", type: "cash", balance: 48500 },
      { id: "ACC-BANK", name: "الحساب البنكي التجاري (CIB)", type: "bank", balance: 112000 },
      { id: "ACC-INSTA", name: "محفظة إلكترونية / إنستاباي", type: "wallet", balance: 19400 }
    ],
    invoices: [
      {
        id: "INV-2026-001",
        number: "INV-1001",
        date: iso(-2),
        customerId: "CUST-02",
        customerName: "صيدلية د. هاني الحديثة",
        customerPhone: "01288776655",
        paymentMethod: "نقدي",
        accountId: "ACC-CASH",
        items: [
          { itemId: "ITM-102", name: "تجميعة مكتب Core i5-12400 / H610 / 16GB / 512 SSD", qty: 1, price: 18900, cost: 15800, warrantyMonths: 12, serials: ["PC-12400-9910"] },
          { itemId: "ITM-103", name: "شاشة Dell 24 بوصة IPS Full HD 75Hz", qty: 1, price: 4950, cost: 4100, warrantyMonths: 12, serials: ["DL24-8821"] }
        ],
        subtotal: 23850,
        discount: 350,
        taxRate: 0,
        taxAmount: 0,
        total: 23500,
        paid: 23500,
        remaining: 0,
        totalCost: 19900,
        notes: "شامل تسطيب الويندوز وبرامج الكاشير"
      },
      {
        id: "INV-2026-002",
        number: "INV-1002",
        date: iso(-1),
        customerId: "CUST-01",
        customerName: "شركة النور للمواد الغذائية والتجارة",
        customerPhone: "01022334455",
        paymentMethod: "آجل",
        accountId: "ACC-BANK",
        items: [
          { itemId: "ITM-401", name: "جهاز بصمة حضور وانصراف ZKTeco K40 Pro ببطارية", qty: 2, price: 3950, cost: 3100, warrantyMonths: 12, serials: ["ZK40-7712", "ZK40-7713"] },
          { itemId: "ITM-501", name: "سويتش TP-Link 8 Port Gigabit + 2 Uplink PoE+", qty: 1, price: 2750, cost: 2150, warrantyMonths: 24, serials: ["TP8P-5401"] }
        ],
        subtotal: 10650,
        discount: 0,
        taxRate: 0,
        taxAmount: 0,
        total: 10650,
        paid: 5000,
        remaining: 5650,
        totalCost: 8350,
        notes: "توريد إضافي لمخزن 2"
      }
    ],
    quotations: [
      {
        id: "QT-1001",
        number: "QT-2026-01",
        date: ymd(-1),
        validUntil: ymd(6),
        customerId: "CUST-04",
        customerName: "م. خالد سامي",
        customerPhone: "01099881122",
        systemType: "انتركم مرئي + كاميرات مراقبة",
        siteAddress: "حي الزهور - فيلا 8",
        status: "بانتظار الموافقة",
        items: [
          { itemId: "ITM-503", name: "طقم انتركم مرئي شاشة 7 بوصة + وحدة خارجية كاميرا 2MP", qty: 1, price: 4850, cost: 3850 },
          { itemId: "ITM-201", name: "كاميرا خارجية Hikvision 2MP ColorVu صوت وألوان ليلي", qty: 4, price: 1250, cost: 920 },
          { itemId: "ITM-204", name: "جهاز تسجيل Hikvision DVR 8 قنوات 5MP H.265+", qty: 1, price: 3650, cost: 2950 },
          { itemId: "ITM-104", name: "هارد مراقبة WD Purple 2TB مخصص 24/7", qty: 1, price: 3450, cost: 2850 },
          { itemId: "ITM-601", name: "لفة سلك كاميرات نحاس صافي RG59 + باور (100 متر)", qty: 1, price: 1550, cost: 1150 }
        ],
        installFee: 2200,
        discount: 500,
        total: 20200,
        notes: "يشمل التمديد داخل خراطيم مدفونة وبرمجة الموبايل"
      }
    ],
    projects: [
      {
        id: "PRJ-1001",
        code: "PRJ-2026-01",
        title: "منظومة كاميرات IP وشبكة وأكسس كنترول - شركة النور",
        systemType: "كاميرات IP + شبكات + بصمة",
        customerId: "CUST-01",
        customerName: "شركة النور للمواد الغذائية والتجارة",
        customerPhone: "01022334455",
        siteAddress: "المنطقة الصناعية - قطعة 14",
        technicianId: "TECH-01",
        technicianName: "م. طارق المنسي",
        stage: "تركيب أجهزة",
        startDate: ymd(-4),
        dueDate: ymd(2),
        warrantyMonths: 24,
        materials: [
          { itemId: "ITM-203", name: "كاميرا شبكية Dahua IP 4MP PoE Smart Dual Light", qty: 8, price: 2400, cost: 1850 },
          { itemId: "ITM-205", name: "جهاز تسجيل Dahua NVR 16 قناة PoE 4K", qty: 1, price: 8400, cost: 6800 },
          { itemId: "ITM-105", name: "هارد مراقبة Seagate SkyHawk 4TB", qty: 1, price: 5400, cost: 4600 },
          { itemId: "ITM-602", name: "كرتونة كابل شبكة Cat6 نحاس صافي 305 متر UTP", qty: 2, price: 4200, cost: 3400 },
          { itemId: "ITM-605", name: "راك شبكة وكاميرات حائطي 6U باب زجاجي بمروحة", qty: 1, price: 2300, cost: 1750 }
        ],
        installFee: 5500,
        siteExpenses: 650,
        discount: 1000,
        contractTotal: 48200,
        paidAmount: 30000,
        payments: [
          { date: ymd(-4), amount: 20000, method: "تحويل بنكي", note: "دفعة تعاقد وتوريد" },
          { date: ymd(-1), amount: 10000, method: "نقدي", note: "دفعة عند انتهاء التمديدات" }
        ],
        notes: "متبقي تثبيت الكاميرتين الخارجيتين وتأمين الراك وضبط الموبايل"
      },
      {
        id: "PRJ-1002",
        code: "PRJ-2026-02",
        title: "توريد وتركيب نظام إنذار حريق - مصنع الدلتا للبلاستيك",
        systemType: "إنذار حريق",
        customerId: "CUST-03",
        customerName: "مصنع الدلتا للبلاستيك",
        customerPhone: "01155443322",
        siteAddress: "طريق مصر إسكندرية الزراعي",
        technicianId: "TECH-02",
        technicianName: "محمود صلاح",
        stage: "تمديد كابلات",
        startDate: ymd(-2),
        dueDate: ymd(5),
        warrantyMonths: 12,
        materials: [
          { itemId: "ITM-301", name: "لوحة إنذار حريق تقليدية 4 زون مع بطاريتين", qty: 1, price: 6900, cost: 5400 },
          { itemId: "ITM-302", name: "كاشف دخان ضوئي مع القاعدة Photoelectric Smoke Detector", qty: 16, price: 520, cost: 360 },
          { itemId: "ITM-303", name: "سارينة إنذار حريق بفلاش ضوئي أحمر", qty: 4, price: 450, cost: 310 }
        ],
        installFee: 4200,
        siteExpenses: 420,
        discount: 0,
        contractTotal: 21220,
        paidAmount: 12820,
        payments: [
          { date: ymd(-2), amount: 12820, method: "تحويل بنكي", note: "دفعة بداية الأعمال" }
        ],
        notes: "تمديد مواسير EMT في صالة الإنتاج"
      }
    ],
    maintenanceTickets: [
      {
        id: "MNT-1001",
        ticketNo: "SRV-501",
        createdAt: ymd(-1),
        customerId: "CUST-04",
        customerName: "م. خالد سامي",
        customerPhone: "01099881122",
        deviceType: "لابتوب HP ProBook 450 G8",
        serialNumber: "5CD12490XY",
        accessories: "الشاحن الأصلي + الشنطة",
        problem: "بطء شديد في الإقلاع وارتفاع حرارة المعالج",
        diagnosis: "تنظيف مروحة التبريد وتغيير معجون حراري + ترقية إلى SSD 500GB",
        technicianId: "TECH-03",
        technicianName: "أحمد فتحي",
        status: "جاهز للتسليم",
        underWarranty: false,
        partsUsed: [
          { itemId: "ITM-106", name: "هارد SSD Kingston NV2 500GB M.2 NVMe", qty: 1, price: 1850, cost: 1450 }
        ],
        laborFee: 450,
        totalCost: 2300,
        paid: 0,
        notes: "تم اختبار الحرارة والأداء بنجاح"
      },
      {
        id: "MNT-1002",
        ticketNo: "SRV-502",
        createdAt: ymd(0),
        customerId: "CUST-02",
        customerName: "صيدلية د. هاني الحديثة",
        customerPhone: "01288776655",
        deviceType: "جهاز DVR 8 قنوات + كاميرا خارجية",
        serialNumber: "HIK-994021",
        accessories: "زيارة موقع",
        problem: "فقدان إشارة الكاميرا رقم 3 ليلاً",
        diagnosis: "فحص الباور سبلاي ووصلة الـ BNC في الموقع",
        technicianId: "TECH-01",
        technicianName: "م. طارق المنسي",
        status: "جاري الفحص",
        underWarranty: true,
        partsUsed: [],
        laborFee: 0,
        totalCost: 0,
        paid: 0,
        notes: "تحت الضمان - زيارة فحص ميداني"
      }
    ],
    amcContracts: [
      {
        id: "AMC-01",
        contractNo: "AMC-2026-01",
        customerId: "CUST-03",
        customerName: "مصنع الدلتا للبلاستيك",
        systemCovered: "24 كاميرا مراقبة + نظام إنذار حريق + شبكة داخلية",
        startDate: ymd(-300),
        endDate: ymd(18),
        visitsPerYear: 12,
        completedVisits: 10,
        annualFee: 12000,
        paid: 12000,
        status: "نشط",
        notes: "زيارة شهرية في أول كل شهر لتنظيف العدسات ومراجعة الهاردات"
      }
    ],
    purchases: [
      {
        id: "PUR-1001",
        number: "SUP-INV-440",
        date: ymd(-5),
        supplierId: "SUP-01",
        supplierName: "المتحدة للتوكيلات (موزع Hikvision & EZVIZ)",
        items: [
          { itemId: "ITM-201", name: "كاميرا خارجية Hikvision 2MP ColorVu صوت وألوان ليلي", qty: 20, buyPrice: 920 },
          { itemId: "ITM-204", name: "جهاز تسجيل Hikvision DVR 8 قنوات 5MP H.265+", qty: 4, buyPrice: 2950 }
        ],
        total: 30200,
        paid: 12200,
        remaining: 18000,
        accountId: "ACC-BANK",
        notes: "توريد دفعة شهر نوفمبر"
      }
    ],
    expenses: [
      { id: "EXP-01", date: ymd(-3), category: "إيجار ومرافق", title: "إيجار المعرض ومركز الصيانة", amount: 8500, accountId: "ACC-CASH", notes: "شهر نوفمبر" },
      { id: "EXP-02", date: ymd(-1), category: "انتقالات مواقع", title: "بنزين وانتقالات فريق التركيبات لمصنع الدلتا", amount: 420, accountId: "ACC-CASH", notes: "" },
      { id: "EXP-03", date: ymd(0), category: "أدوات ومستلزمات تركيب", title: "بنط هيلتي وفيشر ومواسير PVC إضافية", amount: 650, accountId: "ACC-INSTA", notes: "" }
    ],
    treasuryTx: [
      { id: "TX-01", date: iso(-2), type: "in", accountId: "ACC-CASH", amount: 23500, category: "مبيعات فواتير", ref: "INV-1001", note: "سداد فاتورة صيدلية د. هاني" },
      { id: "TX-02", date: iso(-1), type: "in", accountId: "ACC-BANK", amount: 5000, category: "مبيعات فواتير", ref: "INV-1002", note: "دفعة من شركة النور" },
      { id: "TX-03", date: iso(-1), type: "in", accountId: "ACC-CASH", amount: 10000, category: "دفعات مشاريع", ref: "PRJ-2026-01", note: "دفعة مشروع شركة النور" },
      { id: "TX-04", date: iso(-3), type: "out", accountId: "ACC-CASH", amount: 8500, category: "مصروفات تشغيلية", ref: "EXP-01", note: "إيجار المعرض" }
    ],
    serialRegistry: [
      { serial: "PC-12400-9910", itemId: "ITM-102", itemName: "تجميعة مكتب Core i5-12400 / H610 / 16GB / 512 SSD", invoiceNo: "INV-1001", customerName: "صيدلية د. هاني الحديثة", soldDate: ymd(-2), warrantyEnd: ymd(363) },
      { serial: "DL24-8821", itemId: "ITM-103", itemName: "شاشة Dell 24 بوصة IPS Full HD 75Hz", invoiceNo: "INV-1001", customerName: "صيدلية د. هاني الحديثة", soldDate: ymd(-2), warrantyEnd: ymd(363) },
      { serial: "ZK40-7712", itemId: "ITM-401", itemName: "جهاز بصمة حضور وانصراف ZKTeco K40 Pro ببطارية", invoiceNo: "INV-1002", customerName: "شركة النور للمواد الغذائية والتجارة", soldDate: ymd(-1), warrantyEnd: ymd(364) },
      { serial: "ZK40-7713", itemId: "ITM-401", itemName: "جهاز بصمة حضور وانصراف ZKTeco K40 Pro ببطارية", invoiceNo: "INV-1002", customerName: "شركة النور للمواد الغذائية والتجارة", soldDate: ymd(-1), warrantyEnd: ymd(364) },
      { serial: "TP8P-5401", itemId: "ITM-501", itemName: "سويتش TP-Link 8 Port Gigabit + 2 Uplink PoE+", invoiceNo: "INV-1002", customerName: "شركة النور للمواد الغذائية والتجارة", soldDate: ymd(-1), warrantyEnd: ymd(729) }
    ]
  };
};
