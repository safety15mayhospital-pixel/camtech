window.SECUTECH_SEED = function () {
  return {
    version: "2.0.0",
    settings: {
      companyName: "CamTech",
      tagline: "بيع • توريد • تركيب • صيانة أنظمة المراقبة والتيار الخفيف",
      phone: "",
      address: "",
      taxNumber: "",
      commercialReg: "",
      currency: "ج.م",
      defaultTaxRate: 0,
      defaultWarrantyMonths: 12,
      invoiceTerms: "• الضمان يشمل عيوب الصناعة فقط ولا يشمل سوء الاستخدام أو ارتفاع التيار الكهربائي أو الكسر.\n• استبدال القطع التالفة بالضمان يتم وفقاً لسياسة الوكيل وسيريال الفاتورة.\n• البضاعة المباعة لا ترد إلا خلال 14 يوماً بحالتها الأصلية.",
      quoteTerms: "• عرض السعر ساري لمدة 7 أيام من تاريخه.\n• التوريد والتركيب بعد سداد 50% دفعة تعاقد و40% عند توريد الأجهزة و10% عند التسليم.\n• الأعمال المدنية والتكسير (إن وجدت) غير شاملة ما لم يُذكر خلاف ذلك.",
      activeUserId: "u_admin"
    },
    users: [
      { id: "u_admin", name: "مدير النظام", role: "admin", pin: "1234" }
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
    items: [],
    bundles: [],
    customers: [
      { id: "CUST-00", name: "عميل نقدي سريع (كاشير)", phone: "-", type: "فرد", address: "المحل", balance: 0, notes: "الحساب الافتراضي للمبيعات الفورية" }
    ],
    suppliers: [],
    technicians: [],
    accounts: [
      { id: "ACC-CASH", name: "الخزينة الرئيسية (نقدي)", type: "cash", balance: 0 },
      { id: "ACC-BANK", name: "الحساب البنكي", type: "bank", balance: 0 },
      { id: "ACC-INSTA", name: "محفظة إلكترونية / إنستاباي", type: "wallet", balance: 0 }
    ],
    invoices: [],
    quotations: [],
    projects: [],
    maintenanceTickets: [],
    amcContracts: [],
    purchases: [],
    expenses: [],
    treasuryTx: [],
    serialRegistry: []
  };
};
