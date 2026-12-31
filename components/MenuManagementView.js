"use client";

import { useState, useMemo } from "react";
import toast from "react-hot-toast";
import {
  UtensilsCrossed,
  Plus,
  Edit3,
  Trash2,
  Upload,
  Eye,
  Search,
  X,
  Save,
  Clock,
  Layers,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const DIET_BADGE = {
  veg: { label: "Veg", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  non_veg: { label: "Non-Veg", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  egg: { label: "Egg", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  jain: { label: "Jain", cls: "bg-teal-50 text-teal-700 border-teal-200" },
};

const emptyForm = {
  id: null,
  name: "",
  category: "Main Course",
  subcategory: "",
  price: "",
  dineInPrice: "",
  deliveryPrice: "",
  imageUrl: "",
  description: "",
  dietType: "veg",
  isCombo: false,
  comboItems: "",
  scheduleSlot: "All Day",
  ingredients: "",
  allergens: "",
  variantsText: "",
  variantsList: [],
  addonsText: "",
  addonsMode: "auto",
  selectedAddonIds: [],
  outletPricesText: "",
};

const parsePairs = (str) =>
  String(str || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [name, price] = p.split(":").map((s) => s.trim());
      return name ? { name, price: Number(price || 0) } : null;
    })
    .filter(Boolean);

const formatPairs = (arr = []) =>
  Array.isArray(arr) ? arr.map((x) => `${x.name}:${x.price}`).join(", ") : "";

export default function MenuManagementView({ hotel, menu = [], onRefresh }) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [dietFilter, setDietFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [showDigital, setShowDigital] = useState(false);
  const [busy, setBusy] = useState(false);

  const categories = useMemo(() => {
    const s = new Set(["All"]);
    menu.forEach((m) => { if (m.category) s.add(m.category); });
    return Array.from(s);
  }, [menu]);

  const filtered = useMemo(() => {
    return menu.filter((m) => {
      if (catFilter !== "All" && m.category !== catFilter) return false;
      const diet = m.dietType || (m.isVeg === false ? "non_veg" : "veg");
      if (dietFilter !== "all" && diet !== dietFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          m.name?.toLowerCase().includes(q) ||
          m.category?.toLowerCase().includes(q) ||
          m.subcategory?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [menu, catFilter, dietFilter, search]);

  const openEdit = (m) => {
    setModal({
      id: m.id,
      name: m.name || "",
      category: m.category || "Main Course",
      subcategory: m.subcategory || "",
      price: m.price ?? "",
      dineInPrice: m.dineInPrice ?? m.price ?? "",
      deliveryPrice: m.deliveryPrice ?? m.price ?? "",
      imageUrl: m.imageUrl || "",
      description: m.description || "",
      dietType: m.dietType || (m.isVeg === false ? "non_veg" : "veg"),
      isCombo: Boolean(m.isCombo),
      comboItems: m.comboItems || "",
      scheduleSlot: m.scheduleSlot || "All Day",
      ingredients: m.ingredients || "",
      allergens: m.allergens || "",
      variantsText: formatPairs(m.variants),
      variantsList: Array.isArray(m.variants)
        ? m.variants.map((v) => ({ name: v.name || "", price: String(v.price ?? "") }))
        : [],
      addonsText: formatPairs(m.addons),
      addonsMode: m.addonsMode || (m.addons?.some((a) => a.menuItemId) ? "manual" : "auto"),
      selectedAddonIds: Array.isArray(m.addons) ? m.addons.map((a) => a.menuItemId).filter(Boolean) : [],
      outletPricesText: m.outletPrices
        ? Object.entries(m.outletPrices).map(([k, v]) => `${k}:${v}`).join(", ")
        : "",
    });
  };

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (JPG, PNG, WEBP)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.78);
        setModal((prev) => ({ ...prev, imageUrl: compressed }));
        toast.success("Image uploaded!");
      };
      img.onerror = () => toast.error("Could not process image");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!modal || busy) return;
    setBusy(true);
    const outletPrices = {};
    parsePairs(modal.outletPricesText).forEach((p) => { outletPrices[p.name] = p.price; });

    const autoSuggestedAddons = menu
      .filter((m) => m.id !== modal.id && m.isAvailable !== false)
      .slice(0, 6)
      .map((m) => ({ menuItemId: m.id, name: m.name, price: Number(m.price || 0) }));

    const manualAddons = (modal.selectedAddonIds || [])
      .map((id) => menu.find((m) => m.id === id))
      .filter(Boolean)
      .map((m) => ({ menuItemId: m.id, name: m.name, price: Number(m.price || 0) }));

    const payload = {
      name: modal.name.trim(),
      description: (modal.description || "").trim(),
      category: modal.category.trim() || "General",
      subcategory: modal.subcategory.trim(),
      price: Number(modal.price || 0),
      dineInPrice: modal.dineInPrice !== "" ? Number(modal.dineInPrice) : Number(modal.price || 0),
      deliveryPrice: modal.deliveryPrice !== "" ? Number(modal.deliveryPrice) : Number(modal.price || 0),
      imageUrl: modal.imageUrl.trim(),
      dietType: modal.dietType,
      isCombo: Boolean(modal.isCombo),
      comboItems: modal.comboItems.trim(),
      scheduleSlot: modal.scheduleSlot,
      ingredients: modal.ingredients.trim(),
      allergens: modal.allergens.trim(),
      variants: (modal.variantsList || [])
        .map((v) => ({ name: String(v.name || "").trim(), price: Number(v.price || 0) }))
        .filter((v) => v.name),
      addonsMode: modal.addonsMode || "auto",
      addons: modal.addonsMode === "manual" ? manualAddons : autoSuggestedAddons,
      outletPrices,
    };

    if (!payload.name || !payload.description || !payload.imageUrl) {
      toast.error("Food Name, Detail (Description), and Food Image upload are required!");
      setBusy(false);
      return;
    }

    try {
      if (modal.id) {
        await hotelApi.patch(`/menu/${modal.id}`, payload);
        toast.success("Product updated!");
      } else {
        await hotelApi.post("/menu", payload);
        toast.success("Product added!");
      }
      setModal(null);
      if (onRefresh) onRefresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save product");
    } finally {
      setBusy(false);
    }
  };

  const toggleStock = async (id) => {
    try {
      await hotelApi.patch(`/menu/${id}/toggle`, {});
      if (onRefresh) onRefresh();
    } catch {
      toast.error("Failed to toggle stock");
    }
  };

  const deleteItem = async (id) => {
    if (!window.confirm("Delete this menu item?")) return;
    try {
      await hotelApi.delete(`/menu/${id}`);
      toast.success("Item deleted");
      if (onRefresh) onRefresh();
    } catch {
      toast.error("Failed to delete item");
    }
  };

  const handleBulkCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) return toast.error("CSV needs header + at least 1 row (name,price,category,dietType)");
      const items = lines.slice(1).map((line) => {
        const [name, price, category, dietType, subcategory] = line.split(",").map((s) => s?.trim());
        return { name, price: Number(price || 0), category: category || "General", dietType: dietType || "veg", subcategory: subcategory || "" };
      }).filter((x) => x.name && Number.isFinite(x.price));

      const res = await hotelApi.post("/menu/bulk", { items });
      toast.success(`Imported ${res.data?.data?.importedCount ?? items.length} items!`);
      if (onRefresh) onRefresh();
    } catch {
      toast.error("CSV upload failed");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <UtensilsCrossed className="w-5 h-5 text-orange-600" /> Menu Management
          </h2>
          <p className="text-slate-500">Categories, variants, add-ons, combos, schedule, pricing &amp; digital menu.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50">
            <Upload className="w-3.5 h-3.5 text-orange-600" /> Bulk CSV Upload
            <input type="file" accept=".csv" onChange={handleBulkCsv} className="hidden" />
          </label>
          <button onClick={() => setShowDigital(true)} className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50">
            <Eye className="w-3.5 h-3.5 text-orange-600" /> Digital Menu
          </button>
          <button onClick={() => setModal({ ...emptyForm })} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="p-3.5 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, category..." className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold cursor-pointer">
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={dietFilter} onChange={(e) => setDietFilter(e.target.value)} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold cursor-pointer">
          <option value="all">All Diet Types</option>
          <option value="veg">Veg</option>
          <option value="non_veg">Non-Veg</option>
          <option value="egg">Egg</option>
          <option value="jain">Jain</option>
        </select>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {filtered.length === 0 ? (
          <p className="col-span-full p-10 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">
            No products yet. Click &quot;Add Product&quot; or upload a CSV.
          </p>
        ) : (
          filtered.map((m) => {
            const dKey = m.dietType || (m.isVeg === false ? "non_veg" : "veg");
            const d = DIET_BADGE[dKey] || DIET_BADGE.veg;
            return (
              <div key={m.id} className="p-4 rounded-3xl bg-white border border-slate-200 flex flex-col gap-2.5 shadow-2xs">
                <div className="flex items-start gap-3">
                  {m.imageUrl ? (
                    <img src={m.imageUrl} alt={m.name} className="w-14 h-14 rounded-2xl object-cover border border-slate-200 flex-shrink-0" />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center flex-shrink-0">
                      <UtensilsCrossed className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="font-black text-slate-900 truncate">{m.name}</h4>
                      <span className={`px-1.5 py-0.5 rounded-md border text-[9px] font-black uppercase ${d.cls}`}>{d.label}</span>
                      {m.isCombo && <span className="px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 text-[9px] font-black uppercase">Combo</span>}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {m.category}{m.subcategory ? ` › ${m.subcategory}` : ""}
                    </p>
                    <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" /> {m.scheduleSlot || "All Day"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px] font-bold bg-slate-50 p-2 rounded-xl">
                  <span>Base: <b className="text-orange-600">₹{m.price}</b></span>
                  <span>Dine-in: ₹{m.dineInPrice ?? m.price}</span>
                  <span>Delivery: ₹{m.deliveryPrice ?? m.price}</span>
                </div>

                {((m.variants?.length > 0) || (m.addons?.length > 0)) && (
                  <p className="text-[10px] text-slate-500 flex items-center gap-1 truncate">
                    <Layers className="w-3 h-3 text-orange-500" />
                    {m.variants?.length || 0} variants • {m.addons?.length || 0} add-ons
                  </p>
                )}

                {m.allergens && (
                  <p className="text-[10px] text-amber-700 font-semibold truncate">Allergens: {m.allergens}</p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 mt-auto">
                  <button onClick={() => toggleStock(m.id)} className={`px-3 py-1 rounded-xl font-bold cursor-pointer ${m.isAvailable !== false ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                    {m.isAvailable !== false ? "In Stock" : "Out of Stock"}
                  </button>
                  <div className="flex gap-1.5">
                    <button onClick={() => openEdit(m)} className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => deleteItem(m.id)} className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <form onSubmit={handleSave} className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">{modal.id ? "Edit Product" : "Add Product"}</h3>
              <button type="button" onClick={() => setModal(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3">
              <div className="p-3 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-2.5">
                <p className="text-[10px] font-black uppercase text-orange-700">Required Details (*)</p>
                <input required value={modal.name} onChange={(e) => setModal({ ...modal, name: e.target.value })} placeholder="Food Name *" className="w-full px-3 py-2 bg-white border border-orange-200 rounded-xl font-bold" />
                <textarea required rows={2} value={modal.description || ""} onChange={(e) => setModal({ ...modal, description: e.target.value })} placeholder="Food Detail / Description *" className="w-full px-3 py-2 bg-white border border-orange-200 rounded-xl" />
                <div className="flex flex-wrap items-center gap-3">
                  {modal.imageUrl ? (
                    <img src={modal.imageUrl} alt="Preview" className="w-20 h-20 rounded-xl object-cover border border-orange-200 flex-shrink-0" />
                  ) : (
                    <div className="w-20 h-20 rounded-xl border-2 border-dashed border-orange-300 bg-white flex items-center justify-center text-[10px] font-bold text-orange-500 text-center px-1 flex-shrink-0">
                      No Photo
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5">
                    <label className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-xs">
                      <Upload className="w-3.5 h-3.5" />
                      {modal.imageUrl ? "Change Food Photo" : "Upload Food Photo *"}
                      <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
                    </label>
                    {modal.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setModal({ ...modal, imageUrl: "" })}
                        className="text-[10px] font-bold text-rose-600 hover:underline text-left cursor-pointer"
                      >
                        Remove photo
                      </button>
                    )}
                    <p className="text-[10px] text-slate-500">JPG, PNG or WEBP • Auto-compressed</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input value={modal.category} onChange={(e) => setModal({ ...modal, category: e.target.value })} placeholder="Category (optional)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
                <input value={modal.subcategory} onChange={(e) => setModal({ ...modal, subcategory: e.target.value })} placeholder="Subcategory (optional)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input required type="number" min="0" step="0.01" value={modal.price} onChange={(e) => setModal({ ...modal, price: e.target.value })} placeholder="Base Price ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
                <input type="number" min="0" step="0.01" value={modal.dineInPrice} onChange={(e) => setModal({ ...modal, dineInPrice: e.target.value })} placeholder="Dine-in ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
                <input type="number" min="0" step="0.01" value={modal.deliveryPrice} onChange={(e) => setModal({ ...modal, deliveryPrice: e.target.value })} placeholder="Delivery ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
                <select value={modal.dietType} onChange={(e) => setModal({ ...modal, dietType: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                  <option value="veg">Veg</option>
                  <option value="non_veg">Non-Veg</option>
                  <option value="egg">Egg</option>
                  <option value="jain">Jain</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select value={modal.scheduleSlot} onChange={(e) => setModal({ ...modal, scheduleSlot: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold sm:col-span-2">
                  <option value="All Day">All Day Menu</option>
                  <option value="Breakfast">Breakfast (6–11 AM)</option>
                  <option value="Lunch">Lunch (12–4 PM)</option>
                  <option value="Dinner">Dinner (6–11 PM)</option>
                </select>
              </div>

              {/* Dynamic Multi-Row Variants Builder */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase text-slate-600">Variants (Multiple)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setModal((prev) => ({
                        ...prev,
                        variantsList: [...(prev.variantsList || []), { name: "", price: "" }],
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Variant
                  </button>
                </div>
                {(modal.variantsList || []).length === 0 ? (
                  <p className="text-[11px] text-slate-400">No variants added. Click &quot;Add Variant&quot; for Half, Full, Regular, Large, etc.</p>
                ) : (
                  <div className="space-y-1.5">
                    {(modal.variantsList || []).map((v, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          value={v.name}
                          onChange={(e) =>
                            setModal((prev) => {
                              const next = [...(prev.variantsList || [])];
                              next[idx] = { ...next[idx], name: e.target.value };
                              return { ...prev, variantsList: next };
                            })
                          }
                          placeholder="Variant Name (e.g. Half / Large)"
                          className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-bold"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={v.price}
                          onChange={(e) =>
                            setModal((prev) => {
                              const next = [...(prev.variantsList || [])];
                              next[idx] = { ...next[idx], price: e.target.value };
                              return { ...prev, variantsList: next };
                            })
                          }
                          placeholder="Price ₹"
                          className="w-28 px-3 py-1.5 bg-white border border-slate-200 rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setModal((prev) => ({
                              ...prev,
                              variantsList: (prev.variantsList || []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Menu-Linked Add-ons: Auto Suggest vs Manual Pick from Menu */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase text-slate-600">Add-ons (From Existing Menu)</span>
                  <div className="flex gap-1 bg-white border border-slate-200 p-0.5 rounded-xl">
                    {[
                      ["auto", "Auto Suggest"],
                      ["manual", "Manual Pick"],
                    ].map(([modeVal, lbl]) => (
                      <button
                        key={modeVal}
                        type="button"
                        onClick={() => setModal({ ...modal, addonsMode: modeVal })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                          (modal.addonsMode || "auto") === modeVal
                            ? "bg-orange-600 text-white"
                            : "text-slate-600 hover:bg-orange-50"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {(modal.addonsMode || "auto") === "auto" ? (
                  <p className="text-[11px] text-slate-500">
                    System automatically suggests complementary dishes from your live menu (up to 6 items).
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {menu.filter((m) => m.id !== modal.id).length === 0 ? (
                        <p className="col-span-2 text-[11px] text-slate-400">Add more menu items first to pick add-ons.</p>
                      ) : (
                        menu
                          .filter((m) => m.id !== modal.id)
                          .map((m) => {
                            const selected = (modal.selectedAddonIds || []).includes(m.id);
                            return (
                              <label
                                key={m.id}
                                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                                  selected
                                    ? "bg-orange-50 border-orange-300 text-orange-800"
                                    : "bg-white border-slate-200 text-slate-700"
                                }`}
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={selected}
                                    onChange={() =>
                                      setModal((prev) => {
                                        const cur = prev.selectedAddonIds || [];
                                        const next = cur.includes(m.id)
                                          ? cur.filter((id) => id !== m.id)
                                          : [...cur, m.id];
                                        return { ...prev, selectedAddonIds: next };
                                      })
                                    }
                                    className="accent-orange-600"
                                  />
                                  <span className="truncate">{m.name}</span>
                                </span>
                                <span className="text-orange-600 whitespace-nowrap">₹{m.price}</span>
                              </label>
                            );
                          })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={modal.isCombo} onChange={(e) => setModal({ ...modal, isCombo: e.target.checked })} className="accent-orange-600" />
                Combo Meal
              </label>
              {modal.isCombo && (
                <input value={modal.comboItems} onChange={(e) => setModal({ ...modal, comboItems: e.target.value })} placeholder="Combo includes (e.g. Burger + Fries + Coke)" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              )}
            </div>
            <div className="p-4 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={busy} className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Save className="w-3.5 h-3.5" /> {busy ? "Saving..." : "Save Product"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Digital Menu Preview Modal */}
      {showDigital && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-4 bg-gradient-to-r from-orange-500 to-orange-600 text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase opacity-85">Customer Digital Menu</p>
                <h3 className="text-base font-black">{hotel?.name || "College Crave Restaurant"}</h3>
              </div>
              <button onClick={() => setShowDigital(false)} className="p-1.5 rounded-xl bg-white/20 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-slate-100">
              {menu.filter((i) => i.isAvailable !== false).map((i) => (
                <div key={i.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{i.name}</p>
                    <p className="text-[10px] text-slate-500">{i.category}{i.allergens ? ` • Allergens: ${i.allergens}` : ""}</p>
                  </div>
                  <span className="font-black text-orange-600">₹{i.price}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
