export const POS_ROLES = [
  {
    id: "owner",
    label: "Owner (Full Access)",
    category: "Leadership",
    defaultTab: "dashboard",
    allowedTabs: ["*"],
    denied: [],
    approvalsRequired: [],
    hideSensitive: false,
    description: "Complete business access across all outlets, finance, staff & subscription.",
  },
  {
    id: "restaurant_manager",
    label: "Restaurant Manager",
    category: "Operations",
    defaultTab: "dashboard",
    allowedTabs: [
      "dashboard", "pos", "orders", "kitchen", "tables", "reservations", "pms", "menu",
      "inventory", "suppliers", "staff", "crm", "shifts", "expenses", "reports", "audit", "roles",
    ],
    denied: [
      "Ownership Transfer", "Owner Account Settings", "Bank Account Modification",
      "Subscription Management", "Complete Profit & Loss", "Owner Credentials",
      "Business Deletion", "Unassigned Outlets",
    ],
    approvalsRequired: ["Refunds above manager limit", "High-value stock write-offs"],
    hideSensitive: false,
    description: "Complete daily restaurant operations, staff shifts, approvals & reports.",
  },
  {
    id: "billing_manager",
    label: "Billing Manager / Head Cashier",
    category: "Billing",
    defaultTab: "pos",
    allowedTabs: ["dashboard", "pos", "orders", "shifts", "reports", "audit", "subscription"],
    denied: [
      "Product Pricing Changes", "Recipe Management", "Inventory Adjustment",
      "Employee Salary", "Business Profit", "Bank Account Settings",
      "Subscription Management", "Business Settings", "Permanent Bill Deletion",
    ],
    approvalsRequired: ["Payment correction above limit", "Large bill cancellation"],
    hideSensitive: false,
    description: "All billing counters, cashiers, cash drawer reconciliation & EOD closing.",
  },
  {
    id: "cashier",
    label: "Cashier",
    category: "Billing",
    defaultTab: "pos",
    allowedTabs: ["pos", "orders", "tables", "shifts", "offline", "crm"],
    denied: [
      "Product Price Change", "Product Creation", "Inventory Management",
      "Purchase Management", "Business Profit", "Complete Sales Reports",
      "Other Cashier Collection", "Employee Management", "Bank Details",
      "Business Settings", "Audit Log Modification",
    ],
    approvalsRequired: [
      "Remove item after KOT", "Custom Discount", "Completed Bill Cancel",
      "Refund", "Complimentary Items", "Payment Method Correction",
      "Closed Bill Modification", "Manual Cash Drawer Open",
    ],
    hideSensitive: false,
    description: "Shift billing, order entry, payments, invoices, WhatsApp bill & offline billing.",
  },
  {
    id: "waiter",
    label: "Waiter",
    category: "Floor",
    defaultTab: "tables",
    allowedTabs: ["tables", "orders", "menu", "pos"],
    denied: [
      "Payment Collection by Default", "Bill Settlement", "Refund", "Discount",
      "Product Pricing", "Inventory", "Expenses", "Sales Reports",
      "Other Employee Details", "Business Settings", "Profit & Loss",
    ],
    approvalsRequired: ["Table Transfer", "Order Cancellation"],
    hideSensitive: true,
    description: "Mobile/tablet friendly table orders, KOT, food ready alerts, served & requests.",
  },
  {
    id: "captain",
    label: "Captain / Floor Manager",
    category: "Floor",
    defaultTab: "tables",
    allowedTabs: ["tables", "reservations", "orders", "kitchen", "crm"],
    denied: [
      "Financial Reports", "Refund by Default", "Employee Salaries",
      "Inventory Pricing", "Bank Details", "Subscription Management",
    ],
    approvalsRequired: ["Refunds", "Large Discounts"],
    hideSensitive: false,
    description: "Waiter assignment, floor layout, waiting list, reservations & table operations.",
  },
  {
    id: "chef",
    label: "Chef / Kitchen Staff",
    category: "Kitchen",
    defaultTab: "kitchen",
    allowedTabs: ["kitchen", "orders", "inventory"],
    denied: [
      "Product Selling Price", "Customer Mobile Number", "Payment Details",
      "Billing", "Sales Reports", "Profit", "Employee Salaries", "Business Settings",
    ],
    approvalsRequired: ["Food Availability Change"],
    hideSensitive: true,
    description: "Opens directly to Kitchen Display System (KDS) — live KOT, timers & readiness.",
  },
  {
    id: "kitchen_manager",
    label: "Kitchen Manager",
    category: "Kitchen",
    defaultTab: "kitchen",
    allowedTabs: ["kitchen", "orders", "recipes", "inventory", "menu", "reports"],
    denied: ["Billing", "Bank Account Settings", "Subscription Management", "Owner Credentials"],
    approvalsRequired: ["Bulk Wastage Write-off"],
    hideSensitive: false,
    description: "All kitchen stations, chef assignment, load monitoring, recipes & wastage.",
  },
  {
    id: "inventory_manager",
    label: "Inventory Manager",
    category: "Stock",
    defaultTab: "inventory",
    allowedTabs: ["inventory", "recipes", "suppliers", "reports"],
    denied: ["Billing", "Customer Payments", "Business Profit", "Employee Salaries", "Subscription Settings"],
    approvalsRequired: ["Stock Adjustment"],
    hideSensitive: false,
    description: "Raw materials, stock in/out, expiry, batches, physical count, wastage & GRN.",
  },
  {
    id: "purchase_manager",
    label: "Purchase Manager",
    category: "Stock",
    defaultTab: "suppliers",
    allowedTabs: ["suppliers", "inventory", "reports"],
    denied: ["Direct Supplier Payment Approval", "Customer Billing", "Payroll", "Business Settings"],
    approvalsRequired: ["Supplier Payment Release"],
    hideSensitive: false,
    description: "Suppliers, purchase orders, price comparison, GRN, returns & reorder.",
  },
  {
    id: "accountant",
    label: "Accountant",
    category: "Finance",
    defaultTab: "expenses",
    allowedTabs: ["dashboard", "expenses", "reports", "shifts", "payroll", "suppliers", "crm"],
    denied: [
      "Ownership Transfer", "Role Management", "Bank Account Modification",
      "Permanent Financial Record Deletion",
    ],
    approvalsRequired: ["Salary Processing"],
    hideSensitive: false,
    description: "Financial dashboard, P&L, cash flow, GST, ledgers, reconciliation & Tally export.",
  },
  {
    id: "delivery_executive",
    label: "Delivery Executive",
    category: "Delivery",
    defaultTab: "deliveries",
    allowedTabs: ["deliveries", "orders"],
    denied: [
      "Other Delivery Executives Orders", "Restaurant Sales", "Inventory",
      "Complete Customer Database", "Business Settings",
    ],
    approvalsRequired: ["Failed Delivery Closure"],
    hideSensitive: true,
    description: "Assigned deliveries, Google Maps navigation, OTP verify, COD & cash handover.",
  },
  {
    id: "receptionist",
    label: "Receptionist",
    category: "Front Desk",
    defaultTab: "reservations",
    allowedTabs: ["reservations", "pms", "tables", "crm"],
    denied: ["Billing", "Refund", "Inventory", "Expenses", "Employee Salaries", "Settings"],
    approvalsRequired: ["Booking Cancellation"],
    hideSensitive: false,
    description: "Reservations, booking calendar, waitlist, guest check-in & event bookings.",
  },
];

export function getRoleConfig(roleId, customPermissions = null) {
  if (roleId === "custom" && Array.isArray(customPermissions)) {
    return {
      id: "custom",
      label: "Custom Role",
      category: "Custom",
      defaultTab: customPermissions[0] || "dashboard",
      allowedTabs: customPermissions,
      denied: [],
      approvalsRequired: [],
      hideSensitive: false,
      description: "Owner-defined custom permissions.",
    };
  }
  return POS_ROLES.find((r) => r.id === roleId) || POS_ROLES[0];
}

export function canRoleAccessTab(tabId, roleId, customPermissions = null, roleOverrides = null) {
  if (roleId === "owner") return true;
  if (Array.isArray(customPermissions)) return customPermissions.includes(tabId);
  if (roleOverrides && Array.isArray(roleOverrides[roleId])) {
    return roleOverrides[roleId].includes(tabId);
  }
  const cfg = getRoleConfig(roleId, customPermissions);
  if (!cfg) return true;
  if (cfg.allowedTabs.includes("*")) return true;
  return cfg.allowedTabs.includes(tabId);
}
